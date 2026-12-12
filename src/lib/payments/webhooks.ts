/**
 * Behandling av webhooks fra Stripe og Vipps MobilePay. Hver hendelse lagres i payment_events
 * med leverandørens id, slik at samme hendelse aldri behandles to ganger. Vi henter alltid
 * fersk status fra leverandøren før vi endrer noe.
 */
import type Stripe from "stripe";
import { syncSubscriptionFromStripe } from "@/lib/billing/subscriptions";
import { syncConnectAccount } from "./connect";
import { snapshotFromIntent } from "./providers";
import { getStripe } from "./stripe";
import { getPaymentStore } from "./store";
import { applySnapshot, syncPayment } from "./service";
import type { VippsWebhookEvent } from "./vipps";

export async function handleStripeEvent(event: Stripe.Event): Promise<{ handled: boolean; note?: string }> {
  const store = getPaymentStore();
  const obj = event.data.object as { id?: string; metadata?: Record<string, string> | null };
  const paymentId =
    obj.metadata?.fjordly_payment_id ??
    (event.type.startsWith("checkout.session") ? (event.data.object as Stripe.Checkout.Session).client_reference_id : null);

  const fresh = await store.recordEvent({
    paymentId: paymentId && event.type.startsWith("checkout.session") && (event.data.object as Stripe.Checkout.Session).mode !== "payment" ? null : paymentId ?? null,
    provider: "stripe",
    type: event.type,
    externalId: event.id,
    payload: event,
  });
  if (!fresh) return { handled: false, note: "duplikat" };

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
        await store.savePayment({ ...payment, providerReference: session.id });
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
