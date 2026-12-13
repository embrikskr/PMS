"use client";

import { useState } from "react";
import clsx from "clsx";
import { LocalLink } from "./LocalLink";
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Globe,
  Handshake,
  KeyRound,
  Settings,
  Share2,
  Star,
  Users,
  Wallet,
  Workflow,
  Check,
  Home,
  Inbox,
  LineChart,
  MousePointerClick,
  Sparkles,
  SprayCan,
  Tag,
  X,
} from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { ChannelDot } from "./ChannelLogos";
import { useI18n } from "@/i18n/client";

type Ch = "airbnb" | "booking" | "vrbo" | "direct";
type View = "overview" | "calendar" | "inbox" | "pricing" | "cleaning" | "reports";

/** Bookingene har kanalens egen farge: rød for Airbnb, blå for Booking.com, lysere blå for Vrbo, oransje for direkte. */
const chColor: Record<Ch, string> = {
  airbnb: "bg-[#FF5A5F] text-white",
  booking: "bg-[#1A4FA3] text-white",
  vrbo: "bg-[#8db8f0] text-fjord-950",
  direct: "bg-sol-400 text-fjord-950",
};

type Stay = { start: number; len: number; guest: string; ch: Ch; people: number; total: string };

const units: { name: string; place: string; stays: Stay[] }[] = [
  {
    name: "Løkka 3B",
    place: "Oslo",
    stays: [
      { start: 0, len: 3, guest: "Lena M.", ch: "airbnb", people: 2, total: "5 940 kr" },
      { start: 4, len: 5, guest: "@berg", ch: "direct", people: 4, total: "12 400 kr" },
      { start: 10, len: 3, guest: "J. Weber", ch: "booking", people: 2, total: "6 210 kr" },
    ],
  },
  {
    name: "Sjøbua",
    place: "Lofoten",
    stays: [
      { start: 1, len: 4, guest: "S. Laurent", ch: "booking", people: 3, total: "10 800 kr" },
      { start: 6, len: 2, guest: "Ola N.", ch: "vrbo", people: 2, total: "5 200 kr" },
      { start: 9, len: 4, guest: "Kim T.", ch: "airbnb", people: 4, total: "11 360 kr" },
    ],
  },
  {
    name: "Bryggen 12",
    place: "Bergen",
    stays: [
      { start: 0, len: 2, guest: "A. Rossi", ch: "airbnb", people: 2, total: "3 900 kr" },
      { start: 2, len: 2, guest: "M. Kowalski", ch: "booking", people: 1, total: "3 700 kr" },
      { start: 5, len: 3, guest: "Emma L.", ch: "airbnb", people: 2, total: "6 450 kr" },
      { start: 9, len: 2, guest: "Erik S.", ch: "direct", people: 3, total: "4 100 kr" },
    ],
  },
  {
    name: "Vasastan 7",
    place: "Stockholm",
    stays: [
      { start: 2, len: 6, guest: "@hansen", ch: "vrbo", people: 5, total: "13 680 kr" },
      { start: 11, len: 2, guest: "P. Nilsson", ch: "booking", people: 2, total: "3 980 kr" },
    ],
  },
  {
    name: "Nyhavn 4",
    place: "København",
    stays: [
      { start: 0, len: 4, guest: "Sofie D.", ch: "direct", people: 2, total: "8 760 kr" },
      { start: 5, len: 4, guest: "T. Müller", ch: "airbnb", people: 3, total: "9 480 kr" },
      { start: 10, len: 3, guest: "Ida K.", ch: "booking", people: 2, total: "6 900 kr" },
    ],
  },
  {
    name: "Fjellstua",
    place: "Hemsedal",
    stays: [
      { start: 1, len: 3, guest: "Jonas H.", ch: "airbnb", people: 6, total: "9 300 kr" },
      { start: 5, len: 7, guest: "Maja og Nils", ch: "direct", people: 5, total: "21 700 kr" },
    ],
  },
  {
    name: "Kallio 2",
    place: "Helsinki",
    stays: [
      { start: 0, len: 2, guest: "Aino V.", ch: "booking", people: 1, total: "2 840 kr" },
      { start: 3, len: 4, guest: "L. Dubois", ch: "airbnb", people: 2, total: "6 120 kr" },
      { start: 8, len: 5, guest: "Mikko R.", ch: "booking", people: 2, total: "7 450 kr" },
    ],
  },
];

