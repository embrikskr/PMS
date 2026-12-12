import Link from "next/link";
import { FileText, Settings } from "lucide-react";
import { PageTitle, Panel } from "@/components/payments/ui";
import { minorMoney } from "@/components/payments/format";
import { getI18n } from "@/i18n/server";
import { paymentsText } from "@/i18n/messages/app/payments";
import { requireOrganizationIdForPage as requireOrganizationId } from "@/lib/payments/auth";
import { simulatedPaymentsAllowed } from "@/lib/payments/config";
import { checkoutOptions } from "@/lib/payments/providers";
import { getPaymentStore } from "@/lib/payments/store";
import { PaymentsTable } from "./PaymentsTable";
import { NewPaymentLink } from "./NewPaymentLink";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: paymentsText[(await getI18n()).locale].list.title };
}

export default async function PaymentsPage() {
  const org = await requireOrganizationId();
  const { locale } = await getI18n();
  const t = paymentsText[locale];
  const demo = simulatedPaymentsAllowed();
  const store = getPaymentStore();
  const [payments, invoices, account] = await Promise.all([
    store.listPayments(org),
    store.listInvoices(org),
    store.getAccount(org),
  ]);
  const currency = payments[0]?.currency ?? "NOK";
  const received = payments.reduce((s, p) => s + p.capturedAmount - p.refundedAmount, 0);
  const outstanding = payments.filter((p) => p.status === "requires_payment" || p.status === "pending").reduce((s, p) => s + p.amount, 0);
  const refunded = payments.reduce((s, p) => s + p.refundedAmount, 0);
  const vat = payments
    .filter((p) => p.capturedAmount > 0)
    .reduce((s, p) => s + Math.round((p.quote.vatTotal * (p.capturedAmount - p.refundedAmount)) / p.amount), 0);
  const lodging = payments
    .filter((p) => p.capturedAmount > 0 && p.quote.lodgingTax)
    .reduce((s, p) => s + Math.round((p.quote.lodgingTax!.amount * (p.capturedAmount - p.refundedAmount)) / p.amount), 0);
  const setupMissing = !account.stripeChargesEnabled;
  // Samme sjekk som betalingssiden: uten betalingsvalg kan ikke gjesten betale en ny lenke.
  const cardReady = checkoutOptions(account, currency).length > 0;

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageTitle
        title={t.list.title}
        translated
        actions={
          <>
            <Link href="/app/innstillinger/betaling" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-medium ring-1 ring-sand-300 hover:bg-sand-100">
              <Settings className="h-4 w-4" /> {t.list.setup}
            </Link>
            <NewPaymentLink cardReady={cardReady} />
          </>
        }
      />

      {(setupMissing || demo) && (
        <div className="mb-6 rounded-2xl border border-sol-200 bg-sol-50 p-4 text-sm text-sol-600">
          {demo ? t.list.demoBanner : t.list.connectStripe}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: t.list.statReceived, value: received },
          { label: t.list.statOutstanding, value: outstanding },
          { label: t.list.statRefunded, value: refunded },
          { label: t.list.statVat, value: vat },
          { label: t.list.statLodging, value: lodging },
        ].map((s) => (
          <Panel key={s.label} className="p-4">
            <div className="text-xs font-medium text-muted">{s.label}</div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-ink">{minorMoney(s.value, currency, locale)}</div>
          </Panel>
        ))}
      </div>

      <PaymentsTable
        payments={payments}
        invoiceByPayment={Object.fromEntries(invoices.filter((i) => i.kind !== "credit_note" && i.paymentId).map((i) => [i.paymentId!, i.id]))}
      />

      {invoices.length > 0 && (
        <Panel className="mt-6">
          <div className="flex items-center gap-2 px-5 pt-4 pb-2">
            <FileText className="h-4 w-4 text-fjord-400" />
            <h2 className="text-[15px] font-semibold">{t.list.invoicesTitle}</h2>
          </div>
          <ul className="divide-y divide-sand-200">
            {invoices.map((i) => (
              <li key={i.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <Link href={`/app/fakturaer/${i.id}`} className="font-medium text-fjord-700 hover:underline">
                  {t.docKind[i.kind]} {i.number}
                </Link>
                <span className="text-muted">{i.buyer.name}</span>
                <span className="tabular-nums">{minorMoney(i.grossTotal, i.currency, locale, { decimals: true })}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
