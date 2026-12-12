import Link from "next/link";
import { PageTitle } from "@/components/payments/ui";
import { getI18n } from "@/i18n/server";
import { paymentsText } from "@/i18n/messages/app/payments";
import { defaultLodgingTaxRules } from "@/lib/billing/tax";
import { requireOrganizationIdForPage as requireOrganizationId } from "@/lib/payments/auth";
import { simulatedPaymentsAllowed, stripeConfig, vippsConfig } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { PaymentSettingsForm } from "./PaymentSettingsForm";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: paymentsText[(await getI18n()).locale].settings.title };
}

export default async function PaymentSettingsPage({ searchParams }: { searchParams: Promise<{ stripe?: string }> }) {
  const org = await requireOrganizationId();
  const t = paymentsText[(await getI18n()).locale].settings;
  const store = getPaymentStore();
  const [account, tax] = await Promise.all([store.getAccount(org), store.getTaxSettings(org, null)]);
  const { stripe } = await searchParams;
  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
      <PageTitle
        title={t.title}
        translated
        actions={
          <Link href="/app/avtaler" className="inline-flex h-9 items-center rounded-xl bg-white px-3.5 text-sm font-medium ring-1 ring-sand-300 hover:bg-sand-100">
            {t.policiesLink}
          </Link>
        }
      />
      {stripe === "retur" && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {t.stripeReturn}
        </div>
      )}
      <PaymentSettingsForm
        account={account}
        tax={tax}
        municipalities={defaultLodgingTaxRules().map((r) => ({ code: r.municipalityCode, name: r.municipality, from: r.effectiveFrom }))}
        env={{ demo: simulatedPaymentsAllowed(), stripe: stripeConfig().enabled, stripeTest: stripeConfig().testMode, vipps: vippsConfig().enabled, vippsEnv: vippsConfig().env }}
      />
    </div>
  );
}