const threadMeta: { guest: string; unit: string; ch: Ch }[] = [
  { guest: "J. Weber", unit: "Løkka 3B", ch: "booking" },
  { guest: "S. Laurent", unit: "Sjøbua", ch: "booking" },
  { guest: "@berg", unit: "Løkka 3B", ch: "direct" },
];

const priceRows: { unit: string; now: number; los: number }[] = [
  { unit: "Bryggen 12", now: 1950, los: 2450 },
  { unit: "Løkka 3B", now: 1980, los: 2190 },
  { unit: "Sjøbua", now: 2700, los: 2600 },
  { unit: "Vasastan 7", now: 2280, los: 2480 },
];

const cleaningMeta: { unit: string; who: string }[] = [
  { unit: "Bryggen 12", who: "Kari" },
  { unit: "Løkka 3B", who: "Renholdsbyrået" },
  { unit: "Sjøbua", who: "Ahmed" },
  { unit: "Vasastan 7", who: "Linnea" },
];

const revenue = [128, 142, 171, 196, 214, 188];

const icons: Record<View, typeof Home> = {
  overview: Home,
  calendar: CalendarDays,
  inbox: Inbox,
  pricing: Tag,
  cleaning: SprayCan,
  reports: LineChart,
};
const views: View[] = ["overview", "calendar", "inbox", "pricing", "cleaning", "reports"];

type ExtraKey =
  | "bookings"
  | "locks"
  | "properties"
  | "guests"
  | "reviews"
  | "finance"
  | "owners"
  | "payments"
  | "channels"
  | "direct"
  | "automations"
  | "guidebook"
  | "ai"
  | "settings";
type Sel = View | ExtraKey;

/** Resten av dashbordet: vises som et kort med lenke til funksjonssiden. */
const extras: Record<ExtraKey, { icon: typeof Home; href: string; path: string }> = {
  bookings: { icon: BookOpenCheck, href: "/funksjoner/kanalstyring", path: "bookinger" },
  locks: { icon: KeyRound, href: "/funksjoner/smartlas", path: "smartlas" },
  properties: { icon: Building2, href: "/funksjoner/kalender", path: "eiendommer" },
  guests: { icon: Users, href: "/funksjoner/innboks", path: "gjester" },
  reviews: { icon: Star, href: "/funksjoner/ai", path: "anmeldelser" },
  finance: { icon: Wallet, href: "/funksjoner/rapporter", path: "okonomi" },
  owners: { icon: Handshake, href: "/funksjoner/eierportal", path: "eiere" },
  payments: { icon: CreditCard, href: "/funksjoner/betaling", path: "betalinger" },
  channels: { icon: Share2, href: "/funksjoner/kanalstyring", path: "kanaler" },
  direct: { icon: Globe, href: "/funksjoner/direktebooking", path: "direktebooking" },
  automations: { icon: Workflow, href: "/funksjoner/renhold-og-oppgaver", path: "automatisering" },
  guidebook: { icon: BookOpen, href: "/funksjoner/gjesteguide", path: "gjesteguide" },
  ai: { icon: Sparkles, href: "/ai", path: "ai" },
  settings: { icon: Settings, href: "/funksjoner", path: "innstillinger" },
};

/** Samme oppsett som menyen i det ekte dashbordet. */
const menu: { group: number | null; items: Sel[] }[] = [
  { group: 0, items: ["overview", "calendar", "bookings", "inbox", "cleaning", "locks"] },
  { group: 1, items: ["properties", "guests", "reviews"] },
  { group: 2, items: ["pricing", "finance", "owners", "payments", "reports"] },
  { group: 3, items: ["channels", "direct", "automations", "guidebook"] },
  { group: null, items: ["ai", "settings"] },
];

const isView = (s: Sel): s is View => (views as string[]).includes(s);

const kr = (n: number) => `${n.toLocaleString("nb-NO").replace(/\u00a0/g, " ")} kr`;

