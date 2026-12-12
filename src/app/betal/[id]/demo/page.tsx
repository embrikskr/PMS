import { notFound } from "next/navigation";
import { getGuestLang } from "@/lib/guest-lang";
import { simulatedPaymentsAllowed } from "@/lib/payments/config";
import { formatGuestMoney, payT } from "@/lib/payments/i18n";
import { getPaymentStore } from "@/lib/payments/store";
import { PayShell } from "../../PayShell";
import { DemoApprove } from "./DemoApprove";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return { title: payT(await getGuestLang((await searchParams).lang)).metaDemo };
}

/** Simulert Vipps-/kortside, brukes bare når ingen API-nøkler er satt. */
export default async function DemoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ via?: string; lang?: string }>;
}) {
  if (!simulatedPaymentsAllowed()) notFound();
  const { id } = await params;
  const { via, lang: langParam } = await searchParams;
  const p = await getPaymentStore().getPayment(id);
  if (!p) notFound();
  const swish = via === "swish";
  const vipps = via !== "stripe" && !swish;
  const account = await getPaymentStore().getAccount(p.organizationId);
  // Samme språkvalg som betalingssiden: ?lang=, ellers språket gjesten booket på.
  const lang = await getGuestLang(langParam ?? p.guestLang);
  const t = payT(lang);
  return (
    <PayShell account={account} lang={lang} path={`/betal/${id}/demo`}>
    <div className="mx-auto max-w-sm">
      <div className={`rounded-3xl p-6 text-white shadow-xl ${swish ? "bg-[#1f8a5b]" : vipps ? "bg-[#ff5b24]" : "bg-[#255fac]"}`}>
        <p className="text-xs uppercase tracking-wider opacity-80">Demo · {swish ? "Swish" : vipps ? "Vipps MobilePay" : t.demoCard}</p>
        <p className="mt-6 text-sm opacity-90">{p.description}</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums">{formatGuestMoney(p.amount, p.currency, lang, { decimals: true })}</p>
        <p className="mt-6 text-xs opacity-80">
          {t.demoExplain}
        </p>
      </div>
      <DemoApprove paymentId={p.id} vipps={vipps} lang={lang} labels={{ cancel: t.demoCancel, pay: t.demoPay, approve: t.demoApprove }} />
    </div>
    </PayShell>
  );
}
