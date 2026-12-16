import clsx from "clsx";
import Link from "next/link";
import { PageTitle, Panel, Pill } from "@/components/payments/ui";
import { listLeads, LEAD_STATUSES, type Lead } from "@/lib/leads/store";
import { LEAD_KINDS } from "@/lib/leads/validate";
import { reportError } from "@/lib/observability";
import { requireAdminPage } from "../guard";
import { dateTime, KIND_LABEL, LEAD_STATUS } from "../labels";
import { saveLead } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forespørsler" };

type View = "apne" | "alle" | (typeof LEAD_STATUSES)[number];
const VIEWS: { id: View; label: string }[] = [
  { id: "apne", label: "Åpne" },
  { id: "new", label: "Nye" },
  { id: "contacted", label: "Kontaktet" },
  { id: "won", label: "Ble kunde" },
  { id: "lost", label: "Ikke aktuell" },
  { id: "spam", label: "Spam" },
  { id: "alle", label: "Alle" },
];

function inView(l: Lead, view: View): boolean {
  const s = l.status === "handled" ? "contacted" : l.status;
  if (view === "alle") return true;
  if (view === "apne") return s === "new" || s === "contacted";
  return s === view;
}

/** Alle henvendelser fra skjemaene på nettsiden, med status og eget notat. */
export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ vis?: string; type?: string; feil?: string; lagret?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const view = (VIEWS.find((v) => v.id === sp.vis)?.id ?? "apne") as View;
  const kind = (LEAD_KINDS as readonly string[]).includes(sp.type ?? "") ? (sp.type as Lead["kind"]) : undefined;
  let loadError = false;
  const all = await listLeads({ limit: 500 }).catch(async (err): Promise<Lead[]> => {
    loadError = true;
    await reportError(err, { area: "other", where: "admin.foresporsler" });
    return [];
  });
  const leads = all.filter((l) => inView(l, view) && (!kind || l.kind === kind));
  const href = (v: View, k?: string) => {
    const q = new URLSearchParams();
    if (v !== "apne") q.set("vis", v);
    if (k) q.set("type", k);
    const s = q.toString();
    return `/admin/foresporsler${s ? `?${s}` : ""}`;
  };
  const back = href(view, kind);

  return (
    <div>
      <PageTitle title="Forespørsler" />
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <div className="flex flex-wrap gap-1">
          {VIEWS.map((v) => {
            const n = all.filter((l) => inView(l, v.id) && (!kind || l.kind === kind)).length;
            return (
              <Link
                key={v.id}
                href={href(v.id, kind)}
                className={clsx("rounded-md px-2.5 py-1", v.id === view ? "bg-fjord-800 text-white" : "text-muted hover:bg-sand-100 hover:text-fjord-900")}
              >
                {v.label} <span className="opacity-60">{n}</span>
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1">
          <Link href={href(view)} className={clsx("rounded-md px-2.5 py-1", !kind ? "bg-sand-200 text-fjord-900" : "text-muted hover:bg-sand-100")}>
            Alle typer
          </Link>
          {LEAD_KINDS.map((k) => (
            <Link key={k} href={href(view, k)} className={clsx("rounded-md px-2.5 py-1", kind === k ? "bg-sand-200 text-fjord-900" : "text-muted hover:bg-sand-100")}>
              {KIND_LABEL[k]}
            </Link>
          ))}
        </div>
      </div>

      {sp.feil && <p className="mb-4 rounded-md bg-rose-50 p-3 text-sm text-rose-800">{sp.feil}</p>}
      {loadError && <p className="mb-4 rounded-md bg-rose-50 p-3 text-sm text-rose-800">Kunne ikke hente forespørslene fra databasen.</p>}

      <div className="space-y-3">
        {leads.map((l) => {
          const st = LEAD_STATUS[l.status];
          return (
            <Panel key={l.id} className="scroll-mt-20">
              <div id={l.id} className="grid gap-4 p-5 lg:grid-cols-[1fr_320px]">
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold text-fjord-900">{l.name}</span>
                    {l.company && <span className="text-muted">· {l.company}</span>}
                    <Pill tone={st.tone}>{st.label}</Pill>
                    <Pill>{KIND_LABEL[l.kind]}</Pill>
                  </div>
                  <div className="mt-1 text-muted">
                    <a href={`mailto:${l.email}`} className="hover:underline">{l.email}</a>
                    {l.phone && (
                      <>
                        {" · "}
                        <a href={`tel:${l.phone.replace(/\s/g, "")}`} className="hover:underline">{l.phone}</a>
                      </>
                    )}
                    {l.units ? ` · ${l.units} enheter` : ""}
                    {" · "}
                    {dateTime(l.createdAt)}
                  </div>
                  {(l.topic || Object.keys(l.meta ?? {}).length > 0) && (
                    <p className="mt-2 text-xs text-muted">
                      {[l.topic, ...Object.entries(l.meta ?? {}).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  {l.message && <p className="mt-2 whitespace-pre-line text-fjord-900/80">{l.message}</p>}
                  <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium">
                    <a href={`mailto:${l.email}`} className="text-fjord-700 hover:underline">Svar på e-post</a>
                    <Link href={`/admin/tilgang?epost=${encodeURIComponent(l.email)}`} className="text-fjord-700 hover:underline">
                      Gi tilgang
                    </Link>
                  </div>
                </div>
                <form action={saveLead} className="space-y-2">
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="back" value={back} />
                  <select name="status" defaultValue={l.status === "handled" ? "contacted" : l.status} className="block w-full rounded-md border border-sand-300 bg-white px-2.5 py-1.5 text-sm">
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {LEAD_STATUS[s].label}
                      </option>
                    ))}
                  </select>
                  <textarea
                    name="note"
                    defaultValue={l.note ?? ""}
                    rows={3}
                    placeholder="Notat (bare for deg)"
                    className="block w-full rounded-md border border-sand-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                  <div className="flex items-center gap-3">
                    <button className="h-8 rounded-md bg-fjord-800 px-3 text-sm font-medium text-white hover:bg-fjord-700">Lagre</button>
                    {sp.lagret === l.id && <span className="text-xs text-emerald-700">Lagret</span>}
                  </div>
                </form>
              </div>
            </Panel>
          );
        })}
        {leads.length === 0 && (
          <Panel>
            <p className="px-5 py-10 text-center text-sm text-muted">Ingen forespørsler her.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}
