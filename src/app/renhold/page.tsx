import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight, KeyRound } from "lucide-react";
import { myTasks, staffDemoAllowed, staffLink, staffSession } from "@/lib/staff/service";
import * as source from "@/lib/ops/source";
import { Logo } from "@/components/brand/Logo";

export const dynamic = "force-dynamic";

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const t = source.today();
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - t.getTime()) / 86400000);
  if (diff === 0) return "I dag";
  if (diff === 1) return "I morgen";
  if (diff < 0) return "Forsinket";
  return d.toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "short" });
};

export default async function StaffHome({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const session = staffSession(t);
  if (!session) {
    if (!staffDemoAllowed()) return <NoAccess />;
    // Demo: velg person. I produksjon får hver person sin egen lenke fra Hyttedrift i dashboardet.
    const team = await source.listTeam(source.DEMO_ORG_ID);
    const names = [...new Set([...team.map((m) => m.name), ...(await source.listProperties(source.DEMO_ORG_ID)).map((p) => p.cleaner)])];
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <Logo />
        <h1 className="mt-6 font-display text-2xl font-semibold text-fjord-900">Hvem er du?</h1>
        <p className="mt-1 text-sm text-muted">Demo: velg en person. Ekte brukere får en personlig lenke.</p>
        <ul className="mt-6 space-y-2">
          {names.map((n) => (
            <li key={n}>
              <a href={new URL(staffLink(source.DEMO_ORG_ID, n)).pathname + new URL(staffLink(source.DEMO_ORG_ID, n)).search} className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-sand-200">
                {n}
                <ChevronRight className="h-4 w-4 text-muted" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const tasks = await myTasks(session);
  const groups = new Map<string, typeof tasks>();
  for (const task of tasks) {
    const key = task.overdue ? "Forsinket" : dayLabel(task.due);
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  const open = tasks.filter((x) => x.status !== "done").length;

  return (
    <div className="mx-auto max-w-md">
      <header className="sticky top-0 z-10 bg-fjord-900 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <p className="text-xs opacity-70">Fjordly Renhold</p>
        <h1 className="text-xl font-semibold">Hei, {session.name.split(" ")[0]}</h1>
        <p className="text-sm opacity-80">{open === 0 ? "Ingen åpne oppdrag. God tur!" : `${open} oppdrag de neste dagene`}</p>
      </header>
      <main className="space-y-6 px-4 py-5">
        {[...groups.entries()].map(([label, list]) => (
          <section key={label}>
            <h2 className={`mb-2 text-xs font-semibold uppercase tracking-wide ${label === "Forsinket" ? "text-rose-700" : "text-muted"}`}>{label}</h2>
            <ul className="space-y-2">
              {list.map((x) => (
                <li key={x.id}>
                  <Link href={`/renhold/${x.id}?t=${encodeURIComponent(t!)}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-sand-200 active:bg-sand-100">
                    {x.property?.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={x.property.image} alt="" className="h-14 w-14 rounded-xl bg-fjord-100 object-cover" />
                    ) : (
                      <div className="h-14 w-14 rounded-xl bg-fjord-100" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{x.title}</p>
                      <p className="truncate text-xs text-muted">
                        {x.property?.name} · {x.type}
                      </p>
                      {x.status !== "done" && (
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-sand-200">
                          <div className="h-full bg-fjord-500" style={{ width: `${Math.round(x.progress * 100)}%` }} />
                        </div>
                      )}
                    </div>
                    {x.status === "done" ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : x.priority === "høy" ? (
                      <AlertTriangle className="h-5 w-5 text-sol-500" aria-label="Haster" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-muted" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="flex items-center justify-center gap-1.5 pt-4 text-center text-xs text-muted">
          <KeyRound className="h-3.5 w-3.5" /> Legg siden til på hjemskjermen for rask tilgang.
        </p>
      </main>
    </div>
  );
}

function NoAccess() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Logo />
      <h1 className="mt-6 text-xl font-semibold text-fjord-900">Lenken mangler eller er utløpt</h1>
      <p className="mt-2 text-sm text-muted">Be utleier sende deg en ny lenke til renholder-appen.</p>
    </div>
  );
}
