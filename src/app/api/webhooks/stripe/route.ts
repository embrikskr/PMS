import type Stripe from "stripe";
import { stripeConfig } from "@/lib/payments/config";
import { json } from "@/lib/payments/http";
import { getStripe } from "@/lib/payments/stripe";
import { handleStripeEvent } from "@/lib/payments/webhooks";
import { reportError } from "@/lib/observability";

export const runtime = "nodejs";

/**
 * Stripe-webhook. Registrer i Stripe Dashboard med hendelsene i docs/payments.md, eller lokalt:
 * stripe listen --forward-to localhost:3000/api/webhooks/stripe
 */
export async function POST(req: Request) {
  const cfg = stripeConfig();
  if (!cfg.enabled) return json({ error: "Stripe er ikke konfigurert" }, 503);
  const signature = req.headers.get("stripe-signature");
  if (!signature) return json({ error: "Mangler signatur" }, 400);
  const body = await req.text();

  let event: Stripe.Event | null = null;
  for (const secret of [cfg.webhookSecret, cfg.connectWebhookSecret].filter(Boolean)) {
    try {
      event = getStripe().webhooks.constructEvent(body, signature, secret);
      break;
    } catch {
      /* prøv neste hemmelighet */
    }
  }
  if (!cfg.webhookSecret && !cfg.connectWebhookSecret) {
    await reportError(new Error("STRIPE_WEBHOOK_SECRET mangler"), { area: "payments", step: "stripe-webhook" });
    return json({ error: "Webhook-hemmelighet mangler" }, 503);
  }
  if (!event) return json({ error: "Ugyldig signatur" }, 400);

  try {
    const result = await handleStripeEvent(event);
    return json({ received: true, ...result });
  } catch (err) {
    await reportError(err, { area: event.type.startsWith("customer.subscription") || event.type.startsWith("invoice.") ? "billing" : "payments", step: "stripe-webhook", eventType: event.type, eventId: event.id });
    // 500 gjør at Stripe prøver igjen senere (hendelsen er sluppet igjen i payment_events).
    return json({ error: "Behandling feilet" }, 500);
  }
}
