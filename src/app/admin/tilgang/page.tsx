import { Panel, PageTitle } from "@/components/payments/ui";
import { requireAdminPage } from "../guard";
import { features } from "@/lib/features";
import { ACCESS_LINK_DAYS, accessLinksConfigured, createAccessToken } from "@/lib/signup-access";
import { siteUrl } from "@/lib/supabase/env";
import { sendAccessLink } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tilgang" };

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

/** Personlige registreringslenker til dem vi sier ja til (registreringen er ellers stengt). */
export default async function AccessAdminPage({ searchParams }: { searchParams: Promise<{ epost?: string; sendt?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const email = (sp.epost ?? "").trim().toLowerCase();
  const valid = EMAIL_RE.test(email);
  const token = valid ? createAccessToken(email) : null;
  const link = token ? `${siteUrl()}/registrer?tilgang=${token}` : null;

  return (
    <div className="max-w-xl">
      <PageTitle title="Gi en kunde tilgang" />
      <Panel>
        <div className="space-y-4 p-5">
          <p className="text-sm text-muted">
            {features.openSignup
              ? "Åpen registrering er slått på, så alle kan opprette konto selv."
              : `Ingen kan opprette konto selv. Lag en personlig lenke til dem du sier ja til. Den virker bare for den e-posten, i ${ACCESS_LINK_DAYS} dager.`}
          </p>
          {!accessLinksConfigured() && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Lenker kan ikke lages før FJORDLY_ADMIN_TOKEN eller SIGNUP_LINK_SECRET (minst 24 tegn) er satt i Vercel.
            </p>
          )}
          <form method="get" action="/admin/tilgang" className="flex flex-wrap items-end gap-3">
            <label className="block min-w-64 flex-1 text-sm font-medium">
              Kundens e-post
              <input type="email" name="epost" required defaultValue={email} className="mt-1.5 block w-full rounded-md border border-sand-300 bg-white px-3 py-2 text-sm font-normal" />
            </label>
            <button className="h-9 rounded-md bg-fjord-800 px-4 text-sm font-medium text-white hover:bg-fjord-700">Lag lenke</button>
          </form>
          {link && (
            <div className="space-y-3 border-t border-sand-200 pt-4 text-sm">
              <p>
                Lenke for <strong>{email}</strong>:
              </p>
              <textarea readOnly value={link} rows={3} className="block w-full rounded-md border border-sand-300 bg-sand-50 p-3 font-mono text-xs break-all" />
              <form action={sendAccessLink}>
                <input type="hidden" name="epost" value={email} />
                <button className="rounded-md border border-sand-300 bg-white px-4 py-2 text-sm font-medium hover:bg-sand-50">Send lenken på e-post</button>
              </form>
              {sp.sendt === "ja" && <p className="text-emerald-700">Lenken er sendt til {email}.</p>}
              {sp.sendt === "nei" && <p className="text-amber-800">E-post er ikke satt opp ennå. Kopier lenken og send den selv.</p>}
              {sp.sendt === "feil" && <p className="text-red-700">Kunne ikke lage lenken.</p>}
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
