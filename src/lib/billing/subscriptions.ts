/**
 * Abonnement for verter via Stripe Billing: Checkout for oppstart, Customer Portal for
 * kort/kvitteringer/oppsigelse, webhooks holder databasen i synk. Pris per enhet (quantity).
 */
import type Stripe from "stripe";
import { appUrl, stripeConfig } from "@/lib/payments/config";
import { getStripe } from "@/lib/payments/stripe";
import { getPaymentStore } from "@/lib/payments/store";
import type { Subscription } from "@/lib/payments/types";
import { company } from "@/lib/company";
import { SELF_SERVE_MAX_UNITS, getPlan, planFromLookupKey, planIsMissing, type BillingInterval, type Plan, type PlanId } from "./plans";

export class BillingError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

async function ensureCustomer(organizationId: string, email?: string, name?: string): Promise<string> {
  const store = getPaymentStore();
  const sub = await store.getSubscription(organizationId);
  if (sub.stripeCustomerId) return sub.stripeCustomerId;
  const customer = await getStripe().customers.create(
    {
      email,
      name,
      preferred_locales: ["nb", "en"],
      metadata: { organization_id: organizationId },
    },
    { idempotencyKey: `customer-${organizationId}` },
  );
  await store.saveSubscription({ ...sub, stripeCustomerId: customer.id });
  return customer.id;
}

async function priceForLookupKey(key: string, plan: Plan): Promise<Stripe.Price> {
  const stripe = getStripe();
  const res = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (res.data[0]) return res.data[0];
  // Første gang: opprett produkt og pris i Stripe, så ingenting må settes opp for hånd.
  if (!plan.pricePerUnitMonthly) throw new BillingError(`Fant ingen Stripe-pris med lookup_key ${key}`, 500);
  const found = await stripe.products.search({ query: `metadata['fjordly_plan']:'${plan.id}'` }).catch(() => ({ data: [] as Stripe.Product[] }));
  const product =
    found.data.find((p) => p.active) ??
    (await stripe.products.create({
      name: `${company.product} ${plan.name}`,
      description: "Pris per utleieenhet per måned",
      unit_label: "enhet",
      metadata: { fjordly_plan: plan.id },
    }));
  return stripe.prices.create({
    product: product.id,
    currency: "nok",
    unit_amount: plan.pricePerUnitMonthly,
    recurring: { interval: "month", usage_type: "licensed" },
    tax_behavior: "exclusive",
    lookup_key: key,
    nickname: `${plan.name} per enhet (månedlig)`,
    metadata: { fjordly_plan: plan.id },
  });
}

/** Demo (ingen Stripe-nøkkel): abonnementet aktiveres direkte i lageret. */
function periodFromNow(interval: BillingInterval): string {
  const end = new Date();
  if (interval === "year") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end.toISOString();
}

/**
 * Start-planen: Stripe Checkout med 149 kr per enhet per måned, antall = antall enheter, ingen
 * prøveperiode. Proff og Byrå kjøpes ikke her, de går via tilbud (offers.ts).
 */