/** Klikkbar forhåndsvisning av dashbordet med demodata. */
export function ProductMock({ className, withGuide }: { className?: string; withGuide?: boolean }) {
  const { t } = useI18n();
  const m = t.mock;
  const [sel, setSel] = useState<Sel>("calendar");
  const guest = (g: string) => (g === "@berg" ? m.berg : g === "@hansen" ? m.hansen : g);
  const label = (s: Sel) => (isView(s) ? m.nav[views.indexOf(s)] : m.extra[s].name);
  const iconOf = (s: Sel) => (isView(s) ? icons[s] : extras[s].icon);
  const all: Sel[] = views;
  const moreCount = menu.flatMap((g) => g.items).length - views.length;

  const item = (s: Sel) => {
    const Icon = iconOf(s);
    return (
      <button
        key={s}
        type="button"
        role="tab"
        aria-selected={sel === s}
        aria-label={label(s)}
        title={label(s)}
        onClick={() => setSel(s)}
        className={clsx(
          "relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
          sel === s ? "bg-fjord-100 text-fjord-800" : "text-ink/45 hover:bg-sand-100 hover:text-ink",
        )}
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden />
        {s === "inbox" && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-sol-400 ring-2 ring-white" />}
      </button>
    );
  };

  const app = (
    // Myk bunn: forhåndsvisningen toner ut i stedet for å ende i en hard kant.
    <div className="[mask-image:linear-gradient(to_bottom,black_80%,transparent)]">
      <div className="flex min-w-0 flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl shadow-fjord-950/10 ring-1 ring-fjord-900/[0.07]">
        {/* faner på mobil */}
        <div className="flex gap-1 overflow-x-auto border-b border-fjord-900/5 bg-white p-2 sm:hidden" role="tablist">
          {all.map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={sel === s}
              onClick={() => setSel(s)}
              className={clsx("shrink-0 rounded-md px-2.5 py-1 text-[11px]", sel === s ? "bg-fjord-100 text-fjord-900" : "text-ink/70")}
            >
              {label(s)}
            </button>
          ))}
        </div>
        <div className="flex h-[440px] sm:h-[560px]">
          {/* smal ikonmeny */}
          <aside className="hidden w-[68px] shrink-0 flex-col items-center gap-1.5 bg-sand-50 py-5 sm:flex">
            <LogoMark className="mb-4 h-8 w-8" />
            <div role="tablist" aria-orientation="vertical" className="flex flex-col gap-1.5">
              {views.map(item)}
            </div>
            <LocalLink
              href="/funksjoner"
              title={t.common.allFeatures}
              aria-label={`+${moreCount} · ${t.common.allFeatures}`}
              className="mt-2 flex h-10 w-10 items-center justify-center rounded-lg text-xs font-semibold text-fjord-700 ring-1 ring-fjord-900/10 hover:bg-white"
            >
              +{moreCount}
            </LocalLink>
          </aside>
          {/* innhold */}
          <div className="min-w-0 flex-1 overflow-hidden p-4 pb-16 sm:px-8 sm:pt-7 sm:pb-28" role="tabpanel">
            {sel === "overview" && <Overview guest={guest} />}
            {sel === "calendar" && <CalendarView guest={guest} />}
            {sel === "inbox" && <InboxView guest={guest} />}
            {sel === "pricing" && <PricingView />}
            {sel === "cleaning" && <CleaningView />}
            {sel === "reports" && <ReportsView />}
            {!isView(sel) && <ExtraView k={sel} />}
          </div>
        </div>
      </div>
    </div>
  );

  if (!withGuide)
    return (
      <div className={clsx("relative min-w-0", className)}>
        <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-fjord-600">
          <MousePointerClick className="h-4 w-4" aria-hidden /> {m.hint}
        </p>
        {app}
      </div>
    );

  return <div className={clsx("min-w-0", className)}>{app}</div>;
}

function ExtraView({ k }: { k: ExtraKey }) {
  const { t } = useI18n();
  const m = t.mock;
  const Icon = extras[k].icon;
  return (
    <div className="flex h-full items-center justify-center">
      <div className="max-w-sm rounded-lg bg-sand-50 p-6 text-center ring-1 ring-fjord-900/5">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-fjord-800 text-white">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <p className="mt-4 font-display text-lg font-semibold text-fjord-900">{m.extra[k].name}</p>
        <p className="mt-1 text-sm text-muted">{m.extra[k].text}</p>
        <p className="mt-4 text-xs text-muted">{m.previewNote}</p>
        <LocalLink href={extras[k].href} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-fjord-700 hover:underline">
          {m.more} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </LocalLink>
      </div>
    </div>
  );
}

