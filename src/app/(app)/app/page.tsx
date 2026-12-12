"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { addDays, differenceInCalendarDays } from "date-fns";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BedDouble,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Inbox,
  LogIn,
  LogOut,
  MessageSquare,
  RefreshCw,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
  Snowflake,
  Wallet,
  Percent,
  TrendingUp,
  CalendarCheck,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import clsx from "clsx";
import { Badge, Button, Card, CardHeader, Photo, Stat, Avatar, Tabs } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { ago, d, kr } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import { useAiDrawer } from "@/components/app/AiDrawer";
import { channelColor, channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { NewPropertyModal } from "@/components/app/NewPropertyModal";
import type { Booking } from "@/lib/app/types";

function greeting() {
  const h = new Date().getHours();
  return h < 10 ? "God morgen" : h < 17 ? "God dag" : "God kveld";
}

/* ---------- Lagring av oppsett (per nettleser) ---------- */

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw));
    } catch {}
  }, [key]);
  const set = (v: T) => {
    setValue(v);
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  };
  return [value, set] as const;
}

const SECTIONS = {
  ops: "Dagens drift",
  kpis: "Nøkkeltall",
  work: "Innboks og oppgaver",
  opportunities: "Muligheter",
  revenue: "Inntekter og kanaler",
  occupancy: "Belegg neste 14 dager",
  reviews: "Siste anmeldelser",
} as const;
type SectionId = keyof typeof SECTIONS;
const DEFAULT_LAYOUT: { order: SectionId[]; hidden: SectionId[] } = {
  order: ["ops", "kpis", "work", "opportunities", "revenue", "occupancy", "reviews"],
  hidden: [],
};

type Period = "today" | "tomorrow" | "week";

export default function Overview() {
  const { user, properties } = useData();
  const [layout, setLayout] = useStored("app.dash.layout.v1", DEFAULT_LAYOUT);
  const [customizing, setCustomizing] = useState(false);

  if (!properties.length) return <Onboarding name={user.name} />;

  // Nye seksjoner dukker opp selv om brukeren har lagret et eldre oppsett.
  const order = [...layout.order.filter((id) => id in SECTIONS), ...DEFAULT_LAYOUT.order.filter((id) => !layout.order.includes(id))];
  const visible = order.filter((id) => !layout.hidden.includes(id));

  return (
    <div className="space-y-6">
      <Hero onCustomize={() => setCustomizing(true)} />
      <Attention />

      {visible.map((id) => (
        <section key={id} aria-label={SECTIONS[id]}>
          {id === "ops" && <DailyOps />}
          {id === "kpis" && <Kpis />}
          {id === "work" && <Work />}
          {id === "opportunities" && <Opportunities />}
          {id === "revenue" && <Revenue />}
          {id === "occupancy" && <Occupancy />}
          {id === "reviews" && <Reviews />}
        </section>
      ))}

      {customizing && <Customize layout={{ order, hidden: layout.hidden }} onChange={setLayout} onClose={() => setCustomizing(false)} />}
    </div>
  );
}

/* ---------- Trenger oppmerksomhet (låst øverst, som Hospitable) ---------- */

interface AttentionItem {
  id: string;
  urgent: boolean;
  icon: React.ReactNode;
  title: string;
  detail: string;
  href: string;
  cta: string;
}

