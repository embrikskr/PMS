import clsx from "clsx";
import Link from "next/link";
import { PageTitle, Panel } from "@/components/payments/ui";
import { buildActivity } from "@/lib/admin/activity";
import { listCustomers, type CustomerRow } from "@/lib/admin/customers";
import { listLeads, type Lead } from "@/lib/leads/store";
import { requireAdminPage } from "../guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Aktivitet" };

const DOT = { lead: "bg-sol-400", customer: "bg-emerald-600", login: "bg-sand-300" } as const;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const key = (x: Date) => x.toLocaleDateString("nb-NO", { timeZone: "Europe/Oslo" });
  if (key(d) === key(today)) return "I dag";
  if (key(d) === key(new Date(today.getTime() - 864e5))) return "I går";
  return d.toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Oslo" });
}

/** Hva har skjedd de siste 14 dagene: forespørsler, nye kunder og innlogginger. */
export default async function ActivityPage() {
  await requireAdminPage();
  const [leads, customers] = await Promise.all([
    listLeads({ limit: 500 }).catch((): Lead[] => []),
    listCustomers().catch((): CustomerRow[] => []),
  ]);
  const items = buildActivity(leads, customers);
  const days: { label: string; items: typeof items }[] = [];
  for (const it of items) {
    const label = dayLabel(it.at);
    const last = days.at(-1);
    if (last?.label === label) last.items.push(it);
    else days.push({ label, items: [it] });
  }

  return (
    <div className="max-w-3xl">
      <PageTitle title="Aktivitet" />
      {days.map((d) => (
        <div key={d.label} className="mb-6">
          <h2 className="mb-2 text-xs font-medium tracking-wide text-muted uppercase first-letter:uppercase">{d.label}</h2>
          <Panel>
            <ul className="divide-y divide-sand-200 text-sm">
              {d.items.map((it, i) => (
                <li key={i}>
                  <Link href={it.href} className="flex items-center gap-3 px-5 py-2.5 hover:bg-sand-50">
                    <span className={clsx("size-2 shrink-0 rounded-full", DOT[it.kind])} />
                    <span className="min-w-0 flex-1 truncate">
                      {it.text}
                      {it.sub && <span className="text-muted"> · {it.sub}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {new Date(it.at).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      ))}
      {items.length === 0 && (
        <Panel>
          <p className="px-5 py-10 text-center text-sm text-muted">Ingenting har skjedd de siste 14 dagene.</p>
        </Panel>
      )}
    </div>
  );
}
