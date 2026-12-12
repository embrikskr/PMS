import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Clock } from "lucide-react";
import { PriceBreakdown } from "@/components/payments/PriceBreakdown";
import { checkoutOptions } from "@/lib/payments/providers";
import { getPaymentStore } from "@/lib/payments/store";
import { isDemoMode } from "@/lib/payments/config";
import { StayCard } from "../StayCard";
import { PayButtons } from "./PayButtons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getPaymentStore().getPayment(id);
  return { title: p ? `Betal for ${p.stay.propertyName}` : "Betaling" };
}

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avbrutt?: string }>;
}) {
  const { id } = await params;
  const { avbrutt } = await searchParams;
  const store = getPaymentStore();
  const payment = await store.getPayment(id);
  if (!payment) notFound();
  if (["paid", "partially_refunded", "refunded"].includes(payment.status)) redirect(`/betal/${id}/kvittering`);

  const account = await store.getAccount(payment.organizationId);
  const options = checkoutOptions(account, payment.currency);
  const expired = payment.status === "expired" || (payment.expiresAt !== null && payment.expiresAt < new Date().toISOString());
  const closed = expired || payment.status === "cancelled";

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
      <div className="space-y-6">
        <div>
          <p className="text-sm text-muted">Hei {payment.guest.name.split(" ")[0]},</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-fjord-900">Fullfør bookingen din</h1>
          <p className="mt-2 text-sm text-muted">
            {account.legalName} har reservert oppholdet for deg. Betal for å bekrefte.
          </p>
        </div>
        <StayCard stay={payment.stay} />
      </div>

      <aside className="h-fit rounded-2xl border border-sand-200 bg-white p-5 shadow-sm lg:sticky lg:top-6">
        <h2 className="mb-4 text-sm font-semibold text-ink">Prisdetaljer</h2>
        <PriceBreakdown quote={payment.quote} />

        <div className="mt-6">
          {closed ? (
            <div className="flex items-start gap-2 rounded-xl bg-sand-100 p-3 text-sm text-muted">
              <Clock className="mt-0.5 h-4 w-4" />
              <span>
                {expired ? "Betalingslenken har utløpt." : "Betalingen er avbrutt."} Ta kontakt med {account.legalName}
                {account.email ? ` på ${account.email}` : ""} for en ny lenke.
              </span>
            </div>
          ) : (
            <>
              {avbrutt && (
                <p className="mb-3 rounded-xl bg-sol-50 p-3 text-sm text-sol-600">Betalingen ble avbrutt. Du kan prøve igjen.</p>
              )}
              <PayButtons paymentId={payment.id} options={options.map((o) => o.choice)} />
              {isDemoMode() && (
                <p className="mt-3 text-center text-xs text-muted">Demomodus: ingen ekte penger trekkes.</p>
              )}
            </>
          )}
        </div>

        <ul className="mt-6 space-y-1.5 text-xs text-muted">
          <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-fjord-400" /> Kvittering med mva rett etter betaling</li>
          <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-fjord-400" /> Priser i {payment.currency}, inkludert alle avgifter</li>
        </ul>
      </aside>
    </div>
  );
}
