import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { PriceBreakdown } from "@/components/payments/PriceBreakdown";
import { getGuestLang } from "@/lib/guest-lang";
import { reportError } from "@/lib/observability";
import { formatGuestMoney, payT } from "@/lib/payments/i18n";
import { syncPayment } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import { PayShell } from "../../PayShell";
import { StayCard } from "../../StayCard";
import { AutoRefresh } from "./AutoRefresh";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ searchParams }: Params) {
  return { title: payT(await getGuestLang((await searchParams).lang)).metaReceipt };
}

export default async function ReceiptPage({ params, searchParams }: Params) {
  const { id } = await params;
  const store = getPaymentStore();
  let payment = await store.getPayment(id);
  if (!payment) notFound();
  const lang = await getGuestLang((await searchParams).lang ?? payment.guestLang);
  const t = payT(lang);
  // Gjesten kan komme tilbake før webhooken: spør leverandøren direkte.
  if (payment.status === "pending" || payment.status === "authorized") {
    const before = payment;
    payment = await syncPayment(id).catch(async (err) => {
      await reportError(err, { area: "payments", step: "receipt-sync", paymentId: id });
      return before;
    });
  }
  const account = await store.getAccount(payment.organizationId);
  const ok = ["paid", "partially_refunded", "refunded"].includes(payment.status);
  const waiting = payment.status === "pending" || payment.status === "authorized";
  const invoice = ok ? (await store.listInvoices(payment.organizationId)).find((i) => i.paymentId === id && i.kind !== "credit_note") : null;
  const money = (v: number) => formatGuestMoney(v, payment!.currency, lang, { decimals: true });

  return (
    <PayShell account={account} lang={lang} path={`/betal/${id}/kvittering`}>
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl border border-sand-200 bg-white p-6 text-center">
          {ok ? (
            <>
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h1 className="mt-3 font-display text-2xl font-semibold text-fjord-900">{t.thanksPaid(payment.guest.name.split(" ")[0])}</h1>
              <p className="mt-2 text-sm text-muted">
                {t.received(money(payment.capturedAmount))}
                {payment.provider === "stripe" ? t.withCard : ""}.
              </p>
              {payment.refundedAmount > 0 && <p className="mt-1 text-sm text-muted">{t.refunded(money(payment.refundedAmount))}</p>}
              {invoice && <p className="mt-1 text-xs text-muted">{t.receiptNumber(invoice.number)}</p>}
              {payment.receiptSentAt && payment.guest.email && <p className="mt-1 text-xs text-muted">{t.receiptEmailed(payment.guest.email)}</p>}
            </>
          ) : waiting ? (
            <>
              <Loader2 className="mx-auto h-12 w-12 animate-spin text-fjord-400" />
              <h1 className="mt-3 font-display text-2xl font-semibold text-fjord-900">{t.waitingTitle}</h1>
              <p className="mt-2 text-sm text-muted">{t.waitingText}</p>
              <AutoRefresh />
            </>
          ) : (
            <>
              <XCircle className="mx-auto h-12 w-12 text-rose-500" />
              <h1 className="mt-3 font-display text-2xl font-semibold text-fjord-900">{t.notCompletedTitle}</h1>
              <p className="mt-2 text-sm text-muted">{t.nothingCharged}</p>
              <Link href={`/betal/${id}?lang=${lang}`} className="mt-4 inline-flex h-10 items-center rounded-xl bg-fjord-800 px-4 text-sm font-semibold text-white">
                {t.tryAgain}
              </Link>
            </>
          )}
        </div>
        <StayCard stay={payment.stay} lang={lang} />
        <div className="rounded-2xl border border-sand-200 bg-white p-5">
          <PriceBreakdown quote={payment.quote} lang={lang} />
          <p className="mt-4 text-xs text-muted">
            {t.seller}: {account.legalName}
            {account.orgNumber ? `, ${t.orgNo} ${account.orgNumber}` : ""}
            {account.email ? ` · ${account.email}` : ""}
          </p>
        </div>
      </div>
    </PayShell>
  );
}