export async function startSubscriptionCheckout(args: {
  organizationId: string;
  planId: PlanId;
  interval: BillingInterval;
  units: number;
  email?: string;
  orgName?: string;
}): Promise<{ url: string }> {
  const plan = getPlan(args.planId);
  if (!plan) throw new BillingError("Ukjent plan");
  const store = getPaymentStore();
  const current = await store.getSubscription(args.organizationId);
  const units = Math.max(plan.minUnits, Math.floor(args.units) || 0);
  if (!plan.selfServe || units > SELF_SERVE_MAX_UNITS)
    throw new BillingError(`Fast pris gjelder 1–${SELF_SERVE_MAX_UNITS} enheter. Be om et tilbud, så får dere en pris tilpasset bedriften.`);
  if (current.offerId) throw new BillingError("Dere har avtalepris. Ta kontakt for å endre avtalen.", 409);
  const interval: BillingInterval = "month";

  if (!stripeConfig().enabled) {
    await store.saveSubscription({
      ...current,
      plan: plan.id,
      interval,
      status: "active",
      units,
      currentPeriodEnd: periodFromNow(interval),
      cancelAtPeriodEnd: false,
      trialEndsAt: null,
      offerId: null,
      directBookingFeeBps: null,
    });
    return { url: `${appUrl()}/app/abonnement?demo=1` };
  }

  // Har allerede et Stripe-abonnement: oppdater antall enheter direkte.
  if (current.stripeSubscriptionId) {
    await changeSubscription(args.organizationId, plan.id, interval, units);
    return { url: `${appUrl()}/app/abonnement?endret=1` };
  }

  const key = plan.lookupKeys[interval];
  if (!key) throw new BillingError("Planen kan ikke kjøpes med dette intervallet");
  const price = await priceForLookupKey(key, plan);
  const customer = await ensureCustomer(args.organizationId, args.email, args.orgName);
  const taxRate = process.env.STRIPE_TAX_RATE_ID;

  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    locale: "nb",
    client_reference_id: args.organizationId,
    line_items: [{ price: price.id, quantity: units }],
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    customer_update: { name: "auto", address: "auto" },
    ...(process.env.STRIPE_AUTOMATIC_TAX === "on" ? { automatic_tax: { enabled: true } } : {}),
    subscription_data: {
      metadata: { organization_id: args.organizationId, plan: plan.id },
      ...(taxRate && process.env.STRIPE_AUTOMATIC_TAX !== "on" ? { default_tax_rates: [taxRate] } : {}),
    },
    metadata: { organization_id: args.organizationId, plan: plan.id },
    success_url: `${appUrl()}/app/abonnement?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl()}/app/abonnement?avbrutt=1`,
  });
  return { url: session.url! };
}

export async function changeSubscription(organizationId: string, planId: PlanId, interval: BillingInterval, units: number) {
  const plan = getPlan(planId);
  const key = plan?.lookupKeys[interval];
  if (!plan || !key) throw new BillingError("Ugyldig plan");
  const store = getPaymentStore();
  const current = await store.getSubscription(organizationId);
  if (!current.stripeSubscriptionId) throw new BillingError("Ingen aktivt abonnement");
  const stripe = getStripe();
  const sub = await stripe.subscriptions.retrieve(current.stripeSubscriptionId);
  const price = await priceForLookupKey(key, plan);
  const updated = await stripe.subscriptions.update(sub.id, {
    items: [{ id: sub.items.data[0].id, price: price.id, quantity: Math.max(plan.minUnits, units) }],
    proration_behavior: "create_prorations",
    cancel_at_period_end: false,
    metadata: { organization_id: organizationId, plan: plan.id },
  });
  return syncSubscriptionFromStripe(updated);
}

/** Kalles når antall enheter endres i PMS-et, slik at faktureringen følger med. */
export async function syncUnitCount(organizationId: string, units: number) {
  const store = getPaymentStore();
  const current = await store.getSubscription(organizationId);
  if (!current.stripeSubscriptionId || !stripeConfig().enabled) {
    return store.saveSubscription({ ...current, units });
  }
  if (current.offerId) {
    const offer = await store.getOffer(current.offerId);
    // Fast avtalepris: antall enheter endrer ikke prisen før et nytt tilbud.
    if (offer?.pricing === "flat") return store.saveSubscription({ ...current, units });
  }
  const plan = getPlan(current.plan);
  const stripe = getStripe();
  const sub = await stripe.subscriptions.retrieve(current.stripeSubscriptionId);
  const updated = await stripe.subscriptions.update(sub.id, {
    items: [{ id: sub.items.data[0].id, quantity: Math.max(plan?.minUnits ?? 1, units) }],
    proration_behavior: "create_prorations",
  });
  return syncSubscriptionFromStripe(updated);
}

export async function createPortalSession(organizationId: string): Promise<{ url: string }> {
  const store = getPaymentStore();
  const sub = await store.getSubscription(organizationId);
  if (!stripeConfig().enabled) return { url: `${appUrl()}/app/abonnement?demo=portal` };
  if (!sub.stripeCustomerId) throw new BillingError("Ingen betalingsprofil ennå. Velg en plan først.", 409);
  const session = await getStripe().billingPortal.sessions.create({
    customer: sub.stripeCustomerId,
    locale: "nb",
    return_url: `${appUrl()}/app/abonnement`,
  });
  return { url: session.url };
}

