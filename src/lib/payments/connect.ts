/**
 * Stripe Connect (Express): hver vert får sin egen Stripe-konto, og gjestebetalinger går som
 * «destination charges» rett til verten. Northguest tar eventuelt plattformgebyr (application fee).
 */
import type Stripe from "stripe";
import { appUrl, stripeConfig } from "./config";
import { getStripe } from "./stripe";
import { getPaymentStore } from "./store";

export async function createConnectOnboardingLink(organizationId: string, country: string = "NO"): Promise<{ url: string }> {
  const store = getPaymentStore();
  const account = await store.getAccount(organizationId);
  if (!stripeConfig().enabled) {
    await store.saveAccount({ ...account, stripeAccountId: "acct_demo", stripeChargesEnabled: true });
    return { url: `${appUrl()}/app/innstillinger/betaling?stripe=demo` };
  }
  const stripe = getStripe();
  let accountId = account.stripeAccountId;
  if (!accountId) {
    const created = await stripe.accounts.create({
      country,
      email: account.email ?? undefined,
      business_profile: { name: account.legalName, mcc: "7011", product_description: "Korttidsutleie av overnatting" },
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      controller: {
        fees: { payer: "application" },
        losses: { payments: "application" },
        stripe_dashboard: { type: "express" },
      },
      metadata: { organization_id: organizationId },
    });
    accountId = created.id;
    await store.saveAccount({ ...account, stripeAccountId: accountId, stripeChargesEnabled: false });
  }
  const link = await stripe.accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${appUrl()}/app/innstillinger/betaling?stripe=refresh`,
    return_url: `${appUrl()}/app/innstillinger/betaling?stripe=retur`,
  });
  return { url: link.url };
}

export async function createConnectDashboardLink(organizationId: string): Promise<{ url: string }> {
  const account = await getPaymentStore().getAccount(organizationId);
  if (!account.stripeAccountId) throw new Error("Ingen Stripe-konto");
  if (!stripeConfig().enabled) return { url: `${appUrl()}/app/innstillinger/betaling?stripe=demo` };
  const link = await getStripe().accounts.createLoginLink(account.stripeAccountId);
  return { url: link.url };
}

export async function syncConnectAccount(acct: Stripe.Account) {
  const store = getPaymentStore();
  const account = await store.findAccountByStripeId(acct.id);
  if (!account) return null;
  return store.saveAccount({ ...account, stripeChargesEnabled: Boolean(acct.charges_enabled) });
}
