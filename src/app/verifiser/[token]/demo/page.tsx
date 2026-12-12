import { notFound } from "next/navigation";
import { isIdentityDemo, publicVerification } from "@/lib/identity/service";
import { DemoApprove } from "./DemoApprove";

export const dynamic = "force-dynamic";

/** Simulert BankID-side, bare når ingen OIDC-nøkler er satt. */
export default async function DemoBankId({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ state?: string }> }) {
  if (!isIdentityDemo()) notFound();
  const { token } = await params;
  const { state } = await searchParams;
  const v = await publicVerification(token).catch(() => null);
  if (!v || !state) notFound();
  return (
    <div className="mx-auto max-w-sm">
      <div className="rounded-3xl bg-[#39134c] p-6 text-white shadow-xl">
        <p className="text-xs uppercase tracking-wider opacity-80">Demo · BankID</p>
        <p className="mt-6 text-lg font-semibold">Bekreft innlogging</p>
        <p className="mt-2 text-sm opacity-80">Dette er en simulert BankID fordi ingen BankID-avtale er satt opp. Navnet fra bookingen brukes.</p>
      </div>
      <DemoApprove token={token} state={state} />
    </div>
  );
}
