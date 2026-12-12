/**
 * Egne priser per bedrift. Kunder med flere enn 3 enheter ser ingen fast pris: de ber om tilbud,
 * Fjordly-admin lager et tilbud (pris per enhet eller fast beløp), og kunden godtar det i
 * dashboardet. Da opprettes en egen Stripe-pris for tilbudet, og abonnementet går på den.
 */
import type Stripe from "stripe";
import { appUrl, stripeConfig } from "@/lib/payments/config";
import { getStripe } from "@/lib/payments/stripe";
import { getPaymentStore, newId } from "@/lib/payments/store";
import type { BillingOffer, QuoteRequest } from "@/lib/payments/types";
import { getPlan, TRIAL_DAYS } from "./plans";
import { BillingError, syncSubscriptionFromStripe } from "./subscriptions";

export interface CreateOfferInput {
  organizationId: string;
  customerName: string;
  plan: "pro" | "business";
  pricing: "per_unit" | "flat";
  amount: number;
  interval: "month" | "year";
  units: number;
  directBookingFeeBps?: number | null;
  trialDays?: number;
  note?: string | null;
  validUntil?: string | null;
  createdBy?: string | null;
}

export function offerTotal(o: Pick<BillingOffer, "pricing" | "amount" | "units">): number {
  return o.pricing === "per_unit" ? o.amount * o.units : o.amount;
}

function isOpen(o: BillingOffer): boolean {
  if (o.status !== "sent") return false;
  return !o.validUntil || o.validUntil >= new Date().toISOString().slice(0, 10);
}

export async function createOffer(input: CreateOfferInput): Promise<BillingOffer> {
  if (!getPlan(input.plan)) throw new BillingError("Ukjent plan");
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new BillingError("Beløpet må være et positivt heltall i øre");
  if (!Number.isInteger(input.units) || input.units < 1) throw new BillingError("Antall enheter må være minst 1");
  if (input.directBookingFeeBps != null && (input.directBookingFeeBps < 0 || input.directBookingFeeBps > 1000))
    throw new BillingError("Gebyret må være mellom 0 og 10 %");
  const store = getPaymentStore();
  // Et nytt tilbud erstatter åpne tilbud til samme kunde.
  for (const old of await store.listOffers(input.organizationId)) {
    if (old.status === "sent") await store.saveOffer({ ...old, status: "withdrawn" });
  }
  const offer = await store.saveOffer({
    id: newId(),
    organizationId: input.organizationId,
    customerName: input.customerName.trim() || "Kunde",
    plan: input.plan,
    status: "sent",
    pricing: input.pricing,
    amount: input.amount,
    interval: input.interval,
    units: input.units,
    directBookingFeeBps: input.directBookingFeeBps ?? null,
    trialDays: Math.max(0, Math.min(60, input.trialDays ?? 0)),
    note: input.note?.trim() || null,
    validUntil: input.validUntil || null,
    stripePriceId: null,
    createdBy: input.createdBy ?? null,
    createdAt: new Date().toISOString(),
    acceptedAt: null,
  });
  for (const q of await store.listQuoteRequests(input.organizationId)) {
    if (q.status === "new") await store.saveQuoteRequest({ ...q, status: "offered" });
  }
  return offer;
}

export async function withdrawOffer(id: string): Promise<BillingOffer> {
  const store = getPaymentStore();
  const offer = await store.getOffer(id);
  if (!offer) throw new BillingError("Fant ikke tilbudet", 404);
  if (offer.status !== "sent") throw new BillingError("Bare åpne tilbud kan trekkes", 409);
  return store.saveOffer({ ...offer, status: "withdrawn" });
}

/** Det åpne tilbudet kunden kan godta, om noe. */
export async function getOpenOffer(organizationId: string): Promise<BillingOffer | null> {
  const offers = await getPaymentStore().listOffers(organizationId);
  return offers.find(isOpen) ?? null;
}

export async function requestQuote(input: Omit<QuoteRequest, "id" | "status" | "createdAt">): Promise<QuoteRequest> {
  if (!input.contactName.trim() || !/^\S+@\S+\.\S+$/.test(input.email)) throw new BillingError("Navn og gyldig e-post må fylles inn");
  if (!Number.isInteger(input.units) || input.units < 1 || input.units > 10_000) throw new BillingError("Ugyldig antall enheter");
  return getPaymentStore().saveQuoteRequest({
    ...input,
    contactName: input.contactName.trim(),
    message: input.message?.trim() || null,
    phone: input.phone?.trim() || null,
    id: newId(),
    status: "new",
    createdAt: new Date().toISOString(),
  });
}

async function productForPlan(plan: "pro" | "business"): Promise<string> {
  const stripe = getStripe();
  const found = await stripe.products.search({ query: `metadata['fjordly_plan']:'${plan}'` });
  if (found.data[0]) return found.data[0].id;
  const created = await stripe.products.create({
    name: plan === "pro" ? "Fjordly Pro" : "Fjordly Bedrift",
    unit_label: "enhet",
    metadata: { fjordly_plan: plan },
  });
  return created.id;
}

