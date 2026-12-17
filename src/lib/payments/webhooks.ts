/**
 * Behandling av webhooks fra Stripe og Vipps MobilePay. Hver hendelse lagres i payment_events
 * med leverandørens id, slik at samme hendelse aldri behandles to ganger. Vi henter alltid
 * fersk status fra leverandøren før vi endrer noe.
 */
import type Stripe from "stripe";
import { BillingError, syncSubscriptionFromStripe } from "@/lib/billing/subscriptions";
import { syncConnectAccount } from "./connect";
import { snapshotFromIntent } from "./providers";
import { getStripe } from "./stripe";
import { getPaymentStore } from "./store";
import { applySnapshot, syncPayment } from "./service";
import type { VippsWebhookEvent } from "./vipps";

/**
 * Behandler én Stripe-hendelse nøyaktig én gang. Hendelsen «tas» i payment_events før behandling;
 * lykkes den, merkes den ferdig. Feiler den, slippes den igjen slik at Stripes neste forsøk
 * behandles (og feilen kastes videre, så ruten svarer 500).
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<{ handled: boolean; note?: string }> {
  const store = getPaymentStore();
  const obj = event.data.object as { id?: string; metadata?: Record<string, string> | null };
  const isSession = event.type.startsWith("checkout.session");
  const session = isSession ? (event.data.object as Stripe.Checkout.Session) : null;
  const paymentId = obj.metadata?.fjordly_payment_id ?? (session && session.mode === "payment" ? session.client_reference_id : null);

  const fresh = await store.claimEvent({
    paymentId: paymentId ?? null,
    provider: "stripe",
    type: event.type,
    externalId: event.id,
    // Bare det vi trenger for feilsøking: ikke hele objektet med kortdetaljer og adresser.
    payload: { id: event.id, type: event.type, created: event.created, livemode: event.livemode, account: event.account ?? null, object: obj.id ?? null },
  });
  if (!fresh) return { handled: false, note: "duplikat" };

  try {
    const result = await processStripeEvent(event);
    await store.markEventProcessed("stripe", event.id);
    return result;
  } catch (err) {
    await store.releaseEvent("stripe", event.id).catch(() => undefined);
    throw err;
  }
}

async function processStripeEvent(event: Stripe.Event): Promise<{ handled: boolean; note?: string }> {
  try {
    return await routeStripeEvent(event);
  } catch (err) {
    // Abonnement for en Stripe-kunde vi ikke kjenner (f.eks. laget for hånd i Stripe): ikke be om nye forsøk.
    if (err instanceof BillingError && err.status === 404) return { handled: false, note: "ukjent kunde" };
    throw err;
  }
}

async function routeStripeEvent(event: Stripe.Event): Promise<{ handled: boolean; note?: string }> {
  const store = getPaymentStore();
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode === "subscription") {
        if (session.subscription) {
          const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
          await syncSubscriptionFromStripe(await getStripe().subscriptions.retrieve(subId));
        }
        return { handled: true };
      }
      const payment = session.client_reference_id ? await store.getPayment(session.client_reference_id) : null;
      if (!payment) return { handled: false, note: "ukjent betaling" };
      if (payment.providerReference !== session.id) {
        // En annen Checkout-økt enn den gjeldende. Bare en fullført økt får ta over; utløpte eller
        // mislykkede eldre forsøk skal ikke røre betalingen.
        const completed = event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded";
        if (!completed || payment.capturedAmount > 0) return { handled: false, note: "gammelt forsøk" };
        await store.savePayment({ ...payment, provider: "stripe", providerReference: session.id });
      }
      await syncPayment(payment.id);
      return { handled: true };
    }
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed":
    case "payment_intent.canceled":
    case "charge.refunded": {
      const piId =
        event.type === "charge.refunded"
          ? ((event.data.object as Stripe.Charge).payment_intent as string | null)
          : (event.data.object as Stripe.PaymentIntent).id;
      if (!piId) return { handled: false };
      const pi = await getStripe().paymentIntents.retrieve(piId, { expand: ["latest_charge"] });
      const id = pi.metadata?.fjordly_payment_id;
      const payment = id ? await store.getPayment(id) : await store.findPaymentByProviderReference(piId);
      if (!payment) return { handled: false, note: "ukjent betaling" };
      const snap = snapshotFromIntent(pi);
      // En eldre PaymentIntent (gjesten startet på nytt) skal ikke overskrive en betalt betaling.
      if (payment.providerPaymentId && payment.providerPaymentId !== pi.id && payment.capturedAmount > 0) return { handled: false, note: "gammelt forsøk" };
      if (event.type === "payment_intent.payment_failed") snap.status = "failed";
      await applySnapshot(payment, snap);
      return { handled: true };
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      await syncSubscriptionFromStripe(event.data.object as Stripe.Subscription);
      return { handled: true };
    }
    case "invoice.payment_failed":
    case "invoice.paid": {
      const inv = event.data.object as Stripe.Invoice;
      const subRef = (inv as unknown as { subscription?: string | { id: string } | null }).subscription ??
        inv.parent?.subscription_details?.subscription;
      if (subRef) {
        const subId = typeof subRef === "string" ? subRef : subRef.id;
        await syncSubscriptionFromStripe(await getStripe().subscriptions.retrieve(subId));
      }
      return { handled: true };
    }
    case "identity.verification_session.verified":
    case "identity.verification_session.requires_input":
    case "identity.verification_session.processing":
    case "identity.verification_session.canceled": {
      // ID-sjekk før innsjekk (src/lib/checkin). Status hentes på nytt fra Stripe.
      const { syncIdSession } = await import("@/lib/checkin/service");
      const found = await syncIdSession((event.data.object as Stripe.Identity.VerificationSession).id);
      return found ? { handled: true } : { handled: false, note: "ukjent ID-sjekk" };
    }
    case "account.updated": {
      await syncConnectAccount(event.data.object as Stripe.Account);
      return { handled: true };
    }
    default:
      return { handled: false, note: `ignorert ${event.type}` };
  }
}

export async function handleVippsEvent(evt: VippsWebhookEvent): Promise<{ handled: boolean; note?: string }> {
  const store = getPaymentStore();
  const payment = await store.findPaymentByProviderReference(evt.reference);
  const fresh = await store.recordEvent({
    paymentId: payment?.id ?? null,
    provider: "vipps",
    type: `epayments.payment.${evt.name.toLowerCase()}.v1`,
    externalId: `${evt.reference}:${evt.pspReference}:${evt.name}`,
    payload: evt,
  });
  if (!fresh) return { handled: false, note: "duplikat" };
  if (!payment) return { handled: false, note: "ukjent referanse" };
  // Eldre forsøk (gjesten byttet betalingsmåte) skal ikke overskrive nyere.
  if (payment.providerReference !== evt.reference) return { handled: false, note: "gammelt forsøk" };
  await syncPayment(payment.id);
  return { handled: true };
}