function useAttention(): AttentionItem[] {
  const { activeBookings, conversations, tasks, reviews, today, getProperty, guestFor, departuresOn, arrivalsOn } = useData();
  return useMemo(() => {
    const items: AttentionItem[] = [];
    const res = activeBookings.filter((b) => (b.kind ?? "reservation") === "reservation");

    const unpaid = res.filter((b) => {
      const days = differenceInCalendarDays(b.checkIn, today);
      return days >= 0 && days <= 14 && b.status !== "forespørsel" && b.paid < b.total;
    });
    if (unpaid.length) {
      const sum = unpaid.reduce((s, b) => s + (b.total - b.paid), 0);
      const first = unpaid.sort((a, b) => +a.checkIn - +b.checkIn)[0];
      items.push({
        id: "unpaid",
        urgent: differenceInCalendarDays(first.checkIn, today) <= 2,
        icon: <CreditCard className="h-4 w-4" />,
        title: `${unpaid.length} ${unpaid.length === 1 ? "booking mangler" : "bookinger mangler"} betaling`,
        detail: `${kr(sum)} utestående · første ankomst ${d(first.checkIn, "EEEE d. MMM")} (${guestFor(first).name})`,
        href: "/app/betalinger",
        cta: "Se betalinger",
      });
    }

    const requests = res.filter((b) => b.status === "forespørsel");
    if (requests.length)
      items.push({
        id: "requests",
        urgent: true,
        icon: <Inbox className="h-4 w-4" />,
        title: `${requests.length} ${requests.length === 1 ? "bookingforespørsel venter" : "bookingforespørsler venter"} på svar`,
        detail: requests
          .slice(0, 2)
          .map((b) => `${guestFor(b).name}, ${getProperty(b.propertyId).nickname}`)
          .join(" · "),
        href: "/app/bookinger",
        cta: "Svar",
      });

    const urgentMsgs = conversations.filter((c) => c.unread && c.priority === "høy");
    if (urgentMsgs.length)
      items.push({
        id: "urgent-msgs",
        urgent: true,
        icon: <MessageSquare className="h-4 w-4" />,
        title: `${urgentMsgs.length} ${urgentMsgs.length === 1 ? "gjest trenger" : "gjester trenger"} svar raskt`,
        detail: urgentMsgs.map((c) => c.topic).filter(Boolean).slice(0, 2).join(" · ") || "Merket som haster",
        href: `/app/innboks?c=${urgentMsgs[0].id}`,
        cta: "Åpne innboks",
      });

    // Bytter samme dag (i dag og i morgen) uten vask planlagt.
    const turnoverNoClean: string[] = [];
    for (const day of [today, addDays(today, 1)]) {
      for (const dep of departuresOn(day)) {
        const sameDay = arrivalsOn(day).some((a) => a.propertyId === dep.propertyId);
        const clean = tasks.some((t) => t.type === "Vask" && t.propertyId === dep.propertyId && differenceInCalendarDays(t.due, day) === 0);
        if (sameDay && !clean) turnoverNoClean.push(`${getProperty(dep.propertyId).nickname} ${differenceInCalendarDays(day, today) === 0 ? "i dag" : "i morgen"}`);
      }
    }
    if (turnoverNoClean.length)
      items.push({
        id: "turnover",
        urgent: true,
        icon: <Repeat className="h-4 w-4" />,
        title: `Bytte uten vask planlagt`,
        detail: turnoverNoClean.join(" · "),
        href: "/app/oppgaver",
        cta: "Planlegg vask",
      });

    const late = tasks.filter((t) => t.status !== "done" && differenceInCalendarDays(t.due, today) < 0);
    if (late.length)
      items.push({
        id: "late-tasks",
        urgent: false,
        icon: <Clock className="h-4 w-4" />,
        title: `${late.length} ${late.length === 1 ? "oppgave er" : "oppgaver er"} forsinket`,
        detail: late.slice(0, 2).map((t) => `${t.title} (${t.assignee})`).join(" · "),
        href: "/app/oppgaver",
        cta: "Se oppgaver",
      });

    const unanswered = reviews.filter((r) => !r.response && differenceInCalendarDays(today, r.at) <= 14);
    if (unanswered.length)
      items.push({
        id: "reviews",
        urgent: false,
        icon: <Star className="h-4 w-4" />,
        title: `${unanswered.length} ${unanswered.length === 1 ? "ny anmeldelse" : "nye anmeldelser"} uten svar`,
        detail: "Svar innen 14 dager, ellers låses de hos Airbnb",
        href: "/app/anmeldelser",
        cta: "Svar",
      });

    return items.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }, [activeBookings, conversations, tasks, reviews, today, getProperty, guestFor, departuresOn, arrivalsOn]);
}

