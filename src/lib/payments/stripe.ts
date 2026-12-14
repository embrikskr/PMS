import Stripe from "stripe";
import { stripeConfig } from "./config";

let client: Stripe | null = null;

/** Stripe-klient. Kaster hvis STRIPE_SECRET_KEY mangler; sjekk stripeConfig().enabled først. */
export function getStripe(): Stripe {
  const cfg = stripeConfig();
  if (!cfg.enabled) throw new Error("STRIPE_SECRET_KEY er ikke satt");
  if (!client) {
    client = new Stripe(cfg.secretKey, {
      appInfo: { name: "Northyhost PMS", version: "0.1.0" },
      maxNetworkRetries: 2,
    });
  }
  return client;
}

/** Stripe forventer små bokstaver for valuta. */
export function stripeCurrency(c: string): string {
  return c.toLowerCase();
}
