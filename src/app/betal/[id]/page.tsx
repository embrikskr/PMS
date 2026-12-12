import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Clock } from "lucide-react";
import { PriceBreakdown } from "@/components/payments/PriceBreakdown";
import { getGuestLang } from "@/lib/guest-lang";
import { simulatedPaymentsAllowed } from "@/lib/payments/config";
import { payT } from "@/lib/payments/i18n";
import { describePolicy } from "@/lib/payments/policies";
import { getCancellationPolicy } from "@/lib/payments/policy-store";
import { describeProtection } from "@/lib/payments/protection";
import { checkoutOptions } from "@/lib/payments/providers";
import { hostName } from "@/lib/payments/receipt";
import { policyForPayment } from "@/lib/payments/refunds";
import { directBookingOpen } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import { PayShell } from "../PayShell";
import { StayCard } from "../StayCard";
import { PayButtons } from "./PayButtons";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ avbrutt?: string; lang?: string }> };

export async function generateMetadata({ params, searchParams }: Params) {
  const { id } = await params;
  const p = await getPaymentStore().getPayment(id);
  const lang = await getGuestLang((await searchParams).lang ?? p?.guestLang);
  return { title: p ? payT(lang).metaPay(p.stay.propertyName) : payT(lang).priceDetails };
}

export default async function PayPage({ params, searchParams }: Params) {
  const { id } = await params;
  const sp = await searchParams;
  const store = getPaymentStore();
  const payment = await store.getPayment(id);
  if (!payment) notFound();
  // Språk: ?lang= i lenken, ellers språket gjesten booket på, ellers cookie/nettleser.
  const lang = await getGuestLang(sp.lang ?? payment.guestLang);
  if (["paid", "partially_refunded", "refunded"].includes(payment.status)) redirect(`/betal/${id}/kvittering?lang=${lang}`);
  const t = payT(lang);

  const account = await store.getAccount(payment.organizationId);
  const host = hostName(account);
  const options = checkoutOptions(account, payment.currency);
  const expired = payment.status === "expired" || (payment.expiresAt !== null && payment.expiresAt < new Date().toISOString());
  // Direktebooking på en nettside som ikke lenger er publisert: betalingen er stengt.
  const unpublished = !(await directBookingOpen(payment));
  const closed = expired || unpublished || payment.status === "cancelled";
  const policy = policyForPayment(payment, payment.cancellationPolicyId ? undefined : await getCancellationPolicy(payment.organizationId, payment.propertyId));
  const damageFee = payment.protection?.damageFee ?? 0;
  const protectionLines = describeProtection(
    { mode: payment.protection?.deposit ? "deposit" : damageFee > 0 ? "fee" : "none", deposit: payment.protection?.deposit ?? null, feeAmount: damageFee },
    lang,
    payment.currency,
  );

  return (
    <PayShell account={account} lang={lang} path={`/betal/${id}`}>
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <div>
            <p className="text-sm text-muted">{t.hi(payment.guest.name.split(" ")[0])}</p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-fjord-900">{t.completeBooking}</h1>
            <p className="mt-2 text-sm text-muted">{t.reservedBy(host)}</p>
          </div>
          <StayCard stay={payment.stay} lang={lang} />
          <div className="rounded-2xl border border-sand-200 bg-white p-5 text-sm">
            <h2 className="font-semibold text-ink">{t.cancellationTitle}</h2>
            <ul className="mt-2 space-y-1 text-muted">
              {describePolicy(policy, lang).map((line) => (
                <li key={line}>{line}</li>
              ))}
              {protectionLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="h-fit rounded-2xl border border-sand-200 bg-white p-5 shadow-sm lg:sticky lg:top-6">
          <h2 className="mb-4 text-sm font-semibold text-ink">{t.priceDetails}</h2>
          <PriceBreakdown quote={payment.quote} lang={lang} />

          <div className="mt-6">
            {closed ? (
              <div className="flex items-start gap-2 rounded-xl bg-sand-100 p-3 text-sm text-muted">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {expired ? t.linkExpired : t.paymentCancelled} {t.contactHost(host, account.email)}
                </span>
              </div>
            ) : (
              <>
                {sp.avbrutt && <p className="mb-3 rounded-xl bg-sol-50 p-3 text-sm text-sol-600">{t.cancelledTryAgain}</p>}
                <PayButtons paymentId={payment.id} options={options.map((o) => o.choice)} labels={{ card: t.payWithCard, notSetUp: t.notSetUp, error: t.somethingWrong }} />
                {simulatedPaymentsAllowed() && <p className="mt-3 text-center text-xs text-muted">{t.demoNote}</p>}
              </>
            )}
          </div>

          <ul className="mt-6 space-y-1.5 text-xs text-muted">
            {payment.guest.email && payment.sendReceipt !== false && (
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-fjord-400" /> {t.receiptAfter}</li>
            )}
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-fjord-400" /> {t.pricesIn(payment.currency)}</li>
          </ul>
        </aside>
      </div>
    </PayShell>
  );
}