function Attention() {
  const items = useAttention();
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            Trenger oppmerksomhet
            {items.length > 0 && <span className="rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold tabular-nums text-white">{items.length}</span>}
          </span>
        }
        subtitle="Forsvinner av seg selv når de er løst"
      />
      {items.length === 0 ? (
        <div className="flex items-center gap-3 border-t border-sand-200 px-5 py-6 text-sm text-muted">
          <Check className="h-4 w-4 text-emerald-700" /> Alt er i orden. Ingenting venter på deg nå.
        </div>
      ) : (
        <ul className="divide-y divide-sand-200 border-t border-sand-200">
          {items.map((it) => (
            <li key={it.id}>
              <Link href={it.href} className="group flex items-center gap-4 px-5 py-3 hover:bg-sand-50">
                <span
                  className={clsx(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                    it.urgent ? "bg-rose-50 text-rose-600" : "bg-sand-100 text-fjord-500",
                  )}
                >
                  {it.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{it.title}</p>
                  <p className="truncate text-xs text-muted">{it.detail}</p>
                </div>
                <span className="hidden shrink-0 items-center gap-1 text-xs font-medium text-fjord-700 group-hover:text-fjord-900 sm:flex">
                  {it.cta} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Hero({ onCustomize }: { onCustomize: () => void }) {
  const { user, arrivalsOn, departuresOn, staysOn, conversations, tasks, today, kpis, gaps } = useData();
  const brief = useAi("brief");
  const arrivals = arrivalsOn(today);
  const departures = departuresOn(today);
  const inHouse = staysOn(today).filter((b) => !arrivals.includes(b));
  const input = useMemo(() => {
    const k = kpis();
    return {
      arrivals: arrivals.length,
      departures: departures.length,
      unread: conversations.filter((c) => c.unread).length,
      tasks: tasks.filter((t) => differenceInCalendarDays(t.due, today) === 0 && t.status !== "done").length,
      occupancy: Math.round(k.occ30),
      gaps: gaps(21).length,
    };
  }, [arrivals.length, departures.length, conversations, tasks, today, kpis, gaps]);

  useEffect(() => {
    void brief.run(input);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-fjord-900 text-white">
      <Photo src={img("1506974210756-8e1b8985d348", 1800)} alt="" className="absolute inset-0 h-full w-full opacity-35" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,26,27,0.95)_0%,rgba(6,26,27,0.75)_45%,rgba(6,26,27,0.2)_100%)]" />
      <button
        onClick={onCustomize}
        className="absolute right-4 top-4 z-10 flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white/85 ring-1 ring-white/15 backdrop-blur hover:bg-white/15 cursor-pointer"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" /> Tilpass
      </button>
      <div className="relative grid gap-6 p-6 lg:grid-cols-[1.4fr_1fr] lg:p-8">
        <div>
          <p className="text-sm text-fjord-200">{d(today, "EEEE d. MMMM")}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting()}
            {user.name ? `, ${user.name.split(" ")[0]}` : ""}
          </h1>
          <div className="mt-5 max-w-xl rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#cfc4ff]">
              <Sparkles className="h-3.5 w-3.5" /> Dagens brief fra Fjordly AI
              <button onClick={() => brief.run(input)} className="ml-auto rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Oppdater">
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
                <Button size="sm" className="bg-white text-fjord-900 ring-0 hover:bg-sand-100">Svar på {input.unread} meldinger</Button>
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
  );
}

/* ---------- Dagens drift (som Guesty «Daily overview» og Airbnbs «I dag») ---------- */

type OpsKey = "in" | "out" | "turn" | "stay";

function DailyOps() {
  const { activeBookings, today, tasks, conversations, getProperty, guestFor } = useData();
  const [period, setPeriod] = useState<Period>("today");
  const [tab, setTab] = useState<OpsKey>("in");

  const from = period === "tomorrow" ? addDays(today, 1) : today;
  const days = period === "week" ? 7 : 1;
  const inRange = (date: Date) => {
    const n = differenceInCalendarDays(date, from);
    return n >= 0 && n < days;
  };

  const res = activeBookings.filter((b) => (b.kind ?? "reservation") === "reservation" && b.status !== "forespørsel");
  const arrivals = res.filter((b) => inRange(b.checkIn)).sort((a, b) => +a.checkIn - +b.checkIn);
  const departures = res.filter((b) => inRange(b.checkOut)).sort((a, b) => +a.checkOut - +b.checkOut);
  const isTurnover = (dep: Booking) => arrivals.some((a) => a.propertyId === dep.propertyId && differenceInCalendarDays(a.checkIn, dep.checkOut) === 0);
  const turnovers = departures.filter(isTurnover);
  const staying = res.filter((b) => b.checkIn < from && differenceInCalendarDays(b.checkOut, from) > 0);

  const hasClean = (b: Booking) =>
    tasks.some((t) => t.type === "Vask" && t.propertyId === b.propertyId && differenceInCalendarDays(t.due, b.checkOut) === 0);
  const unpaid = (b: Booking) => b.paid < b.total;
  const unreadFor = (b: Booking) => conversations.some((c) => c.bookingId === b.id && c.unread);

  const tiles: { key: OpsKey; label: string; icon: React.ReactNode; list: Booking[]; notes: string[] }[] = [
    {
      key: "in",
      label: "Innsjekk",
      icon: <LogIn className="h-4 w-4" />,
      list: arrivals,
      notes: [
        count(arrivals.filter(unpaid).length, "mangler betaling"),
        count(arrivals.filter((b) => guestFor(b).stays > 1).length, "stamgjest", "stamgjester"),
      ],
    },
    {
      key: "out",
      label: "Utsjekk",
      icon: <LogOut className="h-4 w-4" />,
      list: departures,
      notes: [count(departures.filter((b) => !hasClean(b)).length, "uten vask planlagt")],
    },
    {
      key: "turn",
      label: "Bytter",
      icon: <Repeat className="h-4 w-4" />,
      list: turnovers,
      notes: [turnovers.length ? "Ut og inn samme dag" : "", count(turnovers.filter((b) => !hasClean(b)).length, "mangler vask")],
    },
    {
      key: "stay",
      label: "Bor inne",
      icon: <BedDouble className="h-4 w-4" />,
      list: staying,
      notes: [count(staying.filter(unreadFor).length, "med ulest melding", "med uleste meldinger")],
    },
  ];
  const current = tiles.find((t) => t.key === tab)!;

  return (
    <Card>
      <CardHeader
        title={SECTIONS.ops}
        subtitle="Hvem kommer, hvem drar og hva som må gjøres"
        action={
          <Tabs
            value={period}
            onChange={setPeriod}
            tabs={[
              { id: "today", label: "I dag" },
              { id: "tomorrow", label: "I morgen" },
              { id: "week", label: "7 dager" },
            ]}
          />
        }
      />
      <div className="grid grid-cols-2 border-y border-sand-200 lg:grid-cols-4">
        {tiles.map((t, i) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            aria-pressed={tab === t.key}
            className={clsx(
              "relative px-5 py-4 text-left transition cursor-pointer",
              i > 0 && "border-l border-sand-200",
              i === 2 && "max-lg:border-l-0 max-lg:border-t",
              i === 3 && "max-lg:border-t",
              tab === t.key ? "bg-sand-50" : "hover:bg-sand-50/60",
            )}
          >
            {tab === t.key && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-fjord-500" />}
            <div className="flex items-center gap-2 text-xs font-medium text-muted">
              <span className="text-fjord-400">{t.icon}</span>
              {t.label}
            </div>
            <div className="mt-1.5 text-3xl leading-none font-semibold tabular-nums text-ink">{t.list.length}</div>
            <div className="mt-2 min-h-[16px] space-y-0.5">
              {t.notes.filter(Boolean).map((n) => (
                <p key={n} className={clsx("text-[11px]", /mangler|uten/.test(n) ? "text-sol-600" : "text-muted")}>
                  {n}
                </p>
              ))}
            </div>
          </button>
        ))}
      </div>
      {current.list.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">Ingen {current.label.toLowerCase()} {period === "today" ? "i dag" : period === "tomorrow" ? "i morgen" : "de neste 7 dagene"}.</p>
      ) : (
        <ul className="divide-y divide-sand-200">
          {current.list.map((b) => {
            const p = getProperty(b.propertyId);
            const g = guestFor(b);
            const day = tab === "in" ? b.checkIn : tab === "stay" ? b.checkOut : b.checkOut;
            const time = tab === "in" ? p.checkInTime : p.checkOutTime;
            const flags: { label: string; warn?: boolean }[] = [];
            if (unpaid(b)) flags.push({ label: `Mangler ${kr(b.total - b.paid)}`, warn: true });
            if (tab !== "in" && !hasClean(b)) flags.push({ label: "Ingen vask", warn: true });
            if (tab === "in" && g.stays > 1) flags.push({ label: "Stamgjest" });
            if (unreadFor(b)) flags.push({ label: "Ulest melding" });
            return (
              <li key={b.id}>
                <Link href={`/app/bookinger/${b.id}`} className="flex items-center gap-4 px-5 py-2.5 hover:bg-sand-50">
                  <Photo src={img(p.images[0], 200)} alt="" className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {g.flag} {g.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {p.nickname} · {b.nights} {b.nights === 1 ? "natt" : "netter"} · {b.adults + b.children} gjester
                    </p>
                  </div>
                  <div className="hidden flex-wrap justify-end gap-1 md:flex">
                    {flags.map((f) => (
                      <Badge key={f.label} tone={f.warn ? "amber" : "neutral"}>
                        {f.label}
                      </Badge>
                    ))}
                  </div>
                  <ChannelIcon channel={b.channel} size={20} />
                  <span className="w-20 shrink-0 text-right text-xs font-medium text-muted">
                    {tab === "stay" ? `ut ${d(day, "d. MMM")}` : period === "week" ? `${d(day, "EEE d.")} ${time}` : time}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function count(n: number, one: string, many = one) {
  return n ? `${n} ${n === 1 ? one : many}` : "";
}

/* ---------- Nøkkeltall ---------- */

function Kpis() {
  const { kpis } = useData();
  const k = useMemo(() => kpis(), [kpis]);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Inntekt denne måneden" value={kr(k.revenue)} delta={k.revenueDelta} hint="mot i fjor" icon={<Wallet className="h-4 w-4" />} />
      <Stat label="Belegg neste 30 dager" value={`${Math.round(k.occ30)} %`} delta={4.2} hint="mot i fjor" icon={<Percent className="h-4 w-4" />} />
      <Stat label="Snittpris per natt (ADR)" value={kr(k.adr)} delta={6.1} hint="mot i fjor" icon={<TrendingUp className="h-4 w-4" />} />
      <Stat label="RevPAR" value={kr(k.revpar)} delta={9.3} hint={`${k.upcoming} kommende bookinger`} icon={<CalendarCheck className="h-4 w-4" />} />
    </div>
  );
}

/* ---------- Innboks og oppgaver ---------- */

function Work() {
  const { conversations, getGuest, tasks, today, getProperty, activeBookings, guestFor } = useData();
  const unread = conversations.filter((c) => c.unread);
  const requests = activeBookings.filter((b) => b.status === "forespørsel");
  const todaysTasks = tasks.filter((t) => differenceInCalendarDays(t.due, today) <= 0 && t.status !== "done");
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader
          title="Venter på svar"
          subtitle={`${unread.length} uleste · AI har utkast klare`}
          action={<HeaderLink href="/app/innboks">Innboks</HeaderLink>}
        />
        {requests.length > 0 && (
          <div className="mx-5 mb-2 flex items-center gap-3 rounded-xl bg-sol-50 px-3 py-2 text-xs text-sol-600 ring-1 ring-sol-200">
            <AlertCircle className="h-3.5 w-3.5" />
            <span className="flex-1">
              {requests.length} {requests.length === 1 ? "forespørsel" : "forespørsler"} fra {requests.map((b) => guestFor(b).name.split(" ")[0]).join(", ")}
            </span>
            <Link href="/app/bookinger" className="font-medium underline underline-offset-2">
              Svar
            </Link>
          </div>
        )}
        <ul className="divide-y divide-sand-200 border-t border-sand-200">
          {unread.slice(0, 5).map((c) => {
            const g = getGuest(c.guestId);
            const last = c.messages[c.messages.length - 1];
            return (
              <li key={c.id}>
                <Link href={`/app/innboks?c=${c.id}`} className="flex gap-3 px-5 py-2.5 hover:bg-sand-50">
                  <div className="relative">
                    <Avatar name={g.name} color={g.avatar} size={34} />
                    <ChannelIcon channel={c.channel} size={15} className="absolute -bottom-1 -right-1" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{g.name}</p>
                      {c.priority === "høy" && <Badge tone="amber">Haster</Badge>}
                      <span className="ml-auto shrink-0 text-[11px] text-muted" suppressHydrationWarning>
                        {last ? ago(last.at) : ""}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted">{last ? (last.translated ?? last.text) : ""}</p>
                  </div>
                </Link>
              </li>
            );
          })}
          {unread.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">Innboksen er tom.</li>}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Oppgaver i dag" subtitle={`${todaysTasks.length} åpne`} action={<HeaderLink href="/app/oppgaver">Alle oppgaver</HeaderLink>} />
        <ul className="divide-y divide-sand-200 border-t border-sand-200">
          {todaysTasks.slice(0, 6).map((t) => {
            const late = differenceInCalendarDays(t.due, today) < 0;
            return (
              <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                <span className={clsx("h-2 w-2 shrink-0 rounded-full", t.priority === "høy" ? "bg-rose-500" : "bg-fjord-300")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{t.title}</p>
                  <p className="truncate text-xs text-muted">
                    {getProperty(t.propertyId).nickname} · {t.assignee}
                  </p>
                </div>
                {late ? <Badge tone="amber">Forsinket</Badge> : <Badge tone={t.status === "doing" ? "fjord" : "neutral"}>{t.status === "doing" ? "Pågår" : t.type}</Badge>}
              </li>
            );
          })}
          {todaysTasks.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">Alt er gjort for i dag.</li>}
        </ul>
      </Card>
    </div>
  );
}

function HeaderLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-fjord-600 hover:underline">
      {children} <ChevronRight className="h-3.5 w-3.5" />
    </Link>
  );
}

/* ---------- Muligheter (som Hospitables «Opportunity Center») ---------- */

function Opportunities() {
  const { gaps, getProperty, channelMix, today } = useData();
  const [dismissed, setDismissed] = useStored<Record<string, number>>("app.dash.dismissed.v1", {});
  const holes = gaps(21);
  const mix = channelMix();
  const total = mix.reduce((s, m) => s + m.revenue, 0) || 1;
  const directShare = Math.round(((mix.find((m) => m.channel === "direct")?.revenue ?? 0) / total) * 100);

  const all = [
    holes.length > 0 && {
      id: "gaps",
      title: `Fyll ${holes.length} ledige hull`,
      text: `${holes
        .slice(0, 2)
        .map((h) => `${getProperty(h.propertyId).nickname} ${d(h.start)} (${h.nights} ${h.nights === 1 ? "natt" : "netter"})`)
        .join(", ")}. AI foreslår 15 % lavere pris på korte hull.`,
      href: "/app/prising",
      cta: "Se prisforslag",
    },
    directShare < 30 && {
      id: "direct",
      title: `Bare ${directShare} % kommer direkte`,
      text: "Gi tidligere gjester 10 % rabatt på egen bookingside. Du sparer rundt 15 % i provisjon per booking.",
      href: "/app/direktebooking",
      cta: "Sett opp rabatt",
    },
    {
      id: "upsell",
      title: "Selg tidlig innsjekk og sen utsjekk",
      text: "Gjester spør ofte om dette. Legg det i gjesteguiden med fast pris, så betaler de med Vipps.",
      href: "/app/guidebok",
      cta: "Legg til tillegg",
    },
    {
      id: "auto-clean",
      title: "Lag vaskeoppgave automatisk ved utsjekk",
      text: "Renholderen får beskjed med en gang en booking er bekreftet, og du slipper å huske det.",
      href: "/app/automatisering",
      cta: "Slå på",
    },
  ].filter(Boolean) as { id: string; title: string; text: string; href: string; cta: string }[];

  // Utsatte forslag kommer tilbake etter 7 dager.
  const now = +today;
  const shown = all.filter((o) => !dismissed[o.id] || dismissed[o.id] < now);
  if (!shown.length) return null;

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{SECTIONS.opportunities}</h2>
        <p className="text-xs text-muted">Ikke noe som haster, men det kan gi mer inntekt</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {shown.map((o) => (
          <Card key={o.id} className="flex flex-col p-4">
            <div className="flex items-start gap-2">
              <p className="flex-1 text-sm font-semibold text-ink">{o.title}</p>
              <button
                onClick={() => setDismissed({ ...dismissed, [o.id]: +addDays(today, 7) })}
                className="-mr-1 -mt-1 rounded p-1 text-fjord-300 hover:bg-sand-100 hover:text-fjord-700 cursor-pointer"
                aria-label="Skjul i en uke"
                title="Skjul i en uke"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted">{o.text}</p>
            <Link href={o.href} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-fjord-600 hover:underline">
              {o.cta} <ArrowRight className="h-3 w-3" />
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ---------- Inntekter og kanaler ---------- */

function Revenue() {
  const { monthlyRevenue, channelMix } = useData();
  const chart = monthlyRevenue.map((m) => ({ name: d(m.month, "MMM"), revenue: m.revenue, lastYear: m.lastYear }));
  const mix = channelMix();
  return (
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
  );
}

/* ---------- Belegg neste 14 dager ---------- */

function Occupancy() {
  const { properties, today, staysOn, gaps, guestFor, occupancy } = useData();
  const holes = gaps(21);
  return (
        <Card>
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
  );
}

/* ---------- Anmeldelser ---------- */

function Reviews() {
  const { reviews, getGuest, getProperty } = useData();
  const ai = useAiDrawer();
  return (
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
  );
}

/* ---------- Tilpass oversikten ---------- */

function Customize({
  layout,
  onChange,
  onClose,
}: {
  layout: { order: SectionId[]; hidden: SectionId[] };
  onChange: (l: { order: SectionId[]; hidden: SectionId[] }) => void;
  onClose: () => void;
}) {
  const move = (i: number, dir: -1 | 1) => {
    const order = [...layout.order];
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    onChange({ ...layout, order });
  };
  const toggle = (id: SectionId) =>
    onChange({ ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((x) => x !== id) : [...layout.hidden, id] });

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-fjord-950/20" onClick={onClose} />
      <aside className="fixed inset-y-0 right-0 z-[70] flex w-full max-w-sm flex-col border-l border-sand-200 bg-white" role="dialog" aria-label="Tilpass oversikten">
        <div className="flex items-center justify-between border-b border-sand-200 px-5 py-4">
          <div>
            <p className="font-semibold">Tilpass oversikten</p>
            <p className="text-xs text-muted">Lagres automatisk i denne nettleseren</p>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-muted hover:bg-sand-100 cursor-pointer" aria-label="Lukk">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-2 flex items-center gap-3 rounded-xl bg-sand-50 px-3 py-2.5 text-sm text-muted ring-1 ring-sand-200">
            <span className="flex-1">Velkomst og Trenger oppmerksomhet</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em]">Låst øverst</span>
          </div>
          <ul className="space-y-1.5">
            {layout.order.map((id, i) => {
              const hidden = layout.hidden.includes(id);
              return (
                <li key={id} className={clsx("flex items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-sand-200", hidden && "bg-sand-50")}>
                  <span className={clsx("flex-1 text-sm", hidden ? "text-muted line-through decoration-fjord-900/20" : "text-ink")}>{SECTIONS[id]}</span>
                  <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-1 text-fjord-500 hover:bg-sand-100 disabled:opacity-30 cursor-pointer" aria-label={`Flytt ${SECTIONS[id]} opp`}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => move(i, 1)} disabled={i === layout.order.length - 1} className="rounded p-1 text-fjord-500 hover:bg-sand-100 disabled:opacity-30 cursor-pointer" aria-label={`Flytt ${SECTIONS[id]} ned`}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => toggle(id)} className="rounded p-1 text-fjord-500 hover:bg-sand-100 cursor-pointer" aria-label={hidden ? `Vis ${SECTIONS[id]}` : `Skjul ${SECTIONS[id]}`}>
                    {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex justify-between border-t border-sand-200 px-5 py-3">
          <Button variant="ghost" size="sm" onClick={() => onChange(DEFAULT_LAYOUT)}>
            Tilbakestill
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Ferdig
          </Button>
        </div>
      </aside>
    </>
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
