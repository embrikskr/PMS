import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Opprett konto" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ pakke?: string; invitasjon?: string }> }) {
  const { pakke, invitasjon } = await searchParams;
  const invite = invitasjon && /^[a-f0-9]{16,128}$/i.test(invitasjon) ? invitasjon : undefined;
  const loginHref = invite ? `/logg-inn?neste=${encodeURIComponent(`/invitasjon/${invite}`)}` : "/logg-inn";
  return (
    <AuthShell
      title={invite ? "Opprett konto for å bli med" : `Kom i gang med ${company.product}`}
      subtitle={invite ? "Du blir med i teamet som har invitert deg." : "Opprett konto for utleien din."}
      footer={
        <>
          Har du allerede konto?{" "}
          <Link href={loginHref} className="font-semibold text-fjord-700 hover:underline">
            Logg inn
          </Link>
        </>
      }
    >
      <SignupForm plan={pakke} invite={invite} />
    </AuthShell>
  );
}
