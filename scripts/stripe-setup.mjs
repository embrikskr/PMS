#!/usr/bin/env node
/**
 * Oppretter Start-prisen i Stripe (149 kr per enhet per måned; bruk en TESTNØKKEL først), en
 * 25 % MVA-sats for abonnementene, og kundeportalen. Proff og Byrå har pris etter avtale og
 * lages per tilbud i /admin/tilbud. Trygt å kjøre flere ganger: eksisterende lookup_keys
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

// Holdes i synk med src/lib/billing/plans.ts. Bare Start har fast pris (149 kr per enhet per måned).
// Proff og Byrå har pris etter avtale: hvert tilbud får sin egen Stripe-pris (src/lib/billing/offers.ts).
// Appen oppretter også Start-prisen selv første gang noen kjøper, så dette steget er valgfritt.
const PRODUCT_NAME = process.env.NEXT_PUBLIC_PRODUCT_NAME || "Northyhost";
const PLANS = [{ id: "starter", name: "Start", lookupKey: "fjordly_start_unit_monthly", monthly: 14900 }];

for (const plan of PLANS) {
  const existing = await stripe.prices.list({ lookup_keys: [plan.lookupKey], active: true, limit: 1 });
  if (existing.data[0]) {
    console.log(`${plan.name}: ${existing.data[0].id} (finnes fra før)`);
    continue;
  }
  const found = await stripe.products.search({ query: `metadata['fjordly_plan']:'${plan.id}'` }).catch(() => ({ data: [] }));
  const product =
    found.data.find((p) => p.active) ??
    (await stripe.products.create({
      name: `${PRODUCT_NAME} ${plan.name}`,
      description: "Pris per utleieenhet per måned",
      unit_label: "enhet",
      metadata: { fjordly_plan: plan.id },
    }));
  const price = await stripe.prices.create({
    product: product.id,
    currency: "nok",
    unit_amount: plan.monthly,
    recurring: { interval: "month", usage_type: "licensed" },
    tax_behavior: "exclusive",
    lookup_key: plan.lookupKey,
    nickname: `${plan.name} per enhet (månedlig)`,
    metadata: { fjordly_plan: plan.id },
  });
  console.log(`${plan.name}: ${price.id} (149 kr per enhet per måned)`);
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
  business_profile: { headline: `${PRODUCT_NAME}: administrer abonnementet ditt` },
  features: {
    customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id", "name"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
  },
});
console.log(`Kundeportal: ${portal.id} (sett som standard i Stripe Dashboard hvis ønskelig)`);
