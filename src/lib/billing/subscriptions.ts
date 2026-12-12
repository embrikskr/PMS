/**
 * Abonnement for verter via Stripe Billing: Checkout for oppstart, Customer Portal for
 * kort/kvitteringer/oppsigelse, webhooks holder databasen i synk. Pris per enhet (quantity).
 */
import type Stripe from "stripe";
import { appUrl, stripeConfig } from "@/lib/payments/config";
import { getStripe } from "@/lib/payments/stripe";
import { getPaymentStore } from "@/lib/payments/store";
import type { Subscription } from "@/lib/payments/types";
import { SELF_SERVE_MAX_UNITS, TRIAL_DAYS, getPlan, planFromLookupKey, type BillingInterval, type PlanId } from "./plans";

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

async function priceForLookupKey(key: string): Promise<Stripe.Price> {
  const res = await getStripe().prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (!res.data[0]) throw new BillingError(`Fant ingen Stripe-pris med lookup_key ${key}. Kjør scripts/stripe-setup.mjs.`, 500);
  return res.data[0];
}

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
  const units = Math.max(plan.minUnits, Math.floor(args.units));
  if (!plan.selfServe || units > SELF_SERVE_MAX_UNITS)
    throw new BillingError(`Fast pris gjelder 1–${SELF_SERVE_MAX_UNITS} enheter. Be om et tilbud, så får dere en pris tilpasset bedriften.`);
  if (plan.maxUnits !== null && units > plan.maxUnits) throw new BillingError(`${plan.name} har plass til maks ${plan.maxUnits} enheter`);

  // Gratisplanen trenger ikke Stripe.
  if (plan.pricePerUnitMonthly === 0) {
    if (current.stripeSubscriptionId && stripeConfig().enabled) {
      await getStripe().subscriptions.update(current.stripeSubscriptionId, { cancel_at_period_end: true });
      await store.saveSubscription({ ...current, cancelAtPeriodEnd: true });
    } else {
      await store.saveSubscription({ ...current, plan: "starter", status: "active", units, trialEndsAt: null, offerId: null, directBookingFeeBps: null });
    }
    return { url: `${appUrl()}/app/abonnement?endret=1` };
  }

  // Demomodus: ingen Stripe-nøkkel, aktiver direkte.
  if (!stripeConfig().enabled) {
    const end = new Date();
    if (args.interval === "year") end.setUTCFullYear(end.getUTCFullYear() + 1);
    else end.setUTCMonth(end.getUTCMonth() + 1);
    await store.saveSubscription({
      ...current,
      plan: plan.id,
      interval: args.interval,
      status: "active",
      units,
      currentPeriodEnd: end.toISOString(),
      cancelAtPeriodEnd: false,
      trialEndsAt: null,
      offerId: null,
      directBookingFeeBps: null,
    });
    return { url: `${appUrl()}/app/abonnement?demo=1` };
  }

  // Har allerede et Stripe-abonnement: bytt plan direkte med proration.
  if (current.stripeSubscriptionId) {
    await changeSubscription(args.organizationId, plan.id, args.interval, units);
    return { url: `${appUrl()}/app/abonnement?endret=1` };
  }

  const key = plan.lookupKeys[args.interval];
  if (!key) throw new BillingError("Planen kan ikke kjøpes med dette intervallet");
  const price = await priceForLookupKey(key);
  const customer = await ensureCustomer(args.organizationId, args.email, args.orgName);
  const neverPaid = current.plan === "trial" || current.plan === "starter";
  const taxRate = process.env.STRIPE_TAX_RATE_ID;

  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    locale: "nb",
    client_reference_id: args.organizationId,
    line_items: [{ price: price.id, quantity: units }],
    allow_promotion_codes: true,
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    customer_update: { name: "auto", address: "auto" },
    ...(process.env.STRIPE_AUTOMATIC_TAX === "on" ? { automatic_tax: { enabled: true } } : {}),
    subscription_data: {
      metadata: { organization_id: args.organizationId, plan: plan.id },
      ...(neverPaid && current.trialEndsAt === null && TRIAL_DAYS > 0 ? { trial_period_days: TRIAL_DAYS } : {}),
      ...(taxRate && process.env.STRIPE_AUTOMATIC_TAX !== "on" ? { default_tax_rates: [taxRate] } : {}),
    },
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
  const price = await priceForLookupKey(key);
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
    plan: ended ? "starter" : (match?.plan.id ?? metaPlan?.id ?? current.plan),
    interval: match?.interval ?? (item?.price?.recurring?.interval as "month" | "year" | undefined) ?? current.interval,
    status: ended ? "active" : (sub.status as Subscription["status"]),
    // Ved fast tilbudspris er quantity 1; antall enheter står i tilbudet.
    units: offer ? offer.units : (item?.quantity ?? current.units),
    currentPeriodEnd: periodEnd(sub),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
  });
}
