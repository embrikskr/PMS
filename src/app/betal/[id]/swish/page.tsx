import { notFound } from "next/navigation";
import { formatMoney } from "@/lib/billing/money";
import { appUrl } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { swishAppUrl } from "@/lib/payments/swish";
import { SwishWait } from "./SwishWait";

export const dynamic = "force-dynamic";
export const metadata = { title: "Betala med Swish" };

/** Mobil: åpner Swish-appen. PC: viser QR-kode som skannes i Swish-appen. */
export default async function SwishPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string; ref?: string }>;
}) {
  const { id } = await params;
  const { token, ref } = await searchParams;
  const p = await getPaymentStore().getPayment(id);
  if (!p || p.provider !== "swish" || !ref || p.providerReference !== ref) notFound();
  const receipt = `${appUrl()}/betal/${p.id}/kvittering?ref=${ref}`;
  return (
    <div className="mx-auto max-w-sm px-4 py-8 sm:py-12">
      <div className="rounded-3xl bg-[#1f8a5b] p-6 text-white shadow-xl">
        <p className="text-xs uppercase tracking-wider opacity-80">Swish</p>
        <p className="mt-6 text-sm opacity-90">{p.description}</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums">{formatMoney(p.amount, p.currency, { decimals: true })}</p>
      </div>
      <SwishWait paymentId={p.id} appUrl={token ? swishAppUrl(token, receipt) : null} qrToken={token ?? null} receiptUrl={receipt} />
    </div>
  );
}