async function ensureOfferPrice(offer: BillingOffer): Promise<string> {
  if (offer.stripePriceId) return offer.stripePriceId;
  const price = await getStripe().prices.create({
    product: await productForPlan(offer.plan),
    currency: "nok",
    unit_amount: offer.amount,
    recurring: { interval: offer.interval, usage_type: "licensed" },
    tax_behavior: "exclusive",
    nickname: `Tilbud ${offer.customerName} (${offer.pricing === "per_unit" ? "per enhet" : "fast"})`,
    metadata: { fjordly_plan: offer.plan, fjordly_offer_id: offer.id, organization_id: offer.organizationId },
  });
  await getPaymentStore().saveOffer({ ...offer, stripePriceId: price.id });
  return price.id;
}

/** Marker tilbudet som godtatt og knytt det til abonnementet. */
export async function markOfferAccepted(offerId: string) {
  const store = getPaymentStore();
  const offer = await store.getOffer(offerId);
  if (!offer || offer.status === "accepted") return offer;
  const saved = await store.saveOffer({ ...offer, status: "accepted", acceptedAt: new Date().toISOString() });
  const sub = await store.getSubscription(offer.organizationId);
  await store.saveSubscription({ ...sub, offerId: offer.id, directBookingFeeBps: offer.directBookingFeeBps });
  return saved;
}

export async function acceptOffer(organizationId: string, offerId: string, email?: string): Promise<{ url: string }> {
  const store = getPaymentStore();
  const offer = await store.getOffer(offerId);
  if (!offer || offer.organizationId !== organizationId) throw new BillingError("Fant ikke tilbudet", 404);
  if (!isOpen(offer)) throw new BillingError("Tilbudet er ikke lenger gyldig", 409);
  const current = await store.getSubscription(organizationId);
  const quantity = offer.pricing === "per_unit" ? offer.units : 1;

  if (!stripeConfig().enabled) {
    const end = new Date();
    if (offer.interval === "year") end.setUTCFullYear(end.getUTCFullYear() + 1);
    else end.setUTCMonth(end.getUTCMonth() + 1);
    await store.saveSubscription({
      ...current,
      plan: offer.plan,
      interval: offer.interval,
      status: "active",
      units: offer.units,
      currentPeriodEnd: end.toISOString(),
      cancelAtPeriodEnd: false,
      trialEndsAt: null,
    });
    await markOfferAccepted(offer.id);
    return { url: `${appUrl()}/app/abonnement?demo=1` };
  }

  const stripe = getStripe();
  const price = await ensureOfferPrice(offer);
  const taxRate = process.env.STRIPE_TAX_RATE_ID;
  const metadata = { organization_id: organizationId, plan: offer.plan, fjordly_offer_id: offer.id };

  // Har allerede abonnement: bytt til tilbudsprisen.
  if (current.stripeSubscriptionId) {
    const sub = await stripe.subscriptions.retrieve(current.stripeSubscriptionId);
    const updated = await stripe.subscriptions.update(sub.id, {
      items: [{ id: sub.items.data[0].id, price, quantity }],
      proration_behavior: "create_prorations",
      cancel_at_period_end: false,
      metadata,
    });
    await syncSubscriptionFromStripe(updated);
    await markOfferAccepted(offer.id);
    return { url: `${appUrl()}/app/abonnement?endret=1` };
  }

  let customer = current.stripeCustomerId;
  if (!customer) {
    customer = (
      await stripe.customers.create(
        { email, name: offer.customerName, preferred_locales: ["nb", "en"], metadata: { organization_id: organizationId } },
        { idempotencyKey: `customer-${organizationId}` },
      )
    ).id;
    await store.saveSubscription({ ...current, stripeCustomerId: customer });
  }
  const trialDays = offer.trialDays || (current.plan === "trial" && !current.trialEndsAt ? TRIAL_DAYS : 0);
  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    customer,
    locale: "nb",
    client_reference_id: organizationId,
    line_items: [{ price, quantity }],
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    customer_update: { name: "auto", address: "auto" },
    ...(process.env.STRIPE_AUTOMATIC_TAX === "on" ? { automatic_tax: { enabled: true } } : {}),
    subscription_data: {
      metadata,
      ...(trialDays > 0 ? { trial_period_days: trialDays } : {}),
      ...(taxRate && process.env.STRIPE_AUTOMATIC_TAX !== "on" ? { default_tax_rates: [taxRate] } : {}),
    },
    metadata,
    success_url: `${appUrl()}/app/abonnement?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl()}/app/abonnement?avbrutt=1`,
  };
  const session = await stripe.checkout.sessions.create(params);
  return { url: session.url! };
}
