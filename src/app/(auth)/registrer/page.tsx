import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = { title: "Opprett konto" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ pakke?: string }> }) {
  const { pakke } = await searchParams;
  return (
    <AuthShell
      title="Kom i gang med Fjordly"
      subtitle="Koble til Airbnb og Booking.com på minutter. 14 dager gratis."
      footer={
        <>
          Har du allerede konto?{" "}
          <Link href="/logg-inn" className="font-semibold text-fjord-700 hover:underline">
            Logg inn
          </Link>
        </>
      }
    >
      <SignupForm plan={pakke} />
    </AuthShell>
  );
}
