"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { addDays, differenceInCalendarDays, format, isSameDay } from "date-fns";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Lock, Plus, Sparkles, X, Filter, Tag } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo, Tabs, Toggle, Avatar } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d, kr, range } from "@/lib/app/format";
import type { Booking, Property } from "@/lib/app/types";
import { channelColor, channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { setCalendarAction } from "../actions";

type Sel = { kind: "booking"; booking: Booking } | { kind: "day"; property: Property; day: Date } | null;

export default function Calendar() {
  const { guestFor, activeBookings, nightlyRate, properties, today, gaps, calendarDay } = useData();
  const [start, setStart] = useState(addDays(today, -3));
  const [span, setSpan] = useState<"14" | "30" | "60">("30");
  const [showPrices, setShowPrices] = useState(true);
  const [filter, setFilter] = useState("alle");
  const [sel, setSel] = useState<Sel>(null);
  const [blocked, setBlocked] = useState<Record<string, boolean>>({});
  const [overrides, setOverrides] = useState<Record<string, number>>({});

  const days = Number(span);
  const cell = days === 14 ? 92 : days === 30 ? 56 : 40;
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => addDays(start, i)), [start, days]);
  const holes = useMemo(() => gaps(60), [gaps]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const cities = ["alle", ...Array.from(new Set(properties.map((p) => p.region)))];
  const rows = properties.filter((p) => filter === "alle" || p.region === filter);

  const key = (p: string, day: Date) => `${p}-${+day}`;
  const priceOf = (p: Property, day: Date) => overrides[key(p.id, day)] ?? nightlyRate(p, day);
  const isBlocked = (p: Property, day: Date) => blocked[key(p.id, day)] ?? !!calendarDay(p.id, day)?.closed;

  /** Lagrer endringen i kalenderen (og pusher til kanalene). Ruller tilbake ved feil. */
  async function saveDay(p: Property, day: Date, patch: { price?: number; closed?: boolean; minStay?: number }) {
    const k = key(p.id, day);
    setSaveError(null);
    if (patch.price !== undefined) setOverrides((s) => ({ ...s, [k]: patch.price! }));
    if (patch.closed !== undefined) setBlocked((s) => ({ ...s, [k]: patch.closed! }));
    const r = await setCalendarAction(p.id, [format(day, "yyyy-MM-dd")], patch);
    if (!r.ok) {
      setSaveError(r.error);
      const drop = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));
      setOverrides(drop);
      setBlocked(drop);
    }
  }
  const isGap = (p: Property, day: Date) => holes.some((h) => h.propertyId === p.id && day >= h.start && day < addDays(h.start, h.nights));

  return (
    <div>
      <PageHeader
        title="Multikalender"
        subtitle="Alle eiendommer og kanaler i én oversikt. Klikk på en booking eller en dag for å gjøre endringer."
        actions={
          <>
            <Link href="/app/bookinger?ny=1"><Button variant="primary"><Plus className="h-4 w-4" />Ny booking</Button></Link>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-sand-200 px-4 py-3">
          <div className="flex items-center gap-1">
            <Button size="sm" variant="secondary" onClick={() => setStart(addDays(start, -7))} aria-label="Forrige uke"><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="secondary" onClick={() => setStart(addDays(today, -3))}>I dag</Button>
            <Button size="sm" variant="secondary" onClick={() => setStart(addDays(start, 7))} aria-label="Neste uke"><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <span className="px-2 text-sm font-semibold capitalize">{d(start, "MMMM yyyy")}</span>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted">
              <Filter className="h-3.5 w-3.5" />
              <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg bg-white px-2 py-1.5 text-xs ring-1 ring-sand-300">
                {cities.map((c) => <option key={c} value={c}>{c === "alle" ? "Alle regioner" : c}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs text-muted">
              <Toggle on={showPrices} onChange={setShowPrices} label="Vis priser" /> Priser
            </label>
            <Tabs value={span} onChange={setSpan} tabs={[{ id: "14", label: "2 uker" }, { id: "30", label: "30 dager" }, { id: "60", label: "60 dager" }]} />
          </div>
        </div>

        <div className="relative overflow-x-auto">
          <div style={{ width: 220 + cell * days }}>
            {/* header */}
            <div className="sticky top-0 z-20 flex border-b border-sand-200 bg-white">
              <div className="sticky left-0 z-30 w-[220px] shrink-0 border-r border-sand-200 bg-white px-4 py-2 text-xs font-medium text-muted">
                {rows.length} eiendommer
              </div>
              {dates.map((day) => {
                const weekend = [5, 6].includes(day.getDay());
                const isToday = isSameDay(day, today);
                return (
                  <div key={+day} style={{ width: cell }} className={clsx("shrink-0 border-r border-sand-100 py-1.5 text-center", weekend && "bg-sand-50")}>
                    <div className="text-[10px] uppercase text-muted">{d(day, days === 60 ? "EEEEE" : "EEE")}</div>
                    <div className={clsx("mx-auto mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums", isToday ? "bg-fjord-800 text-white" : "text-ink")}>
                      {day.getDate()}
                    </div>
                  </div>
                );
              })}
            </div>

            {rows.map((p) => {
              const bs = activeBookings.filter(
                (b) => b.propertyId === p.id && b.checkOut > start && b.checkIn < addDays(start, days),
              );
              return (
                <div key={p.id} className="group relative flex border-b border-sand-100">
                  <Link href={`/app/eiendommer/${p.id}`} className="sticky left-0 z-10 flex w-[220px] shrink-0 items-center gap-3 border-r border-sand-200 bg-white px-4 py-2.5 hover:bg-sand-50">
                    <Photo src={img(p.images[0], 160)} alt="" className="h-10 w-10 rounded-lg" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="truncate text-[11px] text-muted">{p.city} · {p.maxGuests} gj.</p>
                    </div>
                  </Link>
                  {dates.map((day) => {
                    const k = key(p.id, day);
                    const weekend = [5, 6].includes(day.getDay());
                    const gap = isGap(p, day);
                    return (
                      <button
                        key={k}
                        onClick={() => setSel({ kind: "day", property: p, day })}
                        style={{ width: cell }}
                        className={clsx(
                          "relative h-[60px] shrink-0 border-r border-sand-100 text-[10px] tabular-nums transition hover:bg-fjord-50 cursor-pointer",
                          weekend && "bg-sand-50/70",
                          isBlocked(p, day) && "bg-[repeating-linear-gradient(135deg,#ede7db_0_4px,transparent_4px_8px)]",
                          sel?.kind === "day" && sel.property.id === p.id && isSameDay(sel.day, day) && "ring-2 ring-inset ring-fjord-500",
                        )}
                      >
                        {showPrices && !isBlocked(p, day) && (
                          <span className={clsx("absolute bottom-1 left-1/2 -translate-x-1/2", gap ? "font-semibold text-nordlys" : "text-muted/80", overrides[k] && "text-fjord-600 font-semibold")}>
                            {gap && <Sparkles className="mr-0.5 inline h-2.5 w-2.5" />}
                            {cell >= 56 ? Math.round(priceOf(p, day)).toLocaleString("nb-NO") : `${Math.round(priceOf(p, day) / 100) / 10}k`}
                          </span>
                        )}
                        {isBlocked(p, day) && <Lock className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 text-muted" />}
                      </button>
                    );
                  })}
                  {/* booking-barer */}
                  {bs.map((b) => {
                    const from = differenceInCalendarDays(b.checkIn, start);
                    const left = 220 + (from + 0.5) * cell + 2;
                    const width = b.nights * cell - 4;
                    const g = guestFor(b);
                    const clipLeft = left < 220 ? 220 - left : 0;
                    return (
                      <button
                        key={b.id}
                        onClick={() => setSel({ kind: "booking", booking: b })}
                        className={clsx(
                          "absolute top-2 z-[5] flex h-8 items-center gap-1.5 overflow-hidden rounded-lg border-l-[3px] px-1.5 text-left text-xs font-medium text-ink shadow-sm ring-1 ring-black/5 transition hover:brightness-95 cursor-pointer",
                          b.status === "forespørsel" && "opacity-70 outline-2 outline-dashed outline-sol-400",
                          sel?.kind === "booking" && sel.booking.id === b.id && "ring-2 ring-offset-1 ring-ink",
                        )}
                        style={{
                          left: left + clipLeft,
                          width: Math.max(18, width - clipLeft),
                          background: `color-mix(in srgb, ${channelColor[b.channel]} 14%, white)`,
                          borderLeftColor: channelColor[b.channel],
                        }}
                        title={`${g.name} · ${range(b.checkIn, b.checkOut)} · ${channelName(b.channel)}`}
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white ring-1 ring-black/5">
                          <ChannelIcon channel={b.channel} size={16} bare />
                        </span>
                        {width > 70 && <span className="truncate">{g.name}</span>}
                        {width > 150 && <span className="ml-auto shrink-0 text-[10px] text-muted">{b.adults + b.children} gj.</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-sand-200 px-4 py-3 text-xs text-muted">
          {(["airbnb", "booking", "vrbo", "expedia", "direct"] as const).map((c) => (
            <span key={c} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: channelColor[c] }} />{channelName(c)}</span>
          ))}
          <span className="flex items-center gap-1.5"><Sparkles className="h-3 w-3 text-nordlys" />AI-prisforslag på ledig hull</span>
          <span className="flex items-center gap-1.5"><Lock className="h-3 w-3" />Blokkert</span>
        </div>
      </Card>

      {/* Sidepanel */}
      {sel && (
        <div className="fixed inset-y-0 right-0 z-40 w-full max-w-sm overflow-y-auto border-l border-sand-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-sand-200 px-5 py-3">
            <p className="text-sm font-semibold">{sel.kind === "booking" ? "Booking" : "Dag"}</p>
            <button onClick={() => setSel(null)} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk"><X className="h-4 w-4" /></button>
          </div>
          {sel.kind === "booking" ? <BookingPanel b={sel.booking} /> : (
            <DayPanel
              p={sel.property}
              day={sel.day}
              price={priceOf(sel.property, sel.day)}
              gap={isGap(sel.property, sel.day)}
              blocked={isBlocked(sel.property, sel.day)}
              minStay={calendarDay(sel.property.id, sel.day)?.minStay ?? sel.property.minNights ?? 1}
              error={saveError}
              onBlock={(v) => saveDay(sel.property, sel.day, { closed: v })}
              onPrice={(v, minStay) => saveDay(sel.property, sel.day, minStay ? { price: v, minStay } : { price: v })}
              onMinStay={(v) => saveDay(sel.property, sel.day, { minStay: v })}
            />
          )}
        </div>
      )}
    </div>
  );
}

function BookingPanel({ b }: { b: Booking }) {
  const { guestFor, getProperty } = useData();
  const p = getProperty(b.propertyId);
  const g = guestFor(b);
  return (
    <div className="space-y-5 p-5">
      <Photo src={img(p.images[0], 700)} alt={p.name} className="h-36 w-full rounded-xl" />
      <div className="flex items-center gap-3">
        <Avatar name={g.name} color={g.avatar} size={40} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{g.flag} {g.name}</p>
          <p className="text-xs text-muted">{g.stays > 1 ? `Stamgjest · ${g.stays} opphold` : "Første opphold"}</p>
        </div>
        <ChannelIcon channel={b.channel} size={28} />
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">Innsjekk</dt><dd className="font-medium">{d(b.checkIn, "EEE d. MMM")}</dd></div>
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">Utsjekk</dt><dd className="font-medium">{d(b.checkOut, "EEE d. MMM")}</dd></div>
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">Gjester</dt><dd className="font-medium">{b.adults} voksne{b.children ? `, ${b.children} barn` : ""}</dd></div>
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">Totalt</dt><dd className="font-medium">{kr(b.total)}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <Badge tone={b.status === "forespørsel" ? "amber" : b.status === "innsjekket" ? "blue" : "green"}>{b.status}</Badge>
        <Badge tone={b.paid >= b.total ? "green" : "amber"}>{b.paid >= b.total ? "Betalt" : `Utestående ${kr(b.total - b.paid)}`}</Badge>
        <Badge>{b.code}</Badge>
      </div>
      {b.notes && <p className="rounded-xl bg-sol-50 p-3 text-sm text-sol-600">📝 {b.notes}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/app/bookinger/${b.id}`}><Button variant="primary" className="w-full">Åpne booking</Button></Link>
        <Link href={`/app/innboks`}><Button className="w-full">Send melding</Button></Link>
      </div>
    </div>
  );
}

function DayPanel({
  p,
  day,
  price,
  gap,
  blocked,
  minStay,
  error,
  onBlock,
  onPrice,
  onMinStay,
}: {
  p: Property;
  day: Date;
  price: number;
  gap: boolean;
  blocked: boolean;
  minStay: number;
  error: string | null;
  onBlock: (v: boolean) => void;
  onPrice: (v: number, minStay?: number) => void;
  onMinStay: (v: number) => void;
}) {
  const [val, setVal] = useState(String(price));
  const [ms, setMs] = useState(String(minStay));
  const suggested = Math.round((price * 0.85) / 50) * 50;
  return (
    <div className="space-y-5 p-5">
      <div className="flex items-center gap-3">
        <Photo src={img(p.images[0], 200)} alt="" className="h-12 w-12 rounded-xl" />
        <div>
          <p className="font-semibold">{p.name}</p>
          <p className="text-xs capitalize text-muted">{d(day, "EEEE d. MMMM")}</p>
        </div>
      </div>
      {gap && (
        <div className="rounded-xl bg-violet-50 p-4 ring-1 ring-violet-200">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-violet-800"><Sparkles className="h-4 w-4" />AI-forslag</p>
          <p className="mt-1 text-sm text-violet-900/80">
            Dette er et kort hull mellom to bookinger. Sammenlignbare {p.type.toLowerCase()}r i {p.city} er 12 % billigere disse datoene. Senk til {kr(suggested)} og tillat 1 natts opphold.
          </p>
          <Button size="sm" variant="ai" className="mt-3" onClick={() => { onPrice(suggested, 1); setVal(String(suggested)); setMs("1"); }}>Bruk {kr(suggested)}</Button>
        </div>
      )}
      <label className="block">
        <span className="text-xs font-medium text-muted">Pris for natten</span>
        <div className="mt-1 flex gap-2">
          <div className="flex flex-1 items-center rounded-xl bg-white ring-1 ring-sand-300 focus-within:ring-fjord-400">
            <Tag className="ml-3 h-4 w-4 text-muted" />
            <input value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, ""))} className="w-full bg-transparent px-2 py-2 text-sm outline-none" />
            <span className="pr-3 text-xs text-muted">kr</span>
          </div>
          <Button variant="primary" onClick={() => onPrice(Number(val))}>Lagre</Button>
        </div>
        <span className="mt-1 block text-[11px] text-muted">Minstepris {kr(p.minRate)} · Synkes til {p.channels.length} kanaler</span>
      </label>
      <label className="block">
        <span className="text-xs font-medium text-muted">Minimum antall netter fra denne datoen</span>
        <div className="mt-1 flex gap-2">
          <input value={ms} onChange={(e) => setMs(e.target.value.replace(/\D/g, ""))} className="w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
          <Button onClick={() => onMinStay(Math.max(1, Number(ms) || 1))}>Lagre</Button>
        </div>
      </label>
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <div className="flex items-center justify-between rounded-xl bg-sand-50 p-3">
        <div>
          <p className="text-sm font-medium">Blokker datoen</p>
          <p className="text-xs text-muted">Eget bruk, vedlikehold e.l.</p>
        </div>
        <Toggle on={blocked} onChange={onBlock} label="Blokker" />
      </div>
      <Link href={`/app/bookinger?ny=1&p=${p.id}&fra=${format(day, "yyyy-MM-dd")}`}><Button className="w-full"><Plus className="h-4 w-4" />Ny booking fra denne datoen</Button></Link>
      <div className="flex flex-wrap gap-1.5">
        {p.channels.map((c) => (
          <span key={c} className="flex items-center gap-1.5 rounded-full bg-sand-50 px-2 py-1 text-[11px] ring-1 ring-sand-200">
            <ChannelIcon channel={c} size={14} bare /> {channelName(c)}
          </span>
        ))}
      </div>
    </div>
  );
}
