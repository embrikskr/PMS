"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { addDays, differenceInCalendarDays } from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  CalendarCheck,
  ChevronRight,
  LogIn,
  LogOut,
  Percent,
  RefreshCw,
  Snowflake,
  Sparkles,
  TrendingUp,
  Wallet,
  Wand2,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Card, CardHeader, Photo, Stat, Avatar } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { ago, d, kr } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import { useAiDrawer } from "@/components/app/AiDrawer";
import clsx from "clsx";
import { channelColor, channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { NewPropertyModal } from "@/components/app/NewPropertyModal";

function greeting() {
  const h = new Date().getHours();
  return h < 10 ? "God morgen" : h < 17 ? "God dag" : "God kveld";
}

export default function Overview() {
  const { user, guestFor, arrivalsOn, conversations, departuresOn, getGuest, getProperty, monthlyRevenue, properties, reviews, staysOn, tasks, today, channelMix, gaps, kpis, occupancy } = useData();
  const k = useMemo(() => kpis(), [kpis]);
  const arrivals = arrivalsOn(today);
  const departures = departuresOn(today);
  const inHouse = staysOn(today).filter((b) => !arrivals.includes(b));
  const unread = conversations.filter((c) => c.unread);
  const todaysTasks = tasks.filter((t) => differenceInCalendarDays(t.due, today) === 0 && t.status !== "done");
  const mix = channelMix();
  const holes = gaps(21);
  const brief = useAi("brief");
  const ai = useAiDrawer();

  useEffect(() => {
    void brief.run({
      arrivals: arrivals.length,
      departures: departures.length,
      unread: unread.length,
      tasks: todaysTasks.length,
      occupancy: Math.round(k.occ30),
      gaps: holes.length,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!properties.length) return <Onboarding name={user.name} />;

  const chart = monthlyRevenue.map((m) => ({ name: d(m.month, "MMM"), revenue: m.revenue, lastYear: m.lastYear }));

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-fjord-900 text-white">
        <Photo src={img("1506974210756-8e1b8985d348", 1800)} alt="" className="absolute inset-0 h-full w-full opacity-35" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,26,27,0.95)_0%,rgba(6,26,27,0.75)_45%,rgba(6,26,27,0.2)_100%)]" />
        <div className="relative grid gap-6 p-6 lg:grid-cols-[1.4fr_1fr] lg:p-8">
          <div>
            <p className="text-sm text-fjord-200">{d(today, "EEEE d. MMMM")}</p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{greeting()}{user.name ? `, ${user.name.split(" ")[0]}` : ""}</h1>
            <div className="mt-5 max-w-xl rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#cfc4ff]">
                <Sparkles className="h-3.5 w-3.5" /> Dagens brief fra Fjordly AI
                <button
                  onClick={() =>
                    brief.run({ arrivals: arrivals.length, departures: departures.length, unread: unread.length, tasks: todaysTasks.length, occupancy: Math.round(k.occ30), gaps: holes.length })
                  }
                  className="ml-auto rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white"
                  aria-label="Oppdater"
                >
                  <RefreshCw className={clsx("h-3.5 w-3.5", brief.loading && "animate-spin")} />
                </button>
              </div>
              {brief.loading && !brief.result ? (
                <div className="space-y-2">
                  <div className="h-3 w-11/12 animate-pulse rounded bg-white/20" />
                  <div className="h-3 w-9/12 animate-pulse rounded bg-white/20" />
                  <div className="h-3 w-10/12 animate-pulse rounded bg-white/20" />
                </div>
              ) : (
                <p className="text-[15px] leading-relaxed text-white/90">{brief.result?.text}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/app/innboks">
                  <Button size="sm" className="bg-white text-fjord-900 ring-0 hover:bg-sand-100">Svar på {unread.length} meldinger</Button>
                </Link>
                <Link href="/app/prising">
                  <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white">Se prisforslag</Button>
                </Link>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 self-end">
            {[
              { label: "Innsjekk", value: arrivals.length, icon: <LogIn className="h-4 w-4" /> },
              { label: "Utsjekk", value: departures.length, icon: <LogOut className="h-4 w-4" /> },
              { label: "Gjester inne", value: inHouse.length, icon: <BedDouble className="h-4 w-4" /> },
            ].map((x) => (
              <div key={x.label} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
                <div className="text-fjord-200">{x.icon}</div>
                <div className="mt-2 text-3xl font-semibold tabular-nums">{x.value}</div>
                <div className="text-xs text-fjord-100/80">{x.label} i dag</div>
              </div>
            ))}
            <div className="col-span-3 flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm ring-1 ring-white/15 backdrop-blur">
              <Snowflake className="h-4 w-4 text-sky-200" />
              <span className="text-white/85">Trysil: −9° og 25 cm nysnø i natt · Tromsø: nordlysindeks 5/9</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI-er */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Inntekt denne måneden" value={kr(k.revenue)} delta={k.revenueDelta} hint="mot i fjor" icon={<Wallet className="h-4 w-4" />} />
        <Stat label="Belegg neste 30 dager" value={`${Math.round(k.occ30)} %`} delta={4.2} hint="mot i fjor" icon={<Percent className="h-4 w-4" />} />
        <Stat label="Snittpris per natt (ADR)" value={kr(k.adr)} delta={6.1} hint="mot i fjor" icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="RevPAR" value={kr(k.revpar)} delta={9.3} hint={`${k.upcoming} kommende bookinger`} icon={<CalendarCheck className="h-4 w-4" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* I dag */}
        <Card className="xl:col-span-2">
          <CardHeader title="I dag" subtitle="Ankomster, avreiser og hvem som bor hvor" action={<Link href="/app/kalender" className="text-xs font-medium text-fjord-600 hover:underline">Åpne kalender</Link>} />
          <div className="grid gap-px overflow-hidden rounded-b-2xl border-t border-sand-200 bg-sand-200 md:grid-cols-2">
            {[
              { title: "Innsjekk", list: arrivals, tone: "green" as const, icon: <ArrowDownRight className="h-3.5 w-3.5" /> },
              { title: "Utsjekk", list: departures, tone: "amber" as const, icon: <ArrowUpRight className="h-3.5 w-3.5" /> },
            ].map((col) => (
              <div key={col.title} className="bg-white p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Badge tone={col.tone}>{col.icon}{col.title}</Badge>
                  <span className="text-xs text-muted">{col.list.length} stk</span>
                </div>
                {col.list.length === 0 && <p className="py-6 text-center text-sm text-muted">Ingen i dag</p>}
                <ul className="space-y-2">
                  {col.list.map((b) => {
                    const p = getProperty(b.propertyId);
                    const g = guestFor(b);
                    return (
                      <li key={b.id}>
                        <Link href={`/app/bookinger/${b.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-sand-50">
                          <Photo src={img(p.images[0], 200)} alt={p.name} className="h-11 w-11 rounded-lg" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{g.flag} {g.name}</p>
                            <p className="truncate text-xs text-muted">
                              {p.nickname} · {b.nights} netter · {b.adults + b.children} gjester
                            </p>
                          </div>
                          <ChannelIcon channel={b.channel} size={22} />
                          <span className="text-xs font-medium text-muted">{col.title === "Innsjekk" ? p.checkInTime : p.checkOutTime}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </Card>

        {/* Innboks */}
        <Card>
          <CardHeader
            title="Venter på svar"
            subtitle={`${unread.length} ulest · AI har utkast klare`}
            action={<Link href="/app/innboks" className="text-xs font-medium text-fjord-600 hover:underline">Innboks</Link>}
          />
          <ul className="px-3 pb-3">
            {unread.map((c) => {
              const g = getGuest(c.guestId);
              const last = c.messages[c.messages.length - 1];
              return (
                <li key={c.id}>
                  <Link href={`/app/innboks?c=${c.id}`} className="flex gap-3 rounded-xl p-2 hover:bg-sand-50">
                    <div className="relative">
                      <Avatar name={g.name} color={g.avatar} size={36} />
                      <ChannelIcon channel={c.channel} size={16} className="absolute -bottom-1 -right-1" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{g.name}</p>
                        {c.priority === "høy" && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                        <span className="ml-auto shrink-0 text-[11px] text-muted" suppressHydrationWarning>{last ? ago(last.at) : ""}</span>
                      </div>
                      <p className="truncate text-xs text-muted">{last ? (last.translated ?? last.text) : ""}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Inntekter siste 12 måneder"
            subtitle="Overnatting, ekskl. rengjøring og avgifter"
            action={
              <div className="flex items-center gap-3 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-fjord-500" />I år</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sand-300" />I fjor</span>
              </div>
            }
          />
          <div className="h-64 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ left: 8, right: 16, top: 8 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#23716c" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#23716c" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "#5b6b69" }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v) => kr(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 }} />
                <Area type="monotone" dataKey="lastYear" name="I fjor" stroke="#ddd3c1" strokeWidth={2} fill="transparent" />
                <Area type="monotone" dataKey="revenue" name="I år" stroke="#23716c" strokeWidth={2.5} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Kanalmiks" subtitle="Andel av bookinginntekt, ±60 dager" />
          <div className="flex items-center gap-4 px-5 pb-5">
            <div className="relative h-36 w-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={mix} dataKey="revenue" nameKey="channel" innerRadius={44} outerRadius={66} paddingAngle={2} stroke="none">
                    {mix.map((m) => (
                      <Cell key={m.channel} fill={channelColor[m.channel]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-semibold">{mix.reduce((s, m) => s + m.count, 0)}</span>
                <span className="text-[10px] text-muted">bookinger</span>
              </div>
            </div>
            <ul className="flex-1 space-y-2">
              {mix.map((m) => {
                const total = mix.reduce((s, x) => s + x.revenue, 0);
                return (
                  <li key={m.channel} className="flex items-center gap-2 text-sm">
                    <ChannelIcon channel={m.channel} size={20} />
                    <span className="flex-1 truncate">{channelName(m.channel)}</span>
                    <span className="tabular-nums text-muted">{Math.round((m.revenue / total) * 100)} %</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="mx-5 mb-5 rounded-xl bg-fjord-50 p-3 text-xs text-fjord-800">
            <b>Tips:</b> Direktebookinger sparer deg i snitt 15 % i provisjon. Slå på «Velkommen tilbake»-rabatt for stamgjester.
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Belegg-strip */}
        <Card className="xl:col-span-2">
          <CardHeader title="Belegg neste 14 dager" subtitle="Grønt = booket · Gult = AI har prisforslag for hullet" />
          <div className="overflow-x-auto px-5 pb-5">
            <table className="w-full min-w-[640px] text-xs">
              <thead>
                <tr>
                  <th className="w-40" />
                  {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((day) => (
                    <th key={+day} className={clsx("pb-2 font-medium text-muted", [0, 6].includes(day.getDay()) && "text-fjord-700")}>
                      <div>{d(day, "EEEEE")}</div>
                      <div className="tabular-nums">{day.getDate()}</div>
                    </th>
                  ))}
                  <th className="pb-2 text-right font-medium text-muted">%</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr key={p.id}>
                    <td className="py-1 pr-3">
                      <Link href={`/app/eiendommer/${p.id}`} className="flex items-center gap-2 hover:underline">
                        <Photo src={img(p.images[0], 120)} alt="" className="h-6 w-6 rounded-md" />
                        <span className="truncate font-medium">{p.nickname}</span>
                      </Link>
                    </td>
                    {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((day) => {
                      const b = staysOn(day).find((x) => x.propertyId === p.id);
                      const gap = !b && holes.some((h) => h.propertyId === p.id && day >= h.start && day < addDays(h.start, h.nights));
                      return (
                        <td key={+day} className="p-0.5">
                          <div
                            title={b ? `${guestFor(b).name} · ${channelName(b.channel)}` : gap ? "Ledig hull – se prisforslag" : "Ledig"}
                            className={clsx("h-6 rounded-md", b ? "bg-fjord-400" : gap ? "bg-sol-300" : "bg-sand-100")}
                            style={b ? { background: channelColor[b.channel], opacity: 0.85 } : undefined}
                          />
                        </td>
                      );
                    })}
                    <td className="pl-2 text-right tabular-nums font-medium">{Math.round(occupancy(today, 14, p.id))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Oppgaver i dag" subtitle={`${todaysTasks.length} åpne`} action={<Link href="/app/oppgaver" className="text-xs font-medium text-fjord-600 hover:underline">Alle</Link>} />
            <ul className="space-y-1 px-3 pb-3">
              {todaysTasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-sand-50">
                  <span className={clsx("h-2 w-2 rounded-full", t.priority === "høy" ? "bg-rose-500" : "bg-fjord-300")} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-muted">{getProperty(t.propertyId).nickname} · {t.assignee}</p>
                  </div>
                  <Badge tone={t.status === "doing" ? "blue" : "neutral"}>{t.status === "doing" ? "Pågår" : t.type}</Badge>
                </li>
              ))}
              {todaysTasks.length === 0 && <p className="p-4 text-center text-sm text-muted">Alt er gjort 🎉</p>}
            </ul>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader title="Ledige hull" subtitle="Korte perioder som er vanskelige å fylle" icon={<Wand2 className="h-4 w-4 text-nordlys" />} />
            <ul className="space-y-1 px-3 pb-3">
              {holes.slice(0, 4).map((h, i) => (
                <li key={i} className="flex items-center gap-3 rounded-xl p-2 text-sm">
                  <span className="w-24 truncate font-medium">{getProperty(h.propertyId).nickname}</span>
                  <span className="flex-1 text-muted">{d(h.start)} · {h.nights} {h.nights === 1 ? "natt" : "netter"}</span>
                  <Link href="/app/prising"><Badge tone="violet">−15 % foreslått</Badge></Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Siste anmeldelser"
          subtitle="Snitt 4,9 · 1 222 anmeldelser totalt"
          action={<Link href="/app/anmeldelser" className="flex items-center text-xs font-medium text-fjord-600 hover:underline">Alle <ChevronRight className="h-3 w-3" /></Link>}
        />
        <div className="grid gap-3 px-5 pb-5 md:grid-cols-3">
          {reviews.slice(0, 3).map((r) => {
            const g = getGuest(r.guestId);
            return (
              <div key={r.id} className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                <div className="flex items-center gap-2">
                  <Avatar name={g.name} color={g.avatar} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{g.name}</p>
                    <p className="text-[11px] text-muted">{getProperty(r.propertyId).nickname}</p>
                  </div>
                  <ChannelIcon channel={r.channel} size={20} />
                </div>
                <p className="mt-2 text-sol-500">{"★".repeat(r.rating)}<span className="text-sand-300">{"★".repeat(5 - r.rating)}</span></p>
                <p className="mt-1 line-clamp-3 text-sm text-ink/80">{r.text}</p>
                {!r.response && (
                  <button onClick={() => ai.open(`Skriv et svar på anmeldelsen fra ${g.name}`)} className="mt-2 flex items-center gap-1 text-xs font-medium text-nordlys hover:underline">
                    <Sparkles className="h-3 w-3" /> Svar med AI
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function Onboarding({ name }: { name: string }) {
  const [adding, setAdding] = useState(false);
  const steps = [
    { title: "Legg til eiendommen din", text: "Navn, sted, pris og vask. Tar ett minutt.", action: () => setAdding(true), cta: "Legg til eiendom" },
    { title: "Koble Airbnb og Booking.com", text: "Importer kalenderen så dobbeltbookinger stoppes.", href: "/app/kanaler", cta: "Koble kanaler" },
    { title: "Skru på direktebooking", text: "Egen bookingside med Vipps og kort, uten provisjon.", href: "/app/direktebooking", cta: "Sett opp" },
    { title: "Lag automatiske meldinger", text: "Velkomst, dørkode og takk for besøket sendes av seg selv.", href: "/app/automatisering", cta: "Se maler" },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-fjord-900">Velkommen{name ? `, ${name.split(" ")[0]}` : ""} 👋</h1>
        <p className="mt-1 text-muted">Fire steg, så er du i gang med Fjordly.</p>
      </div>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Card className="flex items-center gap-4 p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fjord-50 font-semibold text-fjord-700">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.title}</p>
                <p className="text-sm text-muted">{s.text}</p>
              </div>
              {s.href ? (
                <Link href={s.href}><Button size="sm">{s.cta}</Button></Link>
              ) : (
                <Button size="sm" variant="primary" onClick={s.action}>{s.cta}</Button>
              )}
            </Card>
          </li>
        ))}
      </ol>
      {adding && <NewPropertyModal onClose={() => setAdding(false)} />}
    </div>
  );
}
