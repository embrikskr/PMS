import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { company } from "@/lib/company";
import { features } from "@/lib/features";
import { readAccessToken } from "@/lib/signup-access";

export const metadata: Metadata = { title: "Opprett konto" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ pakke?: string; invitasjon?: string; tilgang?: string }> }) {
  const { pakke, invitasjon, tilgang } = await searchParams;
  const invite = invitasjon && /^[a-f0-9]{16,128}$/i.test(invitasjon) ? invitasjon : undefined;
  const loginHref = invite ? `/logg-inn?neste=${encodeURIComponent(`/invitasjon/${invite}`)}` : "/logg-inn";
  // Åpen registrering er skrudd av: bare teaminvitasjoner og personlige lenker fra /admin/tilgang slipper inn.
  const access = !features.openSignup && !invite ? readAccessToken(tilgang) : null;
  if (!features.openSignup && !invite && !access) {
    return (
      <AuthShell
        title="Vi tar inn nye kunder etter avtale"
        subtitle={
          tilgang
            ? "Lenken er ugyldig eller utløpt. Ta kontakt, så sender vi deg en ny."
            : "Fortell oss om utleien din, så tar vi kontakt og setter opp kontoen sammen med deg."
        }
        footer={
          <>
            Har du allerede konto?{" "}
            <Link href="/logg-inn" className="font-semibold text-fjord-700 hover:underline">
              Logg inn
            </Link>
          </>
        }
      >
        <Link href="/bli-kunde" className="block rounded-lg bg-fjord-700 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-fjord-800">
          Bli kunde
        </Link>
      </AuthShell>
    );
  }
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
      <SignupForm plan={pakke} invite={invite} access={access ? { token: tilgang!, email: access.email } : undefined} />
    </AuthShell>
  );
}
