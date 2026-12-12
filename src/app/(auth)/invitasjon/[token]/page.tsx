import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { SubmitButton } from "@/components/auth/fields";
import { acceptInvitation } from "@/app/(auth)/actions";
import { getUser } from "@/lib/auth";
import { company } from "@/lib/company";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isOrgRole, ROLE_LABEL } from "@/lib/data/team";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invitasjon", robots: { index: false } };

type Invite = { organizationId: string; orgName: string; role: string; accepted: boolean; expired: boolean };

/** Slår opp invitasjonen for å vise hvem som inviterer. Krever service-nøkkel; uten den vises en nøytral side. */
async function lookup(token: string): Promise<Invite | null | undefined> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return undefined;
  try {
    const { data } = await createAdminClient()
      .from("organization_invitations")
      .select("organization_id, role, accepted_at, expires_at, organization:organizations(name)")
      .eq("token", token)
      .maybeSingle();
    if (!data) return null;
    const org = data.organization as { name: string } | null;
    return { organizationId: data.organization_id, orgName: org?.name ?? "", role: data.role, accepted: !!data.accepted_at, expired: +new Date(data.expires_at) < Date.now() };
  } catch {
    return undefined;
  }
}

function Problem({ title, text }: { title: string; text: string }) {
  return (
    <AuthShell title={title} subtitle={text}>
      <Link href="/logg-inn" className="block rounded-lg border border-sand-300 bg-white px-4 py-2.5 text-center text-sm font-semibold hover:bg-sand-100">
        Til innlogging
      </Link>
    </AuthShell>
  );
}

export default async function InvitationPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ feil?: string }>;
}) {
  const { token } = await params;
  const { feil } = await searchParams;

  if (!isSupabaseConfigured) {
    return <Problem title="Invitasjoner er ikke aktive i demo" text="Innlogging er ikke satt opp her, så invitasjonen kan ikke godtas. I en ekte konto fører lenken til teamet du er invitert til." />;
  }
  if (!/^[a-f0-9]{16,128}$/i.test(token)) {
    return <Problem title="Ugyldig invitasjon" text="Lenken er ikke riktig. Be den som inviterte deg om å sende invitasjonen på nytt." />;
  }

  const [user, invite] = await Promise.all([getUser(), lookup(token)]);
  if (invite === null) {
    return <Problem title="Invitasjonen finnes ikke" text="Den kan ha blitt trukket tilbake. Be den som inviterte deg om å sende en ny." />;
  }

  // Allerede med i teamet (f.eks. meldt inn automatisk ved registrering): rett til dashbordet.
  if (user && invite) {
    const supabase = await createClient();
    const { data: member } = await supabase.from("organization_members").select("id").eq("organization_id", invite.organizationId).eq("user_id", user.id).maybeSingle();
    if (member) redirect("/app");
  }
  if (invite?.accepted) {
    return <Problem title="Invitasjonen er allerede brukt" text="Logg inn for å komme til dashbordet." />;
  }
  if (invite?.expired) {
    return <Problem title="Invitasjonen er utløpt" text="Be den som inviterte deg om å sende invitasjonen på nytt." />;
  }

  const where = invite?.orgName ? invite.orgName : company.product;
  const role = invite && isOrgRole(invite.role) ? ROLE_LABEL[invite.role].toLowerCase() : null;

  if (!user) {
    const next = encodeURIComponent(`/invitasjon/${token}`);
    return (
      <AuthShell
        title={`Du er invitert til ${where}`}
        subtitle={`${role ? `Du er invitert som ${role}. ` : ""}Logg inn eller opprett konto med e-postadressen invitasjonen ble sendt til.`}
      >
        <div className="space-y-3">
          <Link href={`/registrer?invitasjon=${token}`} className="block rounded-lg bg-fjord-700 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-fjord-800">
            Opprett konto
          </Link>
          <Link href={`/logg-inn?neste=${next}`} className="block rounded-lg border border-sand-300 bg-white px-4 py-2.5 text-center text-sm font-semibold hover:bg-sand-100">
            Jeg har konto: logg inn
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={`Bli med i ${where}`} subtitle={`Du er logget inn som ${user.email}.${role ? ` Du blir med som ${role}.` : ""}`}>
      {feil && (
        <div role="alert" className="mb-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800 ring-1 ring-red-200">
          Invitasjonen er ugyldig, utløpt eller gjelder en annen e-postadresse. Er du allerede med i teamet?{" "}
          <Link href="/app" className="font-semibold underline">
            Gå til dashbordet
          </Link>
          .
        </div>
      )}
      <form action={acceptInvitation}>
        <input type="hidden" name="token" value={token} />
        <SubmitButton>Godta invitasjon</SubmitButton>
      </form>
    </AuthShell>
  );
}
