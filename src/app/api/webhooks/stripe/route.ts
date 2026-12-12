import type Stripe from "stripe";
import { stripeConfig } from "@/lib/payments/config";
import { json } from "@/lib/payments/http";
import { getStripe } from "@/lib/payments/stripe";
import { handleStripeEvent } from "@/lib/payments/webhooks";

export const runtime = "nodejs";

/**
 * Stripe-webhook. Registrer i Stripe Dashboard (testmodus) med hendelsene i README-en, eller lokalt:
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
  if (!event) return json({ error: "Ugyldig signatur" }, 400);

  try {
    const result = await handleStripeEvent(event);
    return json({ received: true, ...result });
  } catch (err) {
    console.error("[stripe-webhook]", event.type, err);
    // 500 gjør at Stripe prøver igjen senere.
    return json({ error: "Behandling feilet" }, 500);
  }
}
