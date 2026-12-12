import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, FileText, Home, TrendingUp, Wallet } from "lucide-react";
import { channelLabel, financeText } from "@/i18n/messages/app/finance";
import { ownersText } from "@/i18n/messages/app/owners";
import { getCookieLocale, getLocale } from "@/i18n/server";
import { localeForOrg, monthLabel, nok as formatNok, shortDateLabel } from "@/lib/accounting/format";
import { addDays, daysBetween, monthKey } from "@/lib/accounting/period";
import { getPortalOwner, loadPortalData } from "@/lib/accounting/source";
import { isRevenueBooking } from "@/lib/accounting/statement";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  return { title: ownersText[await getLocale()].portal.overview };
}

export default async function OwnerPortalPage({ searchParams }: { searchParams: Promise<{ eier?: string }> }) {
  const sp = await searchParams;
  if (isSupabaseConfigured && !(await getUser())) redirect("/logg-inn?neste=/eier");
  const ctx = await getPortalOwner(sp.eier ?? null);
  if (!ctx) return <NoAccess />;
  const { owner } = ctx;
  const data = await loadPortalData(owner);
  // Eierportalen ligger utenfor dashboardet: språk og valuta sendes eksplisitt.
  // Valgt språk (cookie) hvis det finnes, ellers organisasjonens språk.
  const locale = (await getCookieLocale()) ?? localeForOrg(data.locale, data.country);
  const all = ownersText[locale];
  const t = all.portal;
  const fin = financeText[locale];
  const shortDate = (iso: string) => shortDateLabel(iso, locale);
  const nok = (minor: number) => formatNok(minor, data.currency, locale);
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
          {t.demoViewAs}
          {ctx.switchable.map((o) => (
            <Link key={o.id} href={`/eier?eier=${o.id}`} className={o.id === owner.id ? "font-semibold underline" : "hover:underline"}>
              {o.name}
            </Link>
          ))}
        </div>
      )}

      <div>
        <p className="text-sm text-muted">{t.manages(data.orgName, data.properties.length)}</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-fjord-900">{t.hello(owner.name)}</h1>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Wallet className="h-4 w-4" />} label={t.paid(year)} value={nok(paidThisYear)} hint={t.statementsCount(data.statements.filter((s) => s.period.from.startsWith(year)).length)} />
        <Kpi icon={<TrendingUp className="h-4 w-4" />} label={t.thisMonth} value={data.estimate ? nok(data.estimate.totals.payout) : "–"} hint={data.estimate ? t.preliminary(data.estimate.totals.bookings) : t.nextStatement} />
        <Kpi icon={<CalendarDays className="h-4 w-4" />} label={t.occupancy} value={`${avgOcc} %`} hint={t.stays(upcoming.filter((b) => b.checkIn < horizon).length)} />
        <Kpi icon={<Home className="h-4 w-4" />} label={t.upcomingBookings} value={String(upcoming.length)} hint={t.allChannels} />
      </section>

      <section className="rounded-2xl border border-sand-200 bg-white">
        <h2 className="px-5 pt-4 pb-2 font-semibold">{t.calendar}</h2>
        <div className="space-y-3 px-5 pb-5">
          {occupancy.map(({ p, days, pct }) => (
            <div key={p.id}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium">{p.name}</span>
                <span className="text-muted">{t.booked(pct)}</span>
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
          <h2 className="px-5 pt-4 pb-2 font-semibold">{t.upcomingStays}</h2>
          <ul className="divide-y divide-sand-100">
            {upcoming.slice(0, 12).map((b) => {
              const p = data.properties.find((x) => x.id === b.propertyId);
              const inHouse = b.checkIn <= today;
              return (
                <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium">
                      {shortDate(b.checkIn)} – {shortDate(b.checkOut)} <span className="font-normal text-muted">· {t.nights(b.nights)}</span>
                    </p>
                    <p className="text-xs text-muted">
                      {p?.name} · {b.guestName} · {channelLabel(fin, b.channel)}
                    </p>
                  </div>
                  <span className="text-xs text-muted">{inHouse ? t.inHouse : t.inDays(daysBetween(today, b.checkIn))}</span>
                </li>
              );
            })}
            {upcoming.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">{t.noUpcoming}</li>}
          </ul>
        </section>

        <section className="h-fit rounded-2xl border border-sand-200 bg-white">
          <h2 className="px-5 pt-4 pb-2 font-semibold">{t.statements}</h2>
          <ul className="divide-y divide-sand-100">
            {data.statements.map((s) => (
              <li key={s.id}>
                <Link href={`/eier/oppgjor/${monthKey(s.period)}${q}`} className="flex items-center justify-between px-5 py-3 text-sm hover:bg-sand-50">
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted" />
                    <span>
                      {monthLabel(s.period.from, locale)}
                      <span className="block text-xs text-muted">{all.labels.status[s.status]}</span>
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{nok(s.totals.payout)}</span>
                </Link>
              </li>
            ))}
            {data.statements.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">{t.noStatements}</li>}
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

async function NoAccess() {
  const t = ownersText[await getLocale()].portal;
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-sand-200 bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-semibold text-fjord-900">{t.noAccessTitle}</h1>
      <p className="mt-2 text-sm text-muted">{t.noAccessText}</p>
    </div>
  );
}
