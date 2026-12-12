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
import { useAppT } from "@/components/app/AppI18n";

type O = ReturnType<typeof useAppT>["a"]["overview"];
import type { Booking } from "@/lib/app/types";

function greeting(o: O) {
  const h = new Date().getHours();
  return h < 10 ? o.greeting.morning : h < 17 ? o.greeting.day : o.greeting.evening;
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

/** Varsel til «Trenger oppmerksomhet» som kommer fra andre deler (serialiserbart, sendes fra serversiden). */
export interface ExtraAttention {
  id: string;
  kind: "conflict" | "sync" | "other";
  urgent: boolean;
  title: string;
  detail: string;
  href: string;
  cta: string;
}

/** Tekster som mangler i de felles tekstfilene. Bare det vi faktisk vet: ingen anslag i kroner eller prosent. */
const EXTRA = {
  nb: { facts: "Dagens tall", updated: "Sist oppdatert", gaps: (list: string) => `${list}.`, direct: "Bookinger på din egen bookingside går utenom kanalenes provisjon.", reviews: (avg: string, n: number) => `Snitt ${avg} · ${n} ${n === 1 ? "anmeldelse" : "anmeldelser"}`, noRevenue: "Ingen inntekter å vise ennå. Grafen fylles når bookingene kommer inn.", noBookings: "Ingen bookinger i perioden.", occupancyLegend: "Farge = booket (kanal) · Gult = kort hull mellom bookinger" },
  sv: { facts: "Dagens siffror", updated: "Senast uppdaterad", gaps: (list: string) => `${list}.`, direct: "Bokningar på din egen bokningssida går utanför kanalernas provision.", reviews: (avg: string, n: number) => `Snitt ${avg} · ${n} ${n === 1 ? "omdöme" : "omdömen"}`, noRevenue: "Inga intäkter att visa ännu. Grafen fylls när bokningarna kommer in.", noBookings: "Inga bokningar under perioden.", occupancyLegend: "Färg = bokat (kanal) · Gult = kort lucka mellan bokningar" },
  da: { facts: "Dagens tal", updated: "Sidst opdateret", gaps: (list: string) => `${list}.`, direct: "Bookinger på din egen bookingside går uden om kanalernes provision.", reviews: (avg: string, n: number) => `Snit ${avg} · ${n} ${n === 1 ? "anmeldelse" : "anmeldelser"}`, noRevenue: "Ingen indtægter at vise endnu. Grafen fyldes, når bookingerne kommer ind.", noBookings: "Ingen bookinger i perioden.", occupancyLegend: "Farve = booket (kanal) · Gult = kort hul mellem bookinger" },
  fi: { facts: "Päivän luvut", updated: "Päivitetty viimeksi", gaps: (list: string) => `${list}.`, direct: "Oman varaussivun varauksista ei mene kanavien provisiota.", reviews: (avg: string, n: number) => `Keskiarvo ${avg} · ${n} ${n === 1 ? "arvostelu" : "arvostelua"}`, noRevenue: "Ei vielä tuloja näytettäväksi. Kaavio täyttyy, kun varauksia tulee.", noBookings: "Ei varauksia jaksolla.", occupancyLegend: "Väri = varattu (kanava) · Keltainen = lyhyt aukko varausten välissä" },
  en: { facts: "Today's numbers", updated: "Last updated", gaps: (list: string) => `${list}.`, direct: "Bookings on your own booking site avoid channel commission.", reviews: (avg: string, n: number) => `Average ${avg} · ${n} ${n === 1 ? "review" : "reviews"}`, noRevenue: "No revenue to show yet. The chart fills in as bookings arrive.", noBookings: "No bookings in the period.", occupancyLegend: "Colour = booked (channel) · Yellow = short gap between bookings" },
} as const;
function useExtra() {
  const { locale } = useAppT();
  return EXTRA[locale as keyof typeof EXTRA] ?? EXTRA.nb;
}

/**
 * Oversikten. page.tsx (server) sender inn:
 *  - extraAttention: åpne dobbeltbookinger fra kanallaget og åpne avvik fra renholdet.
 *  - onboarding: «Kom i gang»-sjekklisten. Vises øverst (skjuler seg selv når alt er gjort), og i
 *    stedet for de innebygde stegene når organisasjonen ikke har eiendommer.
 */
export function Overview({ extraAttention = [], onboarding }: { extraAttention?: ExtraAttention[]; onboarding?: React.ReactNode }) {
  const o = useAppT().a.overview;
  const { user, properties } = useData();
  const [layout, setLayout] = useStored("app.dash.layout.v1", DEFAULT_LAYOUT);
  const [customizing, setCustomizing] = useState(false);

  if (!properties.length) return onboarding ? <div className="mx-auto max-w-3xl">{onboarding}</div> : <Onboarding name={user.name} />;

  // Nye seksjoner dukker opp selv om brukeren har lagret et eldre oppsett.
  const order = [...layout.order.filter((id) => id in SECTIONS), ...DEFAULT_LAYOUT.order.filter((id) => !layout.order.includes(id))];
  const visible = order.filter((id) => !layout.hidden.includes(id));

  return (
    <div className="space-y-6">
      <Hero onCustomize={() => setCustomizing(true)} />
      {onboarding}
      <Attention extra={extraAttention} />

      {visible.map((id) => (
        <section key={id} aria-label={o.sections[id]}>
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

function useAttention(extra: ExtraAttention[]): AttentionItem[] {
  const o = useAppT().a.overview;
  const { activeBookings, conversations, tasks, reviews, today, getProperty, guestFor, departuresOn, arrivalsOn } = useData();
  return useMemo(() => {
    // Fra andre deler (dobbeltbooking, mislykket synk).
    const items: AttentionItem[] = extra.map((x) => ({
      id: x.id,
      urgent: x.urgent,
      icon: x.kind === "sync" ? <RefreshCw className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />,
      title: x.title,
      detail: x.detail,
      href: x.href,
      cta: x.cta,
    }));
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
        title: o.attention.unpaid(unpaid.length),
        detail: o.attention.unpaidDetail(kr(sum), d(first.checkIn, "EEEE d. MMM"), guestFor(first).name),
        href: "/app/betalinger",
        cta: o.attention.seePayments,
      });
    }

    const requests = res.filter((b) => b.status === "forespørsel");
    if (requests.length)
      items.push({
        id: "requests",
        urgent: true,
        icon: <Inbox className="h-4 w-4" />,
        title: o.attention.requests(requests.length),
        detail: requests
          .slice(0, 2)
          .map((b) => `${guestFor(b).name}, ${getProperty(b.propertyId).nickname}`)
          .join(" · "),
        href: "/app/bookinger",
        cta: o.attention.reply,
      });

    const urgentMsgs = conversations.filter((c) => c.unread && c.priority === "høy");
    if (urgentMsgs.length)
      items.push({
        id: "urgent-msgs",
        urgent: true,
        icon: <MessageSquare className="h-4 w-4" />,
        title: o.attention.urgent(urgentMsgs.length),
        detail: urgentMsgs.map((c) => c.topic).filter(Boolean).slice(0, 2).join(" · ") || o.attention.urgentFallback,
        href: `/app/innboks?c=${urgentMsgs[0].id}`,
        cta: o.attention.openInbox,
      });

    // Bytter samme dag (i dag og i morgen) uten vask planlagt.
    const turnoverNoClean: string[] = [];
    for (const day of [today, addDays(today, 1)]) {
      for (const dep of departuresOn(day)) {
        const sameDay = arrivalsOn(day).some((a) => a.propertyId === dep.propertyId);
        const clean = tasks.some((t) => t.type === "Vask" && t.propertyId === dep.propertyId && differenceInCalendarDays(t.due, day) === 0);
        if (sameDay && !clean) turnoverNoClean.push(`${getProperty(dep.propertyId).nickname} ${differenceInCalendarDays(day, today) === 0 ? o.attention.today : o.attention.tomorrow}`);
      }
    }
    if (turnoverNoClean.length)
      items.push({
        id: "turnover",
        urgent: true,
        icon: <Repeat className="h-4 w-4" />,
        title: o.attention.turnover,
        detail: turnoverNoClean.join(" · "),
        href: "/app/oppgaver",
        cta: o.attention.planCleaning,
      });

    const late = tasks.filter((t) => t.status !== "done" && differenceInCalendarDays(t.due, today) < 0);
    if (late.length)
      items.push({
        id: "late-tasks",
        urgent: false,
        icon: <Clock className="h-4 w-4" />,
        title: o.attention.late(late.length),
        detail: late.slice(0, 2).map((t) => `${t.title} (${t.assignee})`).join(" · "),
        href: "/app/oppgaver",
        cta: o.attention.seeTasks,
      });

    const unanswered = reviews.filter((r) => !r.response && differenceInCalendarDays(today, r.at) <= 14);
    if (unanswered.length)
      items.push({
        id: "reviews",
        urgent: false,
        icon: <Star className="h-4 w-4" />,
        title: o.attention.reviews(unanswered.length),
        detail: o.attention.reviewsDetail,
        href: "/app/anmeldelser",
        cta: o.attention.reply,
      });

    return items.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }, [activeBookings, conversations, tasks, reviews, today, getProperty, guestFor, departuresOn, arrivalsOn, o, extra]);
}

function Attention({ extra }: { extra: ExtraAttention[] }) {
  const o = useAppT().a.overview;
  const items = useAttention(extra);
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            {o.attention.title}
            {items.length > 0 && <span className="rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold tabular-nums text-white">{items.length}</span>}
          </span>
        }
        subtitle={o.attention.subtitle}
      />
      {items.length === 0 ? (
        <div className="flex items-center gap-3 border-t border-sand-200 px-5 py-6 text-sm text-muted">
          <Check className="h-4 w-4 text-emerald-700" /> {o.attention.allGood}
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
  const o = useAppT().a.overview;
  const { user, arrivalsOn, departuresOn, staysOn, conversations, tasks, today, kpis, gaps } = useData();
  const brief = useAi("brief");
  const x = useExtra();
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

  // Uten AI-svar (ingen nøkkel, feil eller demomodus) vises en ren oppsummering av dagens tall,
  // ikke en ferdigskrevet eksempeltekst.
  const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const facts = [
    `I dag: ${pl(input.arrivals, "innsjekk", "innsjekker")} og ${pl(input.departures, "utsjekk", "utsjekker")}.`,
    input.unread ? `${pl(input.unread, "ulest melding", "uleste meldinger")}.` : "Ingen uleste meldinger.",
    input.tasks ? `${pl(input.tasks, "oppgave", "oppgaver")} i dag.` : "",
    `Belegg neste 30 dager: ${input.occupancy} %.`,
    input.gaps ? `${pl(input.gaps, "kort hull", "korte hull")} mellom bookinger de neste tre ukene.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const fromAi = brief.result?.source === "ai";
  const briefText = fromAi ? brief.result!.text : facts;
  // Når briefen ble skrevet (lagres per dag på serveren). Vises bare for ekte AI-svar.
  const generatedAt = fromAi && typeof brief.result?.data?.generatedAt === "string" ? new Date(brief.result.data.generatedAt) : null;
  const updated = generatedAt && !Number.isNaN(generatedAt.getTime()) ? d(generatedAt, differenceInCalendarDays(generatedAt, today) === 0 ? "HH:mm" : "d. MMM HH:mm") : null;
  // Ekte feil (ikke «AI er ikke satt opp») sies rett ut; tallene under er uansett riktige.
  const briefError = brief.result?.source === "unavailable" && brief.result.code !== "ai_not_configured" ? brief.result.error : null;

  return (
    <div className="relative overflow-hidden rounded-3xl bg-fjord-900 text-white">
      <Photo src={img("1506974210756-8e1b8985d348", 1800)} alt="" className="absolute inset-0 h-full w-full opacity-35" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,26,27,0.95)_0%,rgba(6,26,27,0.75)_45%,rgba(6,26,27,0.2)_100%)]" />
      <button
        onClick={onCustomize}
        className="absolute right-4 top-4 z-10 flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white/85 ring-1 ring-white/15 backdrop-blur hover:bg-white/15 cursor-pointer"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" /> {o.customize}
      </button>
      <div className="relative grid gap-6 p-6 lg:grid-cols-[1.4fr_1fr] lg:p-8">
        <div>
          <p className="text-sm text-fjord-200">{d(today, "EEEE d. MMMM")}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting(o)}
            {user.name ? `, ${user.name.split(" ")[0]}` : ""}
          </h1>
          <div className="mt-5 max-w-xl rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-fjord-200">
              {fromAi ? <><Sparkles className="h-3.5 w-3.5" /> {o.brief}</> : x.facts}
              <button onClick={() => brief.run(input)} className="ml-auto rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label={o.refresh}>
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
              <p className="text-[15px] leading-relaxed text-white/90">{briefText}</p>
            )}
            {updated && <p className="mt-2 text-xs text-white/60" suppressHydrationWarning>{x.updated} {updated}</p>}
            {briefError && <p className="mt-2 text-xs text-white/70" role="status">{briefError}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {input.unread > 0 && (
                <Link href="/app/innboks">
                  <Button size="sm" className="bg-white text-fjord-900 ring-0 hover:bg-sand-100">{o.replyTo(input.unread)}</Button>
                </Link>
              )}
              <Link href="/app/prising">
                <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white">{o.seePricing}</Button>
              </Link>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 self-end">
          {[
            { label: o.checkInsToday, value: arrivals.length, icon: <LogIn className="h-4 w-4" /> },
            { label: o.checkOutsToday, value: departures.length, icon: <LogOut className="h-4 w-4" /> },
            { label: o.inHouseToday, value: inHouse.length, icon: <BedDouble className="h-4 w-4" /> },
          ].map((x) => (
            <div key={x.label} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
              <div className="text-fjord-200">{x.icon}</div>
              <div className="mt-2 text-3xl font-semibold tabular-nums">{x.value}</div>
              <div className="text-xs text-fjord-100/80">{x.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Dagens drift (som Guesty «Daily overview» og Airbnbs «I dag») ---------- */

type OpsKey = "in" | "out" | "turn" | "stay";

function DailyOps() {
  const o = useAppT().a.overview;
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

  const tiles: { key: OpsKey; label: string; icon: React.ReactNode; list: Booking[]; notes: { text: string; warn?: boolean }[] }[] = [
    {
      key: "in",
      label: o.ops.in,
      icon: <LogIn className="h-4 w-4" />,
      list: arrivals,
      notes: [
        { text: n(arrivals.filter(unpaid).length, o.ops.unpaid), warn: true },
        { text: n(arrivals.filter((b) => guestFor(b).stays > 1).length, o.ops.regulars) },
      ],
    },
    {
      key: "out",
      label: o.ops.out,
      icon: <LogOut className="h-4 w-4" />,
      list: departures,
      notes: [{ text: n(departures.filter((b) => !hasClean(b)).length, o.ops.noCleaning), warn: true }],
    },
    {
      key: "turn",
      label: o.ops.turn,
      icon: <Repeat className="h-4 w-4" />,
      list: turnovers,
      notes: [{ text: turnovers.length ? o.ops.sameDay : "" }, { text: n(turnovers.filter((b) => !hasClean(b)).length, o.ops.missingCleaning), warn: true }],
    },
    {
      key: "stay",
      label: o.ops.stay,
      icon: <BedDouble className="h-4 w-4" />,
      list: staying,
      notes: [{ text: n(staying.filter(unreadFor).length, o.ops.unread) }],
    },
  ];
  const current = tiles.find((t) => t.key === tab)!;

  return (
    <Card>
      <CardHeader
        title={o.sections.ops}
        subtitle={o.ops.subtitle}
        action={
          <Tabs
            value={period}
            onChange={setPeriod}
            tabs={[
              { id: "today", label: o.ops.today },
              { id: "tomorrow", label: o.ops.tomorrow },
              { id: "week", label: o.ops.week },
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
              {t.notes.filter((x) => x.text).map((x) => (
                <p key={x.text} className={clsx("text-[11px]", x.warn ? "text-sol-600" : "text-muted")}>
                  {x.text}
                </p>
              ))}
            </div>
          </button>
        ))}
      </div>
      {current.list.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">{o.ops.empty(current.label, period === "today" ? o.ops.whenToday : period === "tomorrow" ? o.ops.whenTomorrow : o.ops.whenWeek)}</p>
      ) : (
        <ul className="divide-y divide-sand-200">
          {current.list.map((b) => {
            const p = getProperty(b.propertyId);
            const g = guestFor(b);
            const day = tab === "in" ? b.checkIn : tab === "stay" ? b.checkOut : b.checkOut;
            const time = tab === "in" ? p.checkInTime : p.checkOutTime;
            const flags: { label: string; warn?: boolean }[] = [];
            if (unpaid(b)) flags.push({ label: o.ops.flagMissing(kr(b.total - b.paid)), warn: true });
            if (tab !== "in" && !hasClean(b)) flags.push({ label: o.ops.flagNoCleaning, warn: true });
            if (tab === "in" && g.stays > 1) flags.push({ label: o.ops.flagRegular });
            if (unreadFor(b)) flags.push({ label: o.ops.flagUnread });
            return (
              <li key={b.id}>
                <Link href={`/app/bookinger/${b.id}`} className="flex items-center gap-4 px-5 py-2.5 hover:bg-sand-50">
                  <Photo src={img(p.images[0], 200)} alt="" className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {g.flag} {g.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {p.nickname} · {o.ops.nights(b.nights)} · {o.ops.guests(b.adults + b.children)}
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
                    {tab === "stay" ? o.ops.outOn(d(day, "d. MMM")) : period === "week" ? `${d(day, "EEE d.")} ${time}` : time}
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

function n(count: number, f: (n: number) => string) {
  return count ? f(count) : "";
}

/* ---------- Nøkkeltall ---------- */

function Kpis() {
  const o = useAppT().a.overview;
  const { kpis } = useData();
  const k = useMemo(() => kpis(), [kpis]);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {/* Endring mot i fjor vises bare når vi har fjorårets tall. */}
      <Stat label={o.kpis.revenue} value={kr(k.revenue)} delta={k.revenueDelta ?? undefined} hint={k.revenueDelta === null ? undefined : o.kpis.vsLastYear} icon={<Wallet className="h-4 w-4" />} />
      <Stat label={o.kpis.occupancy} value={`${Math.round(k.occ30)} %`} icon={<Percent className="h-4 w-4" />} />
      <Stat label={o.kpis.adr} value={kr(k.adr)} icon={<TrendingUp className="h-4 w-4" />} />
      <Stat label={o.kpis.revpar} value={kr(k.revpar)} hint={o.kpis.upcoming(k.upcoming)} icon={<CalendarCheck className="h-4 w-4" />} />
    </div>
  );
}

/* ---------- Innboks og oppgaver ---------- */

function Work() {
  const o = useAppT().a.overview;
  const { conversations, getGuest, tasks, today, getProperty, activeBookings, guestFor } = useData();
  const unread = conversations.filter((c) => c.unread);
  const requests = activeBookings.filter((b) => b.status === "forespørsel");
  const todaysTasks = tasks.filter((t) => differenceInCalendarDays(t.due, today) <= 0 && t.status !== "done");
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader
          title={o.work.waiting}
          subtitle={o.work.waitingSub(unread.length)}
          action={<HeaderLink href="/app/innboks">{o.work.inbox}</HeaderLink>}
        />
        {requests.length > 0 && (
          <div className="mx-5 mb-2 flex items-center gap-3 rounded-xl bg-sol-50 px-3 py-2 text-xs text-sol-600 ring-1 ring-sol-200">
            <AlertCircle className="h-3.5 w-3.5" />
            <span className="flex-1">
              {o.work.requests(requests.length, requests.map((b) => guestFor(b).name.split(" ")[0]).join(", "))}
            </span>
            <Link href="/app/bookinger" className="font-medium underline underline-offset-2">
              {o.work.reply}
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
                      {c.priority === "høy" && <Badge tone="amber">{o.work.urgent}</Badge>}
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
          {unread.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">{o.work.emptyInbox}</li>}
        </ul>
      </Card>
      <Card>
        <CardHeader title={o.work.tasksToday} subtitle={o.work.open(todaysTasks.length)} action={<HeaderLink href="/app/oppgaver">{o.work.allTasks}</HeaderLink>} />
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
                {late ? <Badge tone="amber">{o.work.late}</Badge> : <Badge tone={t.status === "doing" ? "fjord" : "neutral"}>{t.status === "doing" ? o.work.doing : t.type}</Badge>}
              </li>
            );
          })}
          {todaysTasks.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">{o.work.allDone}</li>}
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
  const o = useAppT().a.overview;
  const x = useExtra();
  const { gaps, getProperty, channelMix, today, org } = useData();
  const [dismissed, setDismissed] = useStored<Record<string, number>>("app.dash.dismissed.v1", {});
  const holes = gaps(21);
  const mix = channelMix();
  const revenue = mix.reduce((s, m) => s + m.revenue, 0);
  const directShare = Math.round(((mix.find((m) => m.channel === "direct")?.revenue ?? 0) / (revenue || 1)) * 100);

  const all = [
    holes.length > 0 && {
      id: "gaps",
      title: o.opp.gapsTitle(holes.length),
      text: x.gaps(
        holes
          .slice(0, 2)
          .map((h) => `${getProperty(h.propertyId).nickname} ${d(h.start)} (${o.ops.nights(h.nights)})`)
          .join(", "),
      ),
      href: "/app/prising",
      cta: o.opp.gapsCta,
    },
    // Bare når det finnes omsetning å regne andel av.
    revenue > 0 && directShare < 30 && {
      id: "direct",
      title: o.opp.directTitle(directShare),
      text: x.direct,
      href: "/app/direktebooking",
      cta: o.opp.directCta,
    },
    {
      id: "upsell",
      title: o.opp.upsellTitle,
      text: o.opp.upsellText,
      href: "/app/guidebok",
      cta: o.opp.upsellCta,
    },
    org.settings.auto_cleaning_tasks === false && {
      id: "auto-clean",
      title: o.opp.cleanTitle,
      text: o.opp.cleanText,
      href: "/app/automatisering",
      cta: o.opp.cleanCta,
    },
  ].filter(Boolean) as { id: string; title: string; text: string; href: string; cta: string }[];

  // Utsatte forslag kommer tilbake etter 7 dager.
  const now = +today;
  const shown = all.filter((x) => !dismissed[x.id] || dismissed[x.id] < now);
  if (!shown.length) return null;

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{o.sections.opportunities}</h2>
        <p className="text-xs text-muted">{o.opp.hint}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {shown.map((x) => (
          <Card key={x.id} className="flex flex-col p-4">
            <div className="flex items-start gap-2">
              <p className="flex-1 text-sm font-semibold text-ink">{x.title}</p>
              <button
                onClick={() => setDismissed({ ...dismissed, [x.id]: +addDays(today, 7) })}
                className="-mr-1 -mt-1 rounded p-1 text-fjord-300 hover:bg-sand-100 hover:text-fjord-700 cursor-pointer"
                aria-label={o.opp.hide}
                title={o.opp.hide}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted">{x.text}</p>
            <Link href={x.href} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-fjord-600 hover:underline">
              {x.cta} <ArrowRight className="h-3 w-3" />
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ---------- Inntekter og kanaler ---------- */

function Revenue() {
  const o = useAppT().a.overview;
  const x = useExtra();
  const { monthlyRevenue, channelMix } = useData();
  const chart = monthlyRevenue.map((m) => ({ name: d(m.month, "MMM"), revenue: m.revenue, lastYear: m.lastYear }));
  const mix = channelMix();
  const hasRevenue = chart.some((m) => m.revenue > 0 || m.lastYear > 0);
  return (
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title={o.revenue.title}
            subtitle={o.revenue.subtitle}
            action={
              <div className="flex items-center gap-3 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-fjord-500" />{o.revenue.thisYear}</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sand-300" />{o.revenue.lastYear}</span>
              </div>
            }
          />
          {!hasRevenue ? (
            <p className="px-5 py-16 text-center text-sm text-muted">{x.noRevenue}</p>
          ) : (
          <div className="h-64 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ left: 8, right: 16, top: 8 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4a82cd" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#4a82cd" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "#5b6b69" }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v) => kr(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 }} />
                <Area type="monotone" dataKey="lastYear" name={o.revenue.lastYear} stroke="#ddd3c1" strokeWidth={2} fill="transparent" />
                <Area type="monotone" dataKey="revenue" name={o.revenue.thisYear} stroke="#4a82cd" strokeWidth={2.5} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          )}
        </Card>

        <Card>
          <CardHeader title={o.revenue.mix} subtitle={o.revenue.mixSub} />
          {mix.length === 0 ? (
            <p className="px-5 py-16 text-center text-sm text-muted">{x.noBookings}</p>
          ) : (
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
                <span className="text-[10px] text-muted">{o.revenue.bookings}</span>
              </div>
            </div>
            <ul className="flex-1 space-y-2">
              {mix.map((m) => {
                const total = mix.reduce((s, x) => s + x.revenue, 0);
                return (
                  <li key={m.channel} className="flex items-center gap-2 text-sm">
                    <ChannelIcon channel={m.channel} size={20} />
                    <span className="flex-1 truncate">{channelName(m.channel)}</span>
                    <span className="tabular-nums text-muted">{total ? Math.round((m.revenue / total) * 100) : 0} %</span>
                  </li>
                );
              })}
            </ul>
          </div>
          )}
        </Card>
      </div>
  );
}

/* ---------- Belegg neste 14 dager ---------- */

function Occupancy() {
  const o = useAppT().a.overview;
  const x = useExtra();
  const { properties, today, staysOn, gaps, guestFor, occupancy } = useData();
  const holes = gaps(21);
  return (
        <Card>
          <CardHeader title={o.sections.occupancy} subtitle={x.occupancyLegend} />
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
                            title={b ? `${guestFor(b).name} · ${channelName(b.channel)}` : o.occupancy.free}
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
  const o = useAppT().a.overview;
  const x = useExtra();
  const { reviews, getGuest, getProperty } = useData();
  const ai = useAiDrawer();
  // Ingen anmeldelser ennå: seksjonen skjules i stedet for å vise eksempler.
  if (!reviews.length) return null;
  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  return (
      <Card>
        <CardHeader
          title={o.sections.reviews}
          subtitle={x.reviews(avg.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), reviews.length)}
          action={<Link href="/app/anmeldelser" className="flex items-center text-xs font-medium text-fjord-600 hover:underline">{o.reviews.all} <ChevronRight className="h-3 w-3" /></Link>}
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
                  <button onClick={() => ai.open(o.reviews.prompt(g.name))} className="mt-2 flex items-center gap-1 text-xs font-medium text-fjord-600 hover:underline">
                    <Sparkles className="h-3 w-3" /> {o.reviews.replyAi}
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
  const o = useAppT().a.overview;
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
      <aside className="fixed inset-y-0 right-0 z-[70] flex w-full max-w-sm flex-col border-l border-sand-200 bg-white" role="dialog" aria-label={o.panel.title}>
        <div className="flex items-center justify-between border-b border-sand-200 px-5 py-4">
          <div>
            <p className="font-semibold">{o.panel.title}</p>
            <p className="text-xs text-muted">{o.panel.saved}</p>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-muted hover:bg-sand-100 cursor-pointer" aria-label={o.panel.close}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-2 flex items-center gap-3 rounded-xl bg-sand-50 px-3 py-2.5 text-sm text-muted ring-1 ring-sand-200">
            <span className="flex-1">{o.panel.locked}</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em]">{o.panel.lockedTag}</span>
          </div>
          <ul className="space-y-1.5">
            {layout.order.map((id, i) => {
              const hidden = layout.hidden.includes(id);
              return (
                <li key={id} className={clsx("flex items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-sand-200", hidden && "bg-sand-50")}>
                  <span className={clsx("flex-1 text-sm", hidden ? "text-muted line-through decoration-fjord-900/20" : "text-ink")}>{o.sections[id]}</span>
                  <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-1 text-fjord-500 hover:bg-sand-100 disabled:opacity-30 cursor-pointer" aria-label={o.panel.up(o.sections[id])}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => move(i, 1)} disabled={i === layout.order.length - 1} className="rounded p-1 text-fjord-500 hover:bg-sand-100 disabled:opacity-30 cursor-pointer" aria-label={o.panel.down(o.sections[id])}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => toggle(id)} className="rounded p-1 text-fjord-500 hover:bg-sand-100 cursor-pointer" aria-label={hidden ? o.panel.show(o.sections[id]) : o.panel.hide(o.sections[id])}>
                    {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex justify-between border-t border-sand-200 px-5 py-3">
          <Button variant="ghost" size="sm" onClick={() => onChange(DEFAULT_LAYOUT)}>
            {o.panel.reset}
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            {o.panel.done}
          </Button>
        </div>
      </aside>
    </>
  );
}

function Onboarding({ name }: { name: string }) {
  const o = useAppT().a.overview;
  const [adding, setAdding] = useState(false);
  const links: { href?: string; action?: () => void }[] = [
    { action: () => setAdding(true) },
    { href: "/app/kanaler" },
    { href: "/app/direktebooking" },
    { href: "/app/automatisering" },
  ];
  const steps = o.onboarding.steps.map(([title, text, cta], i) => ({ title, text, cta, ...links[i] }));
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-fjord-900">{o.onboarding.welcome}{name ? `, ${name.split(" ")[0]}` : ""}</h1>
        <p className="mt-1 text-muted">{o.onboarding.intro}</p>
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