function Kpis() {
  const { t } = useI18n();
  const m = t.mock;
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {[
        { k: m.occupancy, v: "87 %", d: "+12 pp" },
        { k: m.revenue, v: "214 380 kr", d: "+18 %" },
        { k: m.adr, v: "2 140 kr", d: "+6 %" },
      ].map((s) => (
        <div key={s.k} className="rounded-lg bg-sand-100 p-2.5">
          <p className="truncate text-[9px] text-muted">{s.k}</p>
          <p className="mt-0.5 text-sm font-semibold text-fjord-900">{s.v}</p>
          <p className="text-[9px] font-medium text-fjord-500">{s.d}</p>
        </div>
      ))}
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-xs font-semibold text-fjord-900">{children}</p>;
}

function Overview({ guest }: { guest: (g: string) => string }) {
  const { t } = useI18n();
  const m = t.mock;
  const lists = [
    {
      title: m.arrivals,
      label: m.checkin,
      rows: [
        { g: "@berg", u: "Løkka 3B", time: "15:00", ch: "direct" as Ch },
        { g: "Emma L.", u: "Bryggen 12", time: "16:00", ch: "airbnb" as Ch },
      ],
    },
    {
      title: m.departures,
      label: m.checkout,
      rows: [
        { g: "S. Laurent", u: "Sjøbua", time: "11:00", ch: "booking" as Ch },
        { g: "M. Kowalski", u: "Bryggen 12", time: "11:00", ch: "booking" as Ch },
      ],
    },
  ];
  return (
    <div>
      <Kpis />
      <p className="mt-4 mb-2 text-xs font-semibold text-fjord-900">{m.today}</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {lists.map((l) => (
          <div key={l.title} className="rounded-lg p-2.5 ring-1 ring-fjord-900/5">
            <p className="mb-2 text-[10px] font-medium text-muted">{l.title}</p>
            {l.rows.map((r) => (
              <div key={r.g} className="flex items-center gap-2 border-t border-fjord-900/5 py-1.5 first:border-0">
                <ChannelDot channel={r.ch} className="!h-4 !w-4" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-semibold text-fjord-900">{guest(r.g)}</p>
                  <p className="text-[9px] text-muted">{r.u}</p>
                </div>
                <span className="text-[9px] text-muted">
                  {l.label} {r.time}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const calCols = "grid-cols-[84px_repeat(13,minmax(0,1fr))] sm:grid-cols-[168px_repeat(13,minmax(0,1fr))]";
/** Kolonnen som er «i dag» i demoen. */
const TODAY = 3;

function CalendarView({ guest }: { guest: (g: string) => string }) {
  const { t } = useI18n();
  const m = t.mock;
  const [sel, setSel] = useState<{ unit: string; stay: Stay } | null>(null);
  const chName = (c: Ch) => (c === "airbnb" ? "Airbnb" : c === "booking" ? "Booking.com" : c === "vrbo" ? "Vrbo" : m.direct);
  return (
    <div className="relative h-full">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="font-display text-xl font-semibold text-fjord-950 sm:text-2xl">{m.nav[1]}</p>
          <p className="mt-0.5 text-xs text-muted">{m.clickBooking}</p>
        </div>
        <p className="flex items-center gap-2 text-sm font-medium text-fjord-900">
          <ChevronLeft className="h-4 w-4 text-ink/40" aria-hidden />
          {m.month}
          <ChevronRight className="h-4 w-4 text-ink/40" aria-hidden />
        </p>
      </div>
      <div className="mt-5">
        <div className={clsx("grid text-[9px] text-muted sm:text-[11px]", calCols)}>
          <div />
          {m.days.map((d, di) => {
            const [wd, num] = d.split(" ");
            return (
              <div key={d} className={clsx("pb-2 text-center leading-tight", di === TODAY && "font-semibold text-fjord-800")}>
                <span className="block">{wd}</span>
                <span className={clsx("mt-0.5 block text-[11px] sm:text-sm", di === TODAY ? "text-fjord-800" : "text-ink/80")}>{num ?? ""}</span>
              </div>
            );
          })}
        </div>
        {units.map((u) => (
          <div key={u.name} className={clsx("relative grid border-t border-fjord-900/[0.06]", calCols)}>
            <div className="py-2.5 pr-2 sm:py-3">
              <p className="truncate text-[10px] font-medium text-fjord-950 sm:text-[13px]">{u.name}</p>
              <p className="truncate text-[8px] text-muted sm:text-[11px]">{u.place}</p>
            </div>
            {m.days.map((d, di) => (
              <div key={d} className={clsx("border-l border-fjord-900/[0.04]", di === TODAY && "bg-tint/70")} />
            ))}
            <div className={clsx("absolute inset-y-0 right-0 left-[84px] grid grid-cols-13 items-center sm:left-[168px]")}>
              {u.stays.map((s) => (
                <button
                  key={s.guest}
                  type="button"
                  onClick={() => setSel({ unit: u.name, stay: s })}
                  style={{ gridColumn: `${s.start + 1} / span ${s.len}` }}
                  className={clsx(
                    "mx-[3px] flex h-6 items-center gap-1.5 truncate rounded-lg px-1 text-left text-[8.5px] font-medium transition hover:brightness-95 sm:h-8 sm:px-1.5 sm:text-xs",
                    chColor[s.ch],
                    sel?.stay === s && "ring-2 ring-fjord-950 ring-offset-1",
                  )}
                >
                  <ChannelDot channel={s.ch} className="!h-3.5 !w-3.5 sm:!h-5 sm:!w-5" />
                  <span className="truncate">{guest(s.guest)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {sel && (
        <div className="absolute top-0 right-0 flex w-full max-w-sm items-center gap-3 rounded-xl bg-white p-3.5 shadow-lg shadow-fjord-950/15 ring-1 ring-fjord-900/10">
          <ChannelDot channel={sel.stay.ch} className="!h-7 !w-7" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-fjord-950">
              {guest(sel.stay.guest)} · {sel.unit}
            </p>
            <p className="text-[11px] text-muted">
              {chName(sel.stay.ch)} · {sel.stay.len} {m.nights} · {sel.stay.people} {m.guests}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold text-fjord-950">{sel.stay.total}</p>
            <p className="flex items-center justify-end gap-1 text-[11px] text-fjord-600">
              <Check className="h-3 w-3" aria-hidden /> {m.paid}
            </p>
          </div>
          <button type="button" onClick={() => setSel(null)} aria-label={m.close} className="rounded p-1 text-ink/60 hover:bg-sand-100">
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

function InboxView({ guest }: { guest: (g: string) => string }) {
  const { t } = useI18n();
  const m = t.mock;
  const [active, setActive] = useState(0);
  const [sent, setSent] = useState<number[]>([]);
  const th = m.threads[active];
  const meta = threadMeta[active];
  const isSent = sent.includes(active);
  return (
    <div className="grid h-full grid-cols-[38%_1fr] gap-3">
      <div className="space-y-1 overflow-hidden">
        {m.threads.map((x, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setActive(i)}
            className={clsx(
              "flex w-full items-start gap-2 rounded-lg p-2 text-left transition-colors",
              active === i ? "bg-sand-100" : "hover:bg-sand-50",
            )}
          >
            <ChannelDot channel={threadMeta[i].ch} className="mt-0.5 !h-4 !w-4" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 text-[10px] font-semibold text-fjord-900">
                <span className="truncate">{guest(threadMeta[i].guest)}</span>
                {!sent.includes(i) && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-sol-400" />}
              </span>
              <span className="block truncate text-[9px] text-muted">{x.preview}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex min-w-0 flex-col rounded-lg p-3 ring-1 ring-fjord-900/5">
        <p className="text-[10px] text-muted">
          {guest(meta.guest)} · {meta.unit}
        </p>
        <p className="mt-2 max-w-[90%] rounded-lg rounded-tl-none bg-sand-100 p-2 text-[10.5px] leading-snug text-ink">{th.msg}</p>
        {isSent ? (
          <p className="mt-2 ml-auto max-w-[90%] rounded-lg rounded-tr-none bg-fjord-800 p-2 text-[10.5px] leading-snug text-white">
            {th.reply}
          </p>
        ) : (
          <div className="mt-auto rounded-lg bg-sol-50 p-2.5 ring-1 ring-sol-200">
            <p className="flex items-center gap-1 text-[10px] font-semibold text-sol-600">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> {m.losSuggests}
            </p>
            <p className="mt-1 text-[10.5px] leading-snug text-ink">{th.reply}</p>
            <button
              type="button"
              onClick={() => setSent((s) => [...s, active])}
              className="mt-2 rounded-md bg-fjord-800 px-3 py-1 text-[10px] font-medium text-white hover:bg-fjord-700"
            >
              {m.send}
            </button>
          </div>
        )}
        {isSent && (
          <p className="mt-auto flex items-center gap-1 text-[10px] text-fjord-600">
            <Check className="h-3 w-3" aria-hidden /> {m.sent}
          </p>
        )}
      </div>
    </div>
  );
}

function PricingView() {
  const { t } = useI18n();
  const m = t.mock;
  const [applied, setApplied] = useState<number[]>([]);
  return (
    <div>
      <Heading>{m.pricingTitle}</Heading>
      <div className="overflow-hidden rounded-lg ring-1 ring-fjord-900/5">
        <div className="grid grid-cols-[1.3fr_0.8fr_0.9fr_1.2fr] gap-2 bg-sand-50 px-3 py-1.5 text-[9px] text-muted">
          <span />
          <span>{m.now}</span>
          <span>{m.losPrice}</span>
          <span />
        </div>
        {priceRows.map((r, i) => {
          const done = applied.includes(i);
          const up = r.los > r.now;
          return (
            <div key={r.unit} className="grid grid-cols-[1.3fr_0.8fr_0.9fr_1.2fr] items-center gap-2 border-t border-fjord-900/5 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold text-fjord-900">{r.unit}</p>
                <p className="truncate text-[9px] text-muted">{m.reasons[i]}</p>
              </div>
              <span className={clsx("text-[10px]", done ? "text-muted line-through" : "text-fjord-900")}>{kr(r.now)}</span>
              <span className={clsx("text-[10px] font-semibold", up ? "text-fjord-600" : "text-[#b8323a]")}>
                {kr(r.los)} {up ? "↑" : "↓"}
              </span>
              {done ? (
                <span className="flex items-center gap-1 text-[9px] text-fjord-600">
                  <Check className="h-3 w-3 shrink-0" aria-hidden /> {m.applied}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setApplied((a) => [...a, i])}
                  className="justify-self-start rounded-md bg-fjord-800 px-2.5 py-1 text-[10px] font-medium text-white hover:bg-fjord-700"
                >
                  {m.apply}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] text-muted">{m.pricingNote}</p>
    </div>
  );
}

function CleaningView() {
  const { t } = useI18n();
  const m = t.mock;
  const [done, setDone] = useState<number[]>([0]);
  return (
    <div>
      <Heading>
        {m.cleaningTitle} · {done.length}/{cleaningMeta.length} {m.done}
      </Heading>
      <div className="space-y-1.5">
        {cleaningMeta.map((c, i) => {
          const isDone = done.includes(i);
          return (
            <button
              key={c.unit}
              type="button"
              onClick={() => setDone((d) => (isDone ? d.filter((x) => x !== i) : [...d, i]))}
              className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left ring-1 ring-fjord-900/5 transition-colors hover:bg-sand-50"
            >
              <span
                className={clsx(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                  isDone ? "border-fjord-700 bg-fjord-700 text-white" : "border-fjord-300",
                )}
              >
                {isDone && <Check className="h-3 w-3" aria-hidden />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={clsx("block text-[10px] font-semibold", isDone ? "text-muted line-through" : "text-fjord-900")}>
                  {c.unit}
                </span>
                <span className="block truncate text-[9px] text-muted">{m.tasks[i].note}</span>
              </span>
              <span className="text-right text-[9px] text-muted">
                {c.who === "Renholdsbyrået" ? m.cleaningCompany : c.who}
                <br />
                {m.tasks[i].when}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReportsView() {
  const { t } = useI18n();
  const m = t.mock;
  const [hover, setHover] = useState(revenue.length - 2);
  const max = Math.max(...revenue);
  return (
    <div>
      <Kpis />
      <p className="mt-4 mb-1 text-xs font-semibold text-fjord-900">{m.reportsTitle}</p>
      <p className="text-[10px] text-muted">
        {m.monthsLong[hover]}: <span className="font-semibold text-fjord-900">{kr(revenue[hover] * 1000)}</span>
      </p>
      <div className="mt-2 flex h-36 items-end gap-3 border-b border-fjord-900/10 px-1">
        {revenue.map((v, i) => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => setHover(i)}
            aria-label={`${m.monthsLong[i]}: ${kr(v * 1000)}`}
            className="flex h-full flex-1 flex-col justify-end"
          >
            <span
              className={clsx("block w-full rounded-t", hover === i ? "bg-fjord-700" : "bg-fjord-200")}
              style={{ height: `${(v / max) * 100}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1 flex gap-3 px-1">
        {m.monthsShort.map((s) => (
          <span key={s} className="flex-1 text-center text-[9px] text-muted">
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}
