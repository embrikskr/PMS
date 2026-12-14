import { redirect } from "next/navigation";
import { PageTitle, Panel } from "@/components/payments/ui";
import { requirePlatformAdmin } from "@/lib/billing/admin";
import { features } from "@/lib/features";
import { listLeads, type Lead } from "@/lib/leads/store";
import { reportError } from "@/lib/observability";
import { ACCESS_LINK_DAYS, accessLinksConfigured, createAccessToken } from "@/lib/signup-access";
import { siteUrl } from "@/lib/supabase/env";
import { sendAccessLink } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nye kunder" };

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

/** Northguest-admin: forespørsler fra /bli-kunde, og personlige registreringslenker til dem vi sier ja til. */
export default async function CustomersAdminPage({ searchParams }: { searchParams: Promise<{ epost?: string; sendt?: string }> }) {
  try {
    await requirePlatformAdmin();
  } catch {
    redirect("/admin/logg-inn");
  }
  const sp = await searchParams;
  const email = (sp.epost ?? "").trim().toLowerCase();
  const valid = EMAIL_RE.test(email);
  const token = valid ? createAccessToken(email) : null;
  const link = token ? `${siteUrl()}/registrer?tilgang=${token}` : null;
  const leads = await listLeads({ kind: "tilgang" }).catch(async (err): Promise<Lead[]> => {
    await reportError(err, { area: "other", where: "admin.kunder" });
    return [];
  });

  return (
    <div>
      <PageTitle title="Nye kunder" />
      <p className="-mt-3 mb-6 text-sm text-muted">
        {features.openSignup
          ? "Åpen registrering er slått på, så alle kan opprette konto selv."
          : "Ingen kan opprette konto selv. Lag en personlig lenke til dem du sier ja til."}{" "}
        <a href="/admin/tilbud" className="font-medium text-fjord-700 hover:underline">Tilbud og egne priser</a>
      </p>
      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <Panel>
          <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Forespørsler om å bli kunde</h2>
          <ul className="divide-y divide-sand-200">
            {leads.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <div className="font-medium">
                    {l.name}
                    {l.company ? ` · ${l.company}` : ""}
                    {l.units ? ` · ${l.units} enheter` : ""}
                  </div>
                  <div className="text-muted">
                    <a href={`mailto:${l.email}`} className="hover:underline">{l.email}</a>
                    {l.phone ? ` · ${l.phone}` : ""}
                  </div>
                  {Object.keys(l.meta ?? {}).length > 0 && (
                    <p className="mt-1 text-xs text-muted">{Object.entries(l.meta).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
                  )}
                  {l.message && <p className="mt-1 whitespace-pre-line text-muted">{l.message}</p>}
                  <p className="mt-1 text-xs text-muted">{new Date(l.createdAt).toLocaleString("nb-NO")}</p>
                </div>
                <a href={`/admin/kunder?epost=${encodeURIComponent(l.email)}`} className="shrink-0 text-xs font-medium text-fjord-700 hover:underline">
                  Lag lenke
                </a>
              </li>
            ))}
            {leads.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">Ingen forespørsler ennå.</li>}
          </ul>
        </Panel>
        <Panel>
          <div className="space-y-4 p-5">
            <h2 className="text-[15px] font-semibold">Gi en kunde tilgang</h2>
            {!accessLinksConfigured() && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Lenker kan ikke lages før FJORDLY_ADMIN_TOKEN eller SIGNUP_LINK_SECRET (minst 24 tegn) er satt.
              </p>
            )}
            <form method="get" action="/admin/kunder" className="space-y-3">
              <label className="block text-sm font-medium">
                Kundens e-post
                <input
                  type="email"
                  name="epost"
                  required
                  defaultValue={email}
                  className="mt-1.5 block w-full rounded-lg border border-sand-300 bg-white px-3.5 py-2.5 text-sm font-normal"
                />
              </label>
              <button className="rounded-lg bg-fjord-800 px-4 py-2 text-sm font-medium text-white hover:bg-fjord-700">Lag lenke</button>
            </form>
            {link && (
              <div className="space-y-3 border-t border-sand-200 pt-4 text-sm">
                <p>
                  Lenke for <strong>{email}</strong>. Den virker bare for denne adressen, i {ACCESS_LINK_DAYS} dager.
                </p>
                <textarea readOnly value={link} rows={4} className="block w-full rounded-lg border border-sand-300 bg-sand-50 p-3 font-mono text-xs break-all" />
                <form action={sendAccessLink}>
                  <input type="hidden" name="epost" value={email} />
                  <button className="rounded-lg border border-sand-300 bg-white px-4 py-2 text-sm font-medium hover:bg-sand-50">Send lenken på e-post</button>
                </form>
                {sp.sendt === "ja" && <p className="text-emerald-700">Lenken er sendt til {email}.</p>}
                {sp.sendt === "nei" && <p className="text-amber-800">E-post er ikke satt opp ennå. Kopier lenken og send den selv.</p>}
                {sp.sendt === "feil" && <p className="text-red-700">Kunne ikke lage lenken.</p>}
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
