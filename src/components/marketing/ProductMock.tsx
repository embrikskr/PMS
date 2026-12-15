"use client";

import { useState } from "react";
import clsx from "clsx";
import { LocalLink } from "./LocalLink";
import {
  ArrowRight,
  BedDouble,
  Download,
  LogIn,
  LogOut,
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
import { mockText } from "./mock-text";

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
    name: "Canal Loft",
    place: "Amsterdam",
    stays: [
      { start: 0, len: 3, guest: "Lena M.", ch: "airbnb", people: 2, total: "5 940 kr" },
      { start: 4, len: 5, guest: "James Carter", ch: "direct", people: 4, total: "12 400 kr" },
      { start: 10, len: 3, guest: "J. Weber", ch: "booking", people: 2, total: "6 210 kr" },
    ],
  },
  {
    name: "Beach House",
    place: "Algarve",
    stays: [
      { start: 1, len: 4, guest: "S. Laurent", ch: "booking", people: 3, total: "10 800 kr" },
      { start: 6, len: 2, guest: "Olivia N.", ch: "vrbo", people: 2, total: "5 200 kr" },
      { start: 9, len: 4, guest: "Kim T.", ch: "airbnb", people: 4, total: "11 360 kr" },
    ],
  },
  {
    name: "Old Town 12",
    place: "Lisbon",
    stays: [
      { start: 0, len: 2, guest: "A. Rossi", ch: "airbnb", people: 2, total: "3 900 kr" },
      { start: 2, len: 2, guest: "M. Kowalski", ch: "booking", people: 1, total: "3 700 kr" },
      { start: 5, len: 3, guest: "Emma L.", ch: "airbnb", people: 2, total: "6 450 kr" },
      { start: 9, len: 2, guest: "Ethan S.", ch: "direct", people: 3, total: "4 100 kr" },
    ],
  },
  {
    name: "City Studio 7",
    place: "Berlin",
    stays: [
      { start: 2, len: 6, guest: "Anna Schmidt", ch: "vrbo", people: 5, total: "13 680 kr" },
      { start: 11, len: 2, guest: "P. Novak", ch: "booking", people: 2, total: "3 980 kr" },
    ],
  },
  {
    name: "Harbour Flat",
    place: "Copenhagen",
    stays: [
      { start: 0, len: 4, guest: "Sofia D.", ch: "direct", people: 2, total: "8 760 kr" },
      { start: 5, len: 4, guest: "T. Müller", ch: "airbnb", people: 3, total: "9 480 kr" },
      { start: 10, len: 3, guest: "Isla K.", ch: "booking", people: 2, total: "6 900 kr" },
    ],
  },
  {
    name: "Alpine Chalet",
    place: "Chamonix",
    stays: [
      { start: 1, len: 3, guest: "Jonas H.", ch: "airbnb", people: 6, total: "9 300 kr" },
      { start: 5, len: 7, guest: "Lucas Martin", ch: "direct", people: 5, total: "21 700 kr" },
    ],
  },
  {
    name: "Garden Villa",
    place: "Mallorca",
    stays: [
      { start: 0, len: 2, guest: "Aiko V.", ch: "booking", people: 1, total: "2 840 kr" },
      { start: 3, len: 4, guest: "L. Dubois", ch: "airbnb", people: 2, total: "6 120 kr" },
      { start: 8, len: 5, guest: "Marco R.", ch: "booking", people: 2, total: "7 450 kr" },
    ],
  },
];

