#!/usr/bin/env node
/**
 * Oppretter Fjordly-produktene og -prisene i Stripe (bruk en TESTNØKKEL), en 25 % MVA-sats
 * for abonnementene, og kundeportalen. Trygt å kjøre flere ganger: eksisterende lookup_keys
 * gjenbrukes.
 *
 *   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.mjs
 */
import Stripe from "stripe";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("Sett STRIPE_SECRET_KEY (sk_test_...)");
  process.exit(1);
}
if (!key.startsWith("sk_test_") && !process.argv.includes("--live")) {
  console.error("Dette ser ikke ut som en testnøkkel. Legg til --live hvis du virkelig mener det.");
  process.exit(1);
}
const stripe = new Stripe(key);

// Holdes i synk med src/lib/billing/plans.ts
const PLANS = [
  { id: "pro", name: "Fjordly Pro", monthly: 14900, yearlyMonthly: 12400 },
  // Bedrift har ingen fast pris: hvert tilbud får sin egen Stripe-pris (src/lib/billing/offers.ts).
];

async function ensurePrice(product, lookupKey, unitAmount, interval) {
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  if (existing.data[0]) return existing.data[0];
  return stripe.prices.create({
    product: product.id,
    currency: "nok",
    unit_amount: unitAmount,
    recurring: { interval, usage_type: "licensed" },
    tax_behavior: "exclusive",
    lookup_key: lookupKey,
    nickname: `${product.name} per enhet (${interval === "month" ? "månedlig" : "årlig"})`,
  });
}

for (const plan of PLANS) {
  const found = await stripe.products.search({ query: `metadata['fjordly_plan']:'${plan.id}'` }).catch(() => ({ data: [] }));
  const product =
    found.data[0] ??
    (await stripe.products.create({
      name: plan.name,
      description: "Pris per utleieenhet",
      unit_label: "enhet",
      metadata: { fjordly_plan: plan.id },
    }));
  const m = await ensurePrice(product, `fjordly_${plan.id}_unit_monthly`, plan.monthly, "month");
  const y = await ensurePrice(product, `fjordly_${plan.id}_unit_yearly`, plan.yearlyMonthly * 12, "year");
  console.log(`${plan.name}: ${m.id} (mnd), ${y.id} (år)`);
}

const rates = await stripe.taxRates.list({ active: true, limit: 100 });
const mva =
  rates.data.find((r) => r.metadata?.fjordly === "mva25") ??
  (await stripe.taxRates.create({
    display_name: "MVA",
    percentage: 25,
    inclusive: false,
    country: "NO",
    jurisdiction: "NO",
    tax_type: "vat",
    metadata: { fjordly: "mva25" },
  }));
console.log(`MVA-sats: ${mva.id}  -> sett STRIPE_TAX_RATE_ID=${mva.id}`);

const portal = await stripe.billingPortal.configurations.create({
  business_profile: { headline: "Fjordly – administrer abonnementet ditt" },
  features: {
    customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id", "name"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
  },
});
console.log(`Kundeportal: ${portal.id} (sett som standard i Stripe Dashboard hvis ønskelig)`);
