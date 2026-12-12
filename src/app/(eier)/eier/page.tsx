import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, FileText, Home, TrendingUp, Wallet } from "lucide-react";
import { nok as formatNok } from "@/lib/accounting/format";
import { CHANNEL_LABEL, STATUS_LABEL } from "@/lib/accounting/labels";
import { addDays, daysBetween, monthKey, shortDate } from "@/lib/accounting/period";
import { getPortalOwner, loadPortalData } from "@/lib/accounting/source";
import { isRevenueBooking } from "@/lib/accounting/statement";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Oversikt" };

export default async function OwnerPortalPage({ searchParams }: { searchParams: Promise<{ eier?: string }> }) {
  const sp = await searchParams;
  if (isSupabaseConfigured && !(await getUser())) redirect("/logg-inn?neste=/eier");
  const ctx = await getPortalOwner(sp.eier ?? null);
  if (!ctx) return <NoAccess />;
  const { owner } = ctx;
  const data = await loadPortalData(owner);
  // Eierportalen ligger utenfor dashboardet: valutaen sendes eksplisitt.
  const nok = (minor: number) => formatNok(minor, data.currency);
  const q = ctx.mode === "demo" ? `?eier=${owner.id}` : "";

  const today = data.today;
  const horizon = addDays(today, 30);
  const active = data.bookings.filter(isRevenueBooking);
  const upcoming = active.filter((b) => b.checkOut > today).sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));
  const year = today.slice(0, 4);
  const paidThisYear = data.statements.filter((s) => s.period.from.startsWith(year)).reduce((s, x) => s + Math.max(0, x.totals.payout), 0);

  const occupancy = data.properties.map((p) => {
    const days = Array.from({ length: 30 }, (_, i) => {
      const d = addDays(today, i);
      const b = active.find((x) => x.propertyId === p.id && x.checkIn <= d && x.checkOut > d);
      return { d, booked: Boolean(b), start: b?.checkIn === d };
    });
    return { p, days, pct: Math.round((days.filter((x) => x.booked).length / 30) * 100) };
  });
  const avgOcc = occupancy.length ? Math.round(occupancy.reduce((s, o) => s + o.pct, 0) / occupancy.length) : 0;

  return (
    <div className="space-y-8">
      {ctx.mode === "demo" && ctx.switchable.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-sol-50 px-4 py-3 text-sm text-sol-600 ring-1 ring-sol-200">
          Demo: vis portalen som
          {ctx.switchable.map((o) => (
            <Link key={o.id} href={`/eier?eier=${o.id}`} className={o.id === owner.id ? "font-semibold underline" : "hover:underline"}>
              {o.name}
            </Link>
          ))}
        </div>
      )}

      <div>
        <p className="text-sm text-muted">{data.orgName} forvalter {data.properties.length === 1 ? "eiendommen" : `${data.properties.length} eiendommer`} for deg</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-fjord-900">Hei, {owner.name}</h1>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Wallet className="h-4 w-4" />} label={`Utbetalt ${year}`} value={nok(paidThisYear)} hint={`${data.statements.filter((s) => s.period.from.startsWith(year)).length} oppgjør`} />
        <Kpi icon={<TrendingUp className="h-4 w-4" />} label="Denne måneden så langt" value={data.estimate ? nok(data.estimate.totals.payout) : "–"} hint={data.estimate ? `${data.estimate.totals.bookings} bookinger, foreløpig` : "Kommer i neste oppgjør"} />
        <Kpi icon={<CalendarDays className="h-4 w-4" />} label="Belegg neste 30 dager" value={`${avgOcc} %`} hint={`${upcoming.filter((b) => b.checkIn < horizon).length} opphold`} />
        <Kpi icon={<Home className="h-4 w-4" />} label="Kommende bookinger" value={String(upcoming.length)} hint="alle kanaler" />
      </section>

      <section className="rounded-2xl border border-sand-200 bg-white">
        <h2 className="px-5 pt-4 pb-2 font-semibold">Kalender neste 30 dager</h2>
        <div className="space-y-3 px-5 pb-5">
          {occupancy.map(({ p, days, pct }) => (
            <div key={p.id}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium">{p.name}</span>
                <span className="text-muted">{pct} % booket</span>
              </div>
              <div className="flex gap-0.5">
                {days.map((d) => (
                  <span key={d.d} title={shortDate(d.d)} className={`h-6 flex-1 ${d.booked ? "bg-fjord-500" : "bg-sand-200"} ${d.start ? "rounded-l-md" : ""} first:rounded-l-md last:rounded-r-md`} />
                ))}
              </div>
            </div>
          ))}
          <div className="flex justify-between text-[11px] text-muted">
            <span>{shortDate(today)}</span>
            <span>{shortDate(addDays(today, 29))}</span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="rounded-2xl border border-sand-200 bg-white">
          <h2 className="px-5 pt-4 pb-2 font-semibold">Kommende opphold</h2>
          <ul className="divide-y divide-sand-100">
            {upcoming.slice(0, 12).map((b) => {
              const p = data.properties.find((x) => x.id === b.propertyId);
              const inHouse = b.checkIn <= today;
              return (
                <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium">
                      {shortDate(b.checkIn)} – {shortDate(b.checkOut)} <span className="font-normal text-muted">· {b.nights} netter</span>
                    </p>
                    <p className="text-xs text-muted">
                      {p?.name} · {b.guestName} · {CHANNEL_LABEL[b.channel] ?? b.channel}
                    </p>
                  </div>
                  <span className="text-xs text-muted">{inHouse ? "Bor der nå" : `om ${daysBetween(today, b.checkIn)} dager`}</span>
                </li>
              );
            })}
            {upcoming.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">Ingen kommende bookinger.</li>}
          </ul>
        </section>

        <section className="h-fit rounded-2xl border border-sand-200 bg-white">
          <h2 className="px-5 pt-4 pb-2 font-semibold">Oppgjør</h2>
          <ul className="divide-y divide-sand-100">
            {data.statements.map((s) => (
              <li key={s.id}>
                <Link href={`/eier/oppgjor/${monthKey(s.period)}${q}`} className="flex items-center justify-between px-5 py-3 text-sm hover:bg-sand-50">
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted" />
                    <span>
                      {s.period.label}
                      <span className="block text-xs text-muted">{STATUS_LABEL[s.status]}</span>
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{nok(s.totals.payout)}</span>
                </Link>
              </li>
            ))}
            {data.statements.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">Ingen oppgjør ennå. De dukker opp her når forvalter sender dem.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-sand-200 bg-white p-4">
      <div className="flex items-center justify-between text-xs text-muted">
        {label}
        <span className="text-fjord-400">{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function NoAccess() {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-sand-200 bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-semibold text-fjord-900">Ingen eiertilgang</h1>
      <p className="mt-2 text-sm text-muted">Denne brukeren er ikke koblet til en eier. Be forvalteren din om å gi deg tilgang til eierportalen med denne e-postadressen.</p>
    </div>
  );
}
