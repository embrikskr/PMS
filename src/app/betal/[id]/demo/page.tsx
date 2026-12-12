import { notFound } from "next/navigation";
import { formatMoney } from "@/lib/billing/money";
import { isDemoMode } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { PayShell } from "../../PayShell";
import { DemoApprove } from "./DemoApprove";

export const dynamic = "force-dynamic";
export const metadata = { title: "Demobetaling" };

/** Simulert Vipps-/kortside, brukes bare når ingen API-nøkler er satt. */
export default async function DemoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ via?: string }>;
}) {
  if (!isDemoMode()) notFound();
  const { id } = await params;
  const { via } = await searchParams;
  const p = await getPaymentStore().getPayment(id);
  if (!p) notFound();
  const swish = via === "swish";
  const vipps = via !== "stripe" && !swish;
  const account = await getPaymentStore().getAccount(p.organizationId);
  return (
    <PayShell account={account} lang={p.guestLang ?? "nb"} path={`/betal/${id}/demo`}>
    <div className="mx-auto max-w-sm">
      <div className={`rounded-3xl p-6 text-white shadow-xl ${swish ? "bg-[#1f8a5b]" : vipps ? "bg-[#ff5b24]" : "bg-[#255fac]"}`}>
        <p className="text-xs uppercase tracking-wider opacity-80">Demo · {swish ? "Swish" : vipps ? "Vipps MobilePay" : "Kortbetaling"}</p>
        <p className="mt-6 text-sm opacity-90">{p.description}</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums">{formatMoney(p.amount, p.currency, { decimals: true })}</p>
        <p className="mt-6 text-xs opacity-80">
          Dette er en simulert betaling fordi ingen Stripe-nøkler er satt. Ingen penger trekkes.
        </p>
      </div>
      <DemoApprove paymentId={p.id} vipps={vipps} />
    </div>
    </PayShell>
  );
}