function periodEnd(sub: Stripe.Subscription): string | null {
  // Nyere API-versjoner har perioden på abonnementslinjen; eldre på abonnementet.
  const item = sub.items.data[0] as Stripe.SubscriptionItem & { current_period_end?: number };
  const legacy = (sub as unknown as { current_period_end?: number }).current_period_end;
  const ts = item?.current_period_end ?? legacy;
  return ts ? new Date(ts * 1000).toISOString() : null;
}

export async function syncSubscriptionFromStripe(sub: Stripe.Subscription): Promise<Subscription> {
  const store = getPaymentStore();
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const orgId = sub.metadata?.organization_id || (await store.findSubscriptionByCustomer(customerId))?.organizationId;
  if (!orgId) throw new BillingError(`Fant ingen organisasjon for Stripe-kunde ${customerId}`, 404);
  const current = await store.getSubscription(orgId);
  const item = sub.items.data[0];
  const match = planFromLookupKey(item?.price?.lookup_key);
  // Tilbudspriser har ingen lookup_key, men bærer plan og tilbud i metadata.
  const metaPlan = getPlan(item?.price?.metadata?.fjordly_plan ?? sub.metadata?.plan);
  const offerId = item?.price?.metadata?.fjordly_offer_id ?? sub.metadata?.fjordly_offer_id ?? null;
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired";
  if (offerId && !ended) {
    const { markOfferAccepted } = await import("./offers");
    await markOfferAccepted(offerId);
  }
  const fresh = await store.getSubscription(orgId);
  const offer = offerId ? await store.getOffer(offerId) : null;
  return store.saveSubscription({
    ...fresh,
    offerId: ended ? null : (offerId ?? null),
    directBookingFeeBps: ended ? null : (offer?.directBookingFeeBps ?? null),
    stripeCustomerId: customerId,
    stripeSubscriptionId: ended ? null : sub.id,
    // Avsluttet: ingen plan ("trial" er databasens verdi for det). Ingenting låses, siden viser banner.
    plan: ended ? "trial" : (match?.plan.id ?? metaPlan?.id ?? current.plan),
    interval: match?.interval ?? (item?.price?.recurring?.interval as "month" | "year" | undefined) ?? current.interval,
    status: ended ? "canceled" : (sub.status as Subscription["status"]),
    // Ved fast tilbudspris er quantity 1; antall enheter står i tilbudet.
    units: offer ? offer.units : (item?.quantity ?? current.units),
    currentPeriodEnd: periodEnd(sub),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
  });
}

export type SubscriptionState = "none" | "active" | "past_due" | "ending" | "ended";

/** Skal appen vise «abonnement mangler»? (Ingen plan, aldri startet, eller avsluttet.) */
export function subscriptionMissing(sub: Subscription): boolean {
  const state = subscriptionState(sub);
  return state === "none" || state === "ended";
}

/** Hva abonnementssiden skal si. Ingenting låses ut fra dette ennå. */
export function subscriptionState(sub: Subscription): SubscriptionState {
  if (sub.status === "past_due" || sub.status === "unpaid") return "past_due";
  if (sub.status === "canceled" || sub.status === "incomplete_expired") return "ended";
  if (planIsMissing(sub.plan) || sub.status === "incomplete" || sub.status === "paused") return "none";
  // Det finnes ingen prøveperiode: «trialing» uten abonnement i Stripe er bare databasens standardverdi.
  if (sub.status === "trialing" && !sub.stripeSubscriptionId) return "none";
  if (sub.cancelAtPeriodEnd) return "ending";
  return "active";
}

/** Cron: holder antall enheter i Stripe likt antall aktive enheter i PMS-et (Start, per enhet). */
export async function syncAllUnitCounts(): Promise<{ checked: number; updated: number }> {
  const store = getPaymentStore();
  let checked = 0;
  let updated = 0;
  for (const sub of await store.listStripeSubscriptions()) {
    if (sub.plan !== "starter" || sub.offerId) continue;
    const units = await store.countUnits(sub.organizationId);
    if (units === null) continue;
    checked++;
    const billable = Math.max(1, units);
    if (billable === sub.units) continue;
    // Over grensen for fast pris: la antallet stå, Northguest tar kontakt med tilbud på Proff.
    if (billable > SELF_SERVE_MAX_UNITS) continue;
    await syncUnitCount(sub.organizationId, billable);
    updated++;
  }
  return { checked, updated };
}
