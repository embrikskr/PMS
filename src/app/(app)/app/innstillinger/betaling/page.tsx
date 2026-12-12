import { PageTitle } from "@/components/payments/ui";
import { LODGING_TAX_RULES } from "@/lib/billing/tax";
import { requireOrganizationIdForPage as requireOrganizationId } from "@/lib/payments/auth";
import { isDemoMode, stripeConfig, vippsConfig } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { PaymentSettingsForm } from "./PaymentSettingsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Betalingsoppsett" };

export default async function PaymentSettingsPage({ searchParams }: { searchParams: Promise<{ stripe?: string }> }) {
  const org = await requireOrganizationId();
  const store = getPaymentStore();
  const [account, tax] = await Promise.all([store.getAccount(org), store.getTaxSettings(org, null)]);
  const { stripe } = await searchParams;
  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
      <PageTitle title="Betalingsoppsett" subtitle="Hvordan gjestene betaler, og hvordan mva og besøksbidrag beregnes." />
      {stripe === "retur" && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          Takk! Stripe sjekker opplysningene dine. Status oppdateres her automatisk.
        </div>
      )}
      <PaymentSettingsForm
        account={account}
        tax={tax}
        municipalities={LODGING_TAX_RULES.map((r) => ({ code: r.municipalityCode, name: r.municipality, from: r.effectiveFrom }))}
        env={{ demo: isDemoMode(), stripe: stripeConfig().enabled, stripeTest: stripeConfig().testMode, vipps: vippsConfig().enabled, vippsEnv: vippsConfig().env }}
      />
    </div>
  );
}
