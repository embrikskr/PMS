import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Logg inn" };

const ERRORS: Record<string, string> = {
  lenke: "Lenken er ugyldig eller utløpt. Prøv igjen.",
  oauth: "Innlogging med Google feilet. Prøv igjen.",
  "ikke-konfigurert": "Innlogging er ikke satt opp ennå.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ neste?: string; feil?: string }> }) {
  const { neste, feil } = await searchParams;
  return (
    <AuthShell
      title="Velkommen tilbake"
      subtitle="Logg inn for å se bookinger, innboks og kalender."
      footer={
        <>
          Ny hos {company.product}?{" "}
          <Link href="/registrer" className="font-semibold text-fjord-700 hover:underline">
            Kom i gang
          </Link>
        </>
      }
    >
      <LoginForm next={neste} initialError={feil ? ERRORS[feil] : undefined} />
    </AuthShell>
  );
}
