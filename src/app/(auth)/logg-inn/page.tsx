import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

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
          Ny hos Fjordly?{" "}
          <Link href="/registrer" className="font-semibold text-fjord-700 hover:underline">
            Prøv gratis i 14 dager
          </Link>
        </>
      }
    >
      <LoginForm next={neste} initialError={feil ? ERRORS[feil] : undefined} />
    </AuthShell>
  );
}
