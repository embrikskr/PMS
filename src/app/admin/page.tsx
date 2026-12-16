import Link from "next/link";
import { PageTitle, Panel, Pill } from "@/components/payments/ui";
import { listCustomers, type CustomerRow } from "@/lib/admin/customers";
import { systemChecks, type SystemCheck } from "@/lib/admin/system";
import { formatMoney } from "@/lib/billing/money";
import { listLeads, type Lead } from "@/lib/leads/store";
import { reportError } from "@/lib/observability";
import { requireAdminPage } from "./guard";
import { ago, dateTime, KIND_LABEL, LEAD_STATUS } from "./labels";
import { SubPill } from "./SubPill";

export const dynamic = "force-dynamic";
export const metadata = { title: "Oversikt" };

function Stat({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href?: string }) {
  const body = (
    <Panel className="h-full p-4 transition-colors hover:border-sand-300">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-fjord-900">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </Panel>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** Startsiden i admin: tall, nyeste forespørsler og kunder. */
export default async function AdminHome() {
  await requireAdminPage();
  const [leads, customers, checks] = await Promise.all([
    listLeads({ limit: 500 }).catch(async (err): Promise<Lead[]> => {
      await reportError(err, { area: "other", where: "admin.oversikt.leads" });
      return [];
    }),
    listCustomers().catch(async (err): Promise<CustomerRow[]> => {
      await reportError(err, { area: "other", where: "admin.oversikt.kunder" });
      return [];
    }),
    systemChecks().catch((): SystemCheck[] => []),
  ]);
  const missing = checks.filter((c) => !c.ok && c.level === "required");
  const fresh = leads.filter((l) => l.status === "new");
  const weekAgo = Date.now() - 7 * 864e5;
  const thisWeek = leads.filter((l) => new Date(l.createdAt).getTime() >= weekAgo).length;
  const paying = customers.filter((c) => c.monthly > 0);
  const mrr = paying.reduce((s, c) => s + c.monthly, 0);
  const units = customers.reduce((s, c) => s + c.units, 0);
  const problems = customers.filter((c) => c.subscription && ["past_due", "unpaid", "incomplete"].includes(c.subscription.status));
  const demo = customers.some((c) => c.demo);
  // Forespørsler per dag siste 30 dager (norsk tid).
  const dayKey = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
  const perDay = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 864e5);
    return { key: dayKey(d), label: d.toLocaleDateString("nb-NO", { day: "numeric", month: "short", timeZone: "Europe/Oslo" }), n: 0 };
  });
  for (const l of leads) {
    const row = perDay.find((x) => x.key === dayKey(new Date(l.createdAt)));
    if (row) row.n++;
  }
  const maxDay = Math.max(1, ...perDay.map((d) => d.n));
  const total30 = perDay.reduce((s, d) => s + d.n, 0);

  return (
    <div>
      <PageTitle title="Oversikt" />
      {demo && <p className="mb-4 rounded-md bg-sand-100 p-3 text-sm text-muted">Eksempeltall: databasen er ikke koblet til her.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Nye forespørsler" value={fresh.length} sub={`${thisWeek} siste 7 dager`} href="/admin/foresporsler?vis=new" />
        <Stat label="Kunder" value={customers.length} sub={`${paying.length} betaler`} href="/admin/kunder" />
        <Stat label="Enheter" value={units} sub="hos alle kunder" />
        <Stat label="Inntekt per måned" value={formatMoney(mrr, "NOK")} sub="ekskl. mva" />
      </div>

      <Panel className="mt-6 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">Forespørsler siste 30 dager</h2>
          <span className="text-sm text-muted tabular-nums">{total30} totalt</span>
        </div>
        <div className="mt-4 flex h-28 items-end gap-1">
          {perDay.map((d) => (
            <div key={d.key} className="group relative flex h-full flex-1 items-end" title={`${d.label}: ${d.n}`}>
              <div className={d.n ? "w-full bg-fjord-800" : "w-full bg-sand-200"} style={{ height: d.n ? `${(d.n / maxDay) * 100}%` : "2px" }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-muted">
          <span>{perDay[0].label}</span>
          <span>I dag</span>
        </div>
      </Panel>

      {missing.length > 0 && (
        <Panel className="mt-6">
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="text-[15px] font-semibold">Før første kunde: {missing.length} ting mangler</h2>
            <Link href="/admin/system" className="text-xs font-medium text-fjord-700 hover:underline">Systemstatus</Link>
          </div>
          <ul className="divide-y divide-sand-200 text-sm">
            {missing.map((c) => (
              <li key={c.id} className="flex gap-3 px-5 py-2.5">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-rose-600" />
                <div>
                  <span className="font-medium">{c.label}</span>
                  <span className="text-muted"> · {c.hint}</span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {problems.length > 0 && (
        <Panel className="mt-6 border-rose-200">
          <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold text-rose-800">Betaling feilet</h2>
          <ul className="divide-y divide-sand-200 text-sm">
            {problems.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-2.5">
                <Link href={`/admin/kunder/${c.id}`} className="font-medium hover:underline">{c.name}</Link>
                <SubPill c={c} />
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="text-[15px] font-semibold">Siste forespørsler</h2>
            <Link href="/admin/foresporsler" className="text-xs font-medium text-fjord-700 hover:underline">Se alle</Link>
          </div>
          <ul className="divide-y divide-sand-200 text-sm">
            {leads.slice(0, 6).map((l) => (
              <li key={l.id}>
                <Link href={`/admin/foresporsler?vis=alle#${l.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-sand-50">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {l.name}
                      {l.company ? <span className="font-normal text-muted"> · {l.company}</span> : null}
                    </div>
                    <div className="truncate text-xs text-muted">
                      {KIND_LABEL[l.kind]}
                      {l.units ? ` · ${l.units} enheter` : ""} · {dateTime(l.createdAt)}
                    </div>
                  </div>
                  <Pill tone={LEAD_STATUS[l.status].tone}>{LEAD_STATUS[l.status].label}</Pill>
                </Link>
              </li>
            ))}
            {leads.length === 0 && <li className="px-5 py-8 text-center text-muted">Ingen forespørsler ennå.</li>}
          </ul>
        </Panel>

        <Panel>
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="text-[15px] font-semibold">Nyeste kunder</h2>
            <Link href="/admin/kunder" className="text-xs font-medium text-fjord-700 hover:underline">Se alle</Link>
          </div>
          <ul className="divide-y divide-sand-200 text-sm">
            {customers.slice(0, 6).map((c) => (
              <li key={c.id}>
                <Link href={`/admin/kunder/${c.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-sand-50">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="truncate text-xs text-muted">
                      {c.units} enheter · innlogget {ago(c.lastSignInAt).toLowerCase()}
                    </div>
                  </div>
                  <SubPill c={c} />
                </Link>
              </li>
            ))}
            {customers.length === 0 && (
              <li className="px-5 py-8 text-center text-muted">
                Ingen kunder ennå. <Link href="/admin/tilgang" className="text-fjord-700 hover:underline">Gi noen tilgang</Link>
              </li>
            )}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
