import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { PriceBreakdown } from "@/components/payments/PriceBreakdown";
import { formatMoney } from "@/lib/billing/money";
import { syncPayment } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import { StayCard } from "../../StayCard";
import { AutoRefresh } from "./AutoRefresh";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kvittering" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getPaymentStore();
  let payment = await store.getPayment(id);
  if (!payment) notFound();
  // Gjesten kan komme tilbake før webhooken: spør leverandøren direkte.
  if (payment.status === "pending" || payment.status === "authorized") {
    payment = await syncPayment(id).catch(() => payment!);
  }
  const account = await store.getAccount(payment.organizationId);
  const ok = ["paid", "partially_refunded", "refunded"].includes(payment.status);
  const waiting = payment.status === "pending" || payment.status === "authorized";
  const invoice = ok ? (await store.listInvoices(payment.organizationId)).find((i) => i.paymentId === id && i.kind !== "credit_note") : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-2xl border border-sand-200 bg-white p-6 text-center">
        {ok ? (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-3 font-display text-2xl font-semibold text-fjord-900">Takk, {payment.guest.name.split(" ")[0]}! Oppholdet er betalt.</h1>
            <p className="mt-2 text-sm text-muted">
              Vi har mottatt {formatMoney(payment.capturedAmount, payment.currency, { decimals: true })}
              {payment.provider === "vipps" ? " med Vipps MobilePay" : payment.provider === "stripe" ? " med kort" : ""}.
            </p>
            {invoice && <p className="mt-1 text-xs text-muted">Kvitteringsnummer {invoice.number}</p>}
          </>
        ) : waiting ? (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-fjord-400" />
            <h1 className="mt-3 font-display text-2xl font-semibold text-fjord-900">Venter på bekreftelse</h1>
            <p className="mt-2 text-sm text-muted">Dette tar vanligvis noen sekunder. Siden oppdateres av seg selv.</p>
            <AutoRefresh />
          </>
        ) : (
          <>
            <XCircle className="mx-auto h-12 w-12 text-rose-500" />
            <h1 className="mt-3 font-display text-2xl font-semibold text-fjord-900">Betalingen ble ikke fullført</h1>
            <p className="mt-2 text-sm text-muted">Ingen penger er trukket.</p>
            <Link href={`/betal/${id}`} className="mt-4 inline-flex h-10 items-center rounded-xl bg-fjord-800 px-4 text-sm font-semibold text-white">
              Prøv igjen
            </Link>
          </>
        )}
      </div>
      <StayCard stay={payment.stay} />
      <div className="rounded-2xl border border-sand-200 bg-white p-5">
        <PriceBreakdown quote={payment.quote} />
        <p className="mt-4 text-xs text-muted">
          Selger: {account.legalName}
          {account.orgNumber ? `, org.nr. ${account.orgNumber}` : ""}
          {account.email ? ` · ${account.email}` : ""}
        </p>
      </div>
    </div>
  );
}