const threadMeta: { guest: string; unit: string; ch: Ch }[] = [
  { guest: "J. Weber", unit: "Canal Loft", ch: "booking" },
  { guest: "S. Laurent", unit: "Beach House", ch: "booking" },
  { guest: "James Carter", unit: "Canal Loft", ch: "direct" },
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
/** Visningene i forhåndsvisningen. Oversikten er tatt ut (Embrik 13.12.2026): den åpner rett på kalenderen. */
const shown: View[] = views.filter((v) => v !== "overview");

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
  const guest = (g: string) => g;
  const label = (s: Sel) => (isView(s) ? m.nav[views.indexOf(s)] : m.extra[s].name);
  const iconOf = (s: Sel) => (isView(s) ? icons[s] : extras[s].icon);
  const all: Sel[] = shown;
  const moreCount = menu.flatMap((g) => g.items).length - shown.length;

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
          sel === s ? "bg-white text-fjord-800 shadow-sm ring-1 ring-fjord-900/[0.06]" : "text-ink/50 hover:bg-white/70 hover:text-ink",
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
      <div className="flex min-w-0 flex-col overflow-hidden rounded-t-2xl bg-tint shadow-xl shadow-fjord-950/10 ring-1 ring-fjord-900/[0.07]">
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
          <aside className="hidden w-[68px] shrink-0 flex-col items-center gap-1.5 border-r border-fjord-900/[0.06] py-5 sm:flex">
            <LogoMark className="mb-4 h-8 w-8" />
            <div role="tablist" aria-orientation="vertical" className="flex flex-col gap-1.5">
              {shown.map(item)}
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

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={clsx("rounded-xl bg-white ring-1 ring-fjord-900/[0.08]", className)}>{children}</div>;
}

function ViewTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <p className="font-display text-xl font-semibold text-fjord-950 sm:text-2xl">{children}</p>
      {right}
    </div>
  );
}

