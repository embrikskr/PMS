import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { SubmitButton } from "@/components/auth/fields";
import { acceptInvitation } from "@/app/(auth)/actions";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Invitasjon" };

export default async function InvitationPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ feil?: string }>;
}) {
  const { token } = await params;
  const { feil } = await searchParams;
  const user = await getUser();

  if (!user) {
    const next = encodeURIComponent(`/invitasjon/${token}`);
    return (
      <AuthShell title="Du er invitert til Fjordly" subtitle="Logg inn eller opprett konto med e-postadressen invitasjonen ble sendt til.">
        <div className="space-y-3">
          <Link href={`/logg-inn?neste=${next}`} className="block rounded-lg bg-fjord-700 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-fjord-800">
            Logg inn
          </Link>
          <Link href="/registrer" className="block rounded-lg border border-sand-300 bg-white px-4 py-2.5 text-center text-sm font-semibold hover:bg-sand-100">
            Opprett konto
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Bli med i teamet" subtitle={`Du er logget inn som ${user.email}.`}>
      {feil && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800 ring-1 ring-red-200">
          Invitasjonen er ugyldig, utløpt eller gjelder en annen e-postadresse.
        </p>
      )}
      <form action={acceptInvitation}>
        <input type="hidden" name="token" value={token} />
        <SubmitButton>Godta invitasjon</SubmitButton>
      </form>
    </AuthShell>
  );
}
