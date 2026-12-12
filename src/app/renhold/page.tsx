import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight, KeyRound } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import { st, STAFF_LOCALE, taskTitle, taskTypeLabel, type StaffLang } from "@/lib/staff/i18n";
import { myTasks } from "@/lib/staff/service";
import { currentStaff } from "@/lib/staff/session";
import { demoCleanerToken, getStaffStore } from "@/lib/staff/store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LangPicker } from "./LangPicker";

export const dynamic = "force-dynamic";

function dayLabel(lang: StaffLang, day: string) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = day.split("-").map(Number);
  const diff = Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86400000);
  if (diff === 0) return st(lang, "today");
  if (diff === 1) return st(lang, "tomorrow");
  return new Intl.DateTimeFormat(STAFF_LOCALE[lang], { timeZone: "UTC", weekday: "long", day: "numeric", month: "short" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export default async function StaffHome() {
  const { session, lang } = await currentStaff();
  if (!session) return isSupabaseConfigured ? <NoAccess lang={lang} /> : <DemoPicker lang={lang} />;

  const tasks = await myTasks(session);
  const groups = new Map<string, typeof tasks>();
  for (const task of tasks) {
    const key = task.overdue ? st(lang, "overdue") : dayLabel(lang, task.due);
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  const open = tasks.filter((x) => x.status !== "done").length;

  return (
    <div className="mx-auto max-w-md">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-fjord-900 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <div className="min-w-0">
          <p className="text-xs opacity-70">{st(lang, "appName")}</p>
          <h1 className="truncate text-xl font-semibold">{st(lang, "hello", { name: session.name.split(" ")[0] })}</h1>
          <p className="text-sm opacity-80">{open === 0 ? st(lang, "noOpenTasks") : st(lang, "openTasks", { n: open })}</p>
        </div>
        <LangPicker lang={lang} dark />
      </header>
      <main className="space-y-6 px-4 py-5">
        {[...groups.entries()].map(([label, list]) => (
          <section key={label}>
            <h2 className={`mb-2 text-xs font-semibold uppercase tracking-wide ${list[0]?.overdue ? "text-rose-700" : "text-muted"}`}>{label}</h2>
            <ul className="space-y-2">
              {list.map((x) => (
                <li key={x.id}>
                  <Link href={`/renhold/${x.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-sand-200 active:bg-sand-100">
                    {x.property?.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={x.property.image} alt="" className="h-14 w-14 rounded-xl bg-fjord-100 object-cover" />
                    ) : (
                      <div className="h-14 w-14 rounded-xl bg-fjord-100" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{taskTitle(lang, x.title, x.type)}</p>
                      <p className="truncate text-xs text-muted">
                        {x.property?.name} · {taskTypeLabel(lang, x.type)}
                        {x.type === "Vask" && x.property ? ` · ${st(lang, "from", { time: x.property.checkOutTime })}` : ""}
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
                      <AlertTriangle className="h-5 w-5 text-sol-500" aria-label={st(lang, "urgent")} />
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
          <KeyRound className="h-3.5 w-3.5" /> {st(lang, "addToHome")}
        </p>
      </main>
    </div>
  );
}

function NoAccess({ lang }: { lang: StaffLang }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Logo />
      <h1 className="mt-6 text-xl font-semibold text-fjord-900">{st(lang, "noAccessTitle")}</h1>
      <p className="mt-2 text-sm text-muted">{st(lang, "noAccessBody")}</p>
      <div className="mt-6 flex justify-center">
        <LangPicker lang={lang} />
      </div>
    </div>
  );
}

/** Bare i demomodus (uten database): velg en av demo-vaskerne. Ekte vaskere får en personlig lenke. */
async function DemoPicker({ lang }: { lang: StaffLang }) {
  const cleaners = (await getStaffStore().listCleaners(DEMO_ORG_ID)).filter((c) => c.active && c.id.startsWith("demo-cleaner-"));
  if (cleaners.length === 0) return <NoAccess lang={lang} />;
  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <Logo />
      <h1 className="mt-6 font-display text-2xl font-semibold text-fjord-900">Hvem er du?</h1>
      <p className="mt-1 text-sm text-muted">Demo: velg en vasker. Ekte vaskere får en personlig lenke fra utleier.</p>
      <ul className="mt-6 space-y-2">
        {cleaners.map((c) => (
          <li key={c.id}>
            <a href={`/renhold/k/${demoCleanerToken(c.id)}`} className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-sand-200">
              {c.name}
              <ChevronRight className="h-4 w-4 text-muted" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