function Tiles({ items }: { items: { k: string; v: string; warn?: boolean }[] }) {
  return (
    <div className={clsx("grid gap-3", items.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3")}>
      {items.map((s) => (
        <Card key={s.k} className="px-3 py-2.5 sm:px-4 sm:py-3">
          <p className="truncate text-[10px] text-muted sm:text-xs">{s.k}</p>
          <p className={clsx("mt-0.5 text-base font-semibold sm:text-xl", s.warn ? "text-[#c2410c]" : "text-fjord-950")}>{s.v}</p>
        </Card>
      ))}
    </div>
  );
}

const avatarTone = ["bg-fjord-800 text-white", "bg-sol-400 text-fjord-950", "bg-fjord-200 text-fjord-900", "bg-[#2f6f5e] text-white", "bg-[#8a5a2b] text-white", "bg-fjord-500 text-white"];
function Avatar({ name, i, className }: { name: string; i: number; className?: string }) {
  const initials = name
    .replace(/[^\p{L} ]/gu, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", avatarTone[i % avatarTone.length], className)}>
      {initials}
    </span>
  );
}

function Overview({ guest }: { guest: (g: string) => string }) {
  const { t, locale } = useI18n();
  const m = t.mock;
  const x = mockText[locale];
  const stats = [
    { icon: LogIn, v: "2", k: x.statIn, tone: "bg-emerald-100 text-emerald-700" },
    { icon: LogOut, v: "3", k: x.statOut, tone: "bg-sol-100 text-sol-600" },
    { icon: BedDouble, v: "5", k: x.statStay, tone: "bg-fjord-100 text-fjord-700" },
  ];
  const attIcons = [Inbox, SprayCan, Tag];
  const lists = [
    {
      title: m.arrivals,
      label: m.checkin,
      rows: [
        { g: "James Carter", u: "Canal Loft", time: "15:00", ch: "direct" as Ch },
        { g: "Emma L.", u: "Old Town 12", time: "16:00", ch: "airbnb" as Ch },
      ],
    },
    {
      title: m.departures,
      label: m.checkout,
      rows: [
        { g: "S. Laurent", u: "Beach House", time: "11:00", ch: "booking" as Ch },
        { g: "M. Kowalski", u: "Old Town 12", time: "11:00", ch: "booking" as Ch },
        { g: "Sofia D.", u: "Harbour Flat", time: "11:00", ch: "direct" as Ch },
      ],
    },
  ];
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-tint p-4 sm:p-5">
        <p className="text-xs text-muted">{x.date}</p>
        <p className="font-display text-xl font-semibold text-fjord-950 sm:text-2xl">{x.hello}</p>
        <div className="mt-3 grid gap-3 lg:grid-cols-[1.5fr_1fr]">
          <Card className="p-4">
            <p className="text-[11px] font-semibold tracking-wide text-fjord-700 uppercase">{x.todayNums}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink sm:text-sm">{x.summary}</p>
          </Card>
          <div className="grid grid-cols-3 gap-3">
            {stats.map((s) => (
              <Card key={s.k} className="p-3">
                <span className={clsx("flex h-7 w-7 items-center justify-center rounded-md", s.tone)}>
                  <s.icon className="h-4 w-4" aria-hidden />
                </span>
                <p className="mt-2 text-xl leading-none font-semibold text-fjord-950">{s.v}</p>
                <p className="mt-1 text-[10px] leading-tight text-muted sm:text-[11px]">{s.k}</p>
              </Card>
            ))}
          </div>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="flex items-center gap-2 px-4 pt-3.5 pb-2 text-sm font-semibold text-fjord-950">
            {x.attention}
            <span className="rounded-full bg-sol-400 px-1.5 text-[10px] font-bold text-fjord-950">{x.att.length}</span>
          </p>
          {x.att.map((a, i) => {
            const Icon = attIcons[i] ?? Inbox;
            return (
              <div key={a.t} className="flex items-center gap-3 border-t border-fjord-900/[0.06] px-4 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sol-50 text-sol-600">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-fjord-950 sm:text-[13px]">{a.t}</p>
                  <p className="truncate text-[11px] text-muted">{a.d}</p>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-fjord-700">
                  {a.a} <ArrowRight className="h-3 w-3" aria-hidden />
                </span>
              </div>
            );
          })}
        </Card>
        <Card>
          <p className="px-4 pt-3.5 pb-1 text-sm font-semibold text-fjord-950">{x.ops}</p>
          <div className="grid grid-cols-2 gap-x-4 px-4 pb-2">
            {lists.map((l) => (
              <div key={l.title}>
                <p className="py-1.5 text-[11px] font-medium text-muted">{l.title}</p>
                {l.rows.map((r) => (
                  <div key={r.g} className="flex items-center gap-2 border-t border-fjord-900/[0.06] py-2">
                    <ChannelDot channel={r.ch} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-fjord-950">{guest(r.g)}</p>
                      <p className="truncate text-[11px] text-muted">
                        {r.u} · {l.label} {r.time}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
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
      <div className="mt-4 rounded-xl bg-white px-2 pt-3 ring-1 ring-fjord-900/[0.08] sm:px-4">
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
        {units.map((u, ui) => (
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
                  style={{ gridColumn: `${s.start + 1} / span ${s.len}`, animationDelay: `${250 + ui * 70 + s.start * 35}ms` }}
                  className={clsx(
                    "animate-bar-in mx-[3px] flex h-6 items-center gap-1.5 truncate rounded-lg px-1 text-left text-[8.5px] font-medium transition hover:brightness-95 sm:h-8 sm:px-1.5 sm:text-xs",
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

/** Tre ekstra samtaler på gjestens eget språk. Polaris AI svarer på samme språk. */
const moreThreads: { guest: string; unit: string; ch: Ch; msg: string; reply: string }[] = [
  {
    guest: "Chloe Martin",
    unit: "Alpine Chalet",
    ch: "airbnb",
    msg: "Hallo! Liegt nächste Woche genug Schnee zum Langlaufen?",
    reply: "Hallo Chloe! Ja, es liegt gut ein Meter Schnee, und die Loipe beginnt direkt hinter der Hütte. Gute Reise!",
  },
  {
    guest: "Liam O'Brien",
    unit: "City Studio 7",
    ch: "booking",
    msg: "Hej! Får vi ta med vår lilla hund? Hon är väldigt lugn.",
    reply: "Hej Liam! Ja, hundar är välkomna i City Studio 7. Det tillkommer 300 kr för extra städning. Välkomna!",
  },
  {
    guest: "Mia Hansen",
    unit: "Harbour Flat",
    ch: "direct",
    msg: "Tusind tak for et dejligt ophold! Vi kommer gerne igen.",
    reply: "Tak, Mia! Det var en fornøjelse at have jer. Vi glæder os til at se jer igen.",
  },
];
const threadTimes = ["12:49", "12:02", "10:37", "09:15", "08:40", "07:58"];

function InboxView({ guest }: { guest: (g: string) => string }) {
  const { t, locale } = useI18n();
  const m = t.mock;
  const x = mockText[locale];
  const [active, setActive] = useState(0);
  const [sent, setSent] = useState<number[]>([5]);
  const threads = [
    ...m.threads.map((th, i) => ({ ...threadMeta[i], guest: guest(threadMeta[i].guest), preview: th.preview, msg: th.msg, reply: th.reply })),
    ...moreThreads.map((th) => ({ ...th, preview: th.msg })),
  ];
  const th = threads[active];
  const isSent = sent.includes(active);
  const chName = (c: Ch) => (c === "airbnb" ? "Airbnb" : c === "booking" ? "Booking.com" : c === "vrbo" ? "Vrbo" : m.direct);
  return (
    <div className="grid h-full grid-cols-[42%_1fr] gap-4 lg:grid-cols-[320px_1fr]">
      <div className="min-w-0">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-display text-xl font-semibold text-fjord-950 sm:text-2xl">{m.nav[2]}</p>
          <p className="hidden rounded-lg bg-sand-100 p-0.5 text-[11px] sm:flex">
            <span className="rounded-md bg-white px-2 py-0.5 font-medium text-fjord-950 shadow-sm">
              {x.all} {threads.length}
            </span>
            <span className="px-2 py-0.5 text-muted">
              {x.unread} {threads.length - sent.length}
            </span>
          </p>
        </div>
        {threads.map((c, i) => (
          <button
            key={c.guest}
            type="button"
            onClick={() => setActive(i)}
            className={clsx(
              "flex w-full items-center gap-2.5 border-t border-fjord-900/[0.06] px-2 py-2 text-left transition-colors",
              active === i ? "bg-white" : "hover:bg-white/60",
            )}
          >
            <span className="relative hidden sm:block">
              <Avatar name={c.guest} i={i} />
              <ChannelDot channel={c.ch} className="absolute -right-1 -bottom-1 !h-4 !w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate text-xs font-semibold text-fjord-950 sm:text-[13px]">{c.guest}</span>
                <span className="ml-auto shrink-0 text-[10px] text-muted">{threadTimes[i]}</span>
                {!sent.includes(i) && <span className="h-2 w-2 shrink-0 rounded-full bg-fjord-600" />}
              </span>
              <span className="block truncate text-[11px] text-muted">
                {c.unit} · {chName(c.ch)}
              </span>
              <span className="block truncate text-[11px] text-ink/80">{c.preview}</span>
            </span>
          </button>
        ))}
      </div>
      <Card className="flex min-w-0 flex-col">
        <div className="flex items-center gap-3 border-b border-fjord-900/[0.06] px-4 py-3">
          <Avatar name={th.guest} i={active} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-fjord-950">{th.guest}</p>
            <p className="truncate text-[11px] text-muted">
              {th.unit} · {chName(th.ch)}
            </p>
          </div>
          {active === 0 && <span className="ml-auto rounded-md bg-sol-100 px-2 py-0.5 text-[11px] font-medium text-sol-600">{x.urgent}</span>}
        </div>
        <div className="flex flex-1 flex-col gap-3 p-4">
          <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-sand-100 px-3.5 py-2.5 text-xs leading-relaxed text-ink sm:text-[13px]">{th.msg}</p>
          {isSent ? (
            <>
              <p className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-fjord-800 px-3.5 py-2.5 text-xs leading-relaxed text-white sm:text-[13px]">{th.reply}</p>
              <p className="ml-auto flex items-center gap-1 text-[11px] text-fjord-600">
                <Check className="h-3 w-3" aria-hidden /> {m.sent}
              </p>
            </>
          ) : (
            <div className="mt-auto rounded-xl bg-sol-50 p-3.5 ring-1 ring-sol-200">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-sol-600">
                <Sparkles className="h-3.5 w-3.5" aria-hidden /> {m.losSuggests}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink sm:text-[13px]">{th.reply}</p>
              <button
                type="button"
                onClick={() => setSent((s) => [...s, active])}
                className="mt-2.5 rounded-lg bg-fjord-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-fjord-700"
              >
                {m.send}
              </button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

const basePrice = [1980, 2700, 1950, 2280, 2450, 3100, 1650];
/** Forslag fra Polaris AI for (enhet, dag): prosent opp eller ned. */
function suggestion(u: number, d: number): number {
  const k = (u * 5 + d * 3) % 11;
  return k === 0 ? 14 : k === 4 ? -12 : k === 7 ? 22 : 0;
}
const round50 = (n: number) => Math.round(n / 50) * 50;
const num = (n: number) => n.toLocaleString("nb-NO").replace(/ /g, " ");

function PricingView() {
  const { t, locale } = useI18n();
  const m = t.mock;
  const x = mockText[locale];
  const [applied, setApplied] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const cols = "grid-cols-[76px_repeat(13,minmax(0,1fr))] sm:grid-cols-[150px_repeat(13,minmax(0,1fr))]";
  return (
    <div>
      <ViewTitle
        right={
          <button
            type="button"
            onClick={() => setAll(true)}
            className="rounded-lg bg-fjord-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-fjord-700"
          >
            {all ? m.applied : x.useAll}
          </button>
        }
      >
        {x.priceTitle}
      </ViewTitle>
      <Tiles
        items={[
          { k: x.pOcc, v: "72 %" },
          { k: x.pFree, v: "69" },
          { k: x.pGaps, v: "17" },
        ]}
      />
      <Card className="mt-4 overflow-hidden">
        <div className="px-4 pt-3 pb-2">
          <p className="text-sm font-semibold text-fjord-950">{x.pGridTitle}</p>
          <p className="text-[11px] text-muted">
            {x.pHint} {m.pricingNote}
          </p>
        </div>
        <div className={clsx("grid border-t border-fjord-900/[0.06] bg-sand-50 text-[9px] text-muted sm:text-[11px]", cols)}>
          <div className="px-2 py-1.5 sm:px-4">{x.unit}</div>
          {m.days.map((d) => (
            <div key={d} className="py-1.5 text-center">
              {d}
            </div>
          ))}
        </div>
        {units.map((u, ui) => (
          <div key={u.name} className={clsx("grid items-center border-t border-fjord-900/[0.06]", cols)}>
            <p className="truncate px-2 text-[10px] font-medium text-fjord-950 sm:px-4 sm:text-[13px]">{u.name}</p>
            {m.days.map((d, di) => {
              const weekend = m.weekend.includes(di);
              const now = round50(basePrice[ui] * (weekend ? 1.2 : 1));
              const pct = suggestion(ui, di);
              const key = `${ui}-${di}`;
              const done = all || applied.includes(key);
              const next = round50(now * (1 + pct / 100));
              if (!pct)
                return (
                  <span key={d} className="m-[2px] rounded-md bg-sand-50 py-1.5 text-center text-[8px] text-ink/60 sm:m-[3px] sm:text-[11px]">
                    {num(now)}
                  </span>
                );
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setApplied((a) => [...a, key])}
                  className={clsx(
                    "m-[2px] rounded-md py-0.5 text-center text-[8px] leading-tight font-semibold sm:m-[3px] sm:text-[11px]",
                    done ? "bg-fjord-100 text-fjord-900" : pct > 0 ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-[#fdeceb] text-[#b8323a] ring-1 ring-[#f6c9c6]",
                  )}
                >
                  {num(next)}
                  <span className="block text-[7px] font-medium sm:text-[9px]">{done ? "✓" : `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct)} %`}</span>
                </button>
              );
            })}
          </div>
        ))}
      </Card>
    </div>
  );
}

type TaskType = "clean" | "fix" | "inspect" | "refill";
const taskTone: Record<TaskType, string> = {
  clean: "border-l-fjord-600 bg-fjord-50",
  fix: "border-l-sol-400 bg-sol-50",
  inspect: "border-l-[#7c6fd6] bg-[#f4f2fd]",
  refill: "border-l-emerald-500 bg-emerald-50",
};
/** Uka i oppgavetavla: [dag 0–6, enhet, type, tid]. */
const crew: { name: string; hours: string; tasks: [number, string, TaskType, string?][] }[] = [
  { name: "", hours: "5,5", tasks: [[1, "Harbour Flat", "clean", "11:00"], [3, "Garden Villa", "fix"], [5, "Old Town 12", "inspect"]] },
  { name: "Maria Costa", hours: "10,5", tasks: [[0, "Old Town 12", "clean", "11:00–14:00"], [2, "Alpine Chalet", "clean", "11:00–16:00"], [5, "Old Town 12", "clean", "11:00"], [6, "Canal Loft", "refill"]] },
  { name: "Ahmed Saleh", hours: "12", tasks: [[0, "Beach House", "clean", "11:00"], [1, "Beach House", "refill"], [3, "Beach House", "clean", "10:00"], [4, "Alpine Chalet", "fix"], [6, "Beach House", "clean", "11:00"]] },
  { name: "Sophie Klein", hours: "7", tasks: [[2, "City Studio 7", "clean", "12:00"], [4, "City Studio 7", "inspect"], [5, "City Studio 7", "clean", "11:00"]] },
  { name: "@company", hours: "9", tasks: [[0, "Canal Loft", "clean", "11:00–15:00"], [2, "Canal Loft", "clean", "11:00"], [3, "Harbour Flat", "clean", "11:00"], [6, "Garden Villa", "clean", "12:00"]] },
];

function CleaningView() {
  const { t, locale } = useI18n();
  const m = t.mock;
  const x = mockText[locale];
  const [done, setDone] = useState<string[]>(["1-0", "2-0"]);
  const days = m.days.slice(TODAY, TODAY + 7);
  const cols = "grid-cols-[84px_repeat(7,minmax(0,1fr))] sm:grid-cols-[170px_repeat(7,minmax(0,1fr))]";
  const total = crew.reduce((n, c) => n + c.tasks.length, 0);
  return (
    <div>
      <ViewTitle>{x.tasksTitle}</ViewTitle>
      <Tiles
        items={[
          { k: x.tOpen, v: String(total - done.length) },
          { k: x.tUnassigned, v: String(crew[0].tasks.length), warn: true },
          { k: x.tTight, v: "5", warn: true },
          { k: x.tHours, v: "44" },
        ]}
      />
      <Card className="mt-4 overflow-hidden">
        <div className={clsx("grid bg-sand-50 text-[9px] text-muted sm:text-[11px]", cols)}>
          <div className="px-2 py-2 sm:px-4">{x.person}</div>
          {days.map((d, i) => (
            <div key={d} className={clsx("border-l border-fjord-900/[0.06] py-2 text-center", i === 0 && "bg-tint font-semibold text-fjord-800")}>
              {d}
            </div>
          ))}
        </div>
        {crew.map((c, ci) => {
          const name = c.name === "" ? x.tUnassigned : c.name === "@company" ? "Sparkle Cleaning" : c.name;
          return (
            <div key={ci} className={clsx("grid border-t border-fjord-900/[0.06]", cols, ci === 0 && "bg-sol-50/50")}>
              <div className="flex items-center gap-2.5 px-2 py-2 sm:px-4">
                {ci > 0 && <Avatar name={name} i={ci} className="hidden sm:flex" />}
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-medium text-fjord-950 sm:text-[13px]">{name}</p>
                  <p className="truncate text-[8px] text-muted sm:text-[11px]">
                    {c.tasks.length} {x.tasksWord} · {c.hours} t
                  </p>
                </div>
              </div>
              {days.map((d, di) => (
                <div key={d} className={clsx("border-l border-fjord-900/[0.06] p-[3px] sm:p-1", di === 0 && "bg-tint/60")}>
                  {c.tasks
                    .map((task, ti) => ({ task, ti }))
                    .filter(({ task }) => task[0] === di)
                    .map(({ task, ti }) => {
                      const key = `${ci}-${ti}`;
                      const isDone = done.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setDone((s) => (isDone ? s.filter((k) => k !== key) : [...s, key]))}
                          className={clsx("block w-full rounded-md border-l-[3px] px-1 py-1 text-left sm:px-2", taskTone[task[2]], isDone && "opacity-60")}
                        >
                          <span className={clsx("flex items-center gap-1 truncate text-[8px] font-semibold text-fjord-950 sm:text-[11px]", isDone && "line-through")}>
                            {isDone && <Check className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden />}
                            <span className="truncate">{task[1]}</span>
                          </span>
                          <span className="block truncate text-[7px] text-muted sm:text-[10px]">
                            {x.types[task[2]]}
                            {task[3] ? ` · ${task[3]}` : ""}
                          </span>
                        </button>
                      );
                    })}
                </div>
              ))}
            </div>
          );
        })}
      </Card>
    </div>
  );
}

/** Rapport per eiendom: bookinger, netter, snittpris. Belegg og inntekt regnes ut. */
const report: [number, number, number][] = [
  [6, 22, 1980],
  [4, 19, 2700],
  [7, 21, 1950],
  [3, 17, 2280],
  [5, 23, 2450],
  [3, 18, 3100],
  [6, 20, 1650],
];

function ReportsView() {
  const { t, locale } = useI18n();
  const m = t.mock;
  const x = mockText[locale];
  const [hover, setHover] = useState(revenue.length - 2);
  const max = Math.max(...revenue);
  const tot = report.reduce((a, r) => ({ b: a.b + r[0], n: a.n + r[1], i: a.i + r[1] * r[2] }), { b: 0, n: 0, i: 0 });
  const pct = (n: number, of: number) => `${Math.round((n / of) * 100)} %`;
  return (
    <div>
      <ViewTitle
        right={
          <span className="flex items-center gap-1.5 rounded-lg bg-fjord-800 px-3.5 py-2 text-xs font-medium text-white">
            <Download className="h-3.5 w-3.5" aria-hidden /> {x.download}
          </span>
        }
      >
        {x.repTitle}
      </ViewTitle>
      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <Card className="p-4">
          <p className="text-sm font-semibold text-fjord-950">{m.reportsTitle}</p>
          <p className="mt-0.5 text-xs text-muted">
            {m.monthsLong[hover]}: <span className="font-semibold text-fjord-950">{kr(revenue[hover] * 1000)}</span>
          </p>
          <div className="mt-3 flex h-44 items-end gap-3 border-b border-fjord-900/10 px-1 sm:h-56">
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
                <span className={clsx("block w-full rounded-t-md", hover === i ? "bg-fjord-700" : "bg-fjord-200")} style={{ height: `${(v / max) * 100}%` }} />
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex gap-3 px-1">
            {m.monthsShort.map((s) => (
              <span key={s} className="flex-1 text-center text-[11px] text-muted">
                {s}
              </span>
            ))}
          </div>
        </Card>
        <Card className="overflow-hidden">
          <p className="px-4 pt-3.5 pb-2 text-sm font-semibold text-fjord-950">
            {x.perUnit} · {m.monthsLong[m.monthsLong.length - 1]}
          </p>
          <div className="grid grid-cols-[1.4fr_repeat(5,minmax(0,1fr))] gap-x-2 px-4 py-1.5 text-right text-[10px] text-muted sm:text-[11px]">
            <span className="text-left">{x.unit}</span>
            <span>{x.cols.bookings}</span>
            <span>{x.cols.nights}</span>
            <span>{x.cols.occ}</span>
            <span>{x.cols.adr}</span>
            <span>{x.cols.income}</span>
          </div>
          {units.map((u, i) => {
            const [b, n, adr] = report[i];
            return (
              <div key={u.name} className="grid grid-cols-[1.4fr_repeat(5,minmax(0,1fr))] gap-x-2 border-t border-fjord-900/[0.06] px-4 py-2 text-right text-[11px] text-ink sm:text-[13px]">
                <span className="truncate text-left font-medium text-fjord-950">{u.name}</span>
                <span>{b}</span>
                <span>{n}</span>
                <span>{pct(n, 28)}</span>
                <span>{kr(adr)}</span>
                <span>{kr(n * adr)}</span>
              </div>
            );
          })}
          <div className="grid grid-cols-[1.4fr_repeat(5,minmax(0,1fr))] gap-x-2 border-t border-fjord-900/15 px-4 py-2 text-right text-[11px] font-semibold text-fjord-950 sm:text-[13px]">
            <span className="text-left">{x.cols.total}</span>
            <span>{tot.b}</span>
            <span>{tot.n}</span>
            <span>{pct(tot.n, 28 * report.length)}</span>
            <span>{kr(Math.round(tot.i / tot.n))}</span>
            <span>{kr(tot.i)}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}

export type SnippetView = Exclude<View, "overview">;

/** Hvilket utsnitt av produktet som vises ved hver funksjon (i stedet for ikoner). */
export const featureSnippet: Record<string, { view: SnippetView; x?: number; y?: number }> = {
  kanalstyring: { view: "calendar" },
  kalender: { view: "calendar", x: 180 },
  direktebooking: { view: "calendar", x: 260, y: 40 },
  innboks: { view: "inbox" },
  ai: { view: "inbox", x: 300 },
  "dynamisk-prising": { view: "pricing" },
  betaling: { view: "reports" },
  rapporter: { view: "reports", y: 60 },
  "renhold-og-oppgaver": { view: "cleaning" },
  eierportal: { view: "reports", x: 200 },
  gjesteguide: { view: "inbox", y: 80 },
  smartlas: { view: "cleaning", x: 200 },
};

/**
 * Et lite, stillestående utsnitt av den ekte produktvisningen. Tegnes i full
 * bredde og skaleres ned, så det ser ut som et skjermklipp – ikke et ikon.
 */
export function ProductSnippet({ slug, className, scale = 0.42 }: { slug: string; className?: string; scale?: number }) {
  const s = featureSnippet[slug] ?? { view: "calendar" as SnippetView };
  const guest = (g: string) => g;
  const W = 980;
  return (
    <div aria-hidden className={clsx("pointer-events-none relative overflow-hidden bg-tint ring-1 ring-fjord-900/10 select-none", className)}>
      <div
        inert
        className="absolute top-0 left-0 origin-top-left p-7"
        style={{ width: W, transform: `scale(${scale}) translate(${-(s.x ?? 0)}px, ${-(s.y ?? 0)}px)` }}
      >
        {s.view === "calendar" && <CalendarView guest={guest} />}
        {s.view === "inbox" && <InboxView guest={guest} />}
        {s.view === "pricing" && <PricingView />}
        {s.view === "cleaning" && <CleaningView />}
        {s.view === "reports" && <ReportsView />}
      </div>
    </div>
  );
}
