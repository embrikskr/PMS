"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addDays, differenceInCalendarDays, format, isSameDay, parseISO, startOfDay } from "date-fns";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Lock, LockOpen, Plus, X, Filter, Tag, Percent, RotateCcw, Moon } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo, Tabs, Toggle, Avatar } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d, kr, num } from "@/lib/app/format";
import { useAppT } from "@/components/app/AppI18n";
import { calendarText } from "@/i18n/messages/app/calendar";
import { bookingsText, channelLabel } from "@/i18n/messages/app/bookings";
import type { Booking, Property } from "@/lib/app/types";
import type { CalendarDay } from "@/lib/data/types";
import { channelColor, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { bulkCalendarAction } from "./actions";
import { bulkResultText, planBulk, validateBulk, type BulkAction, type BulkSelection } from "./bulk";
import { MONTH_YEAR, currencyUnit, dateFmt, rangeOf } from "./fmt";

type Cell = { pid: string; day: Date };
/** Valgt område: fra ankeret til «hodet» (siste celle), på tvers av rader og datoer. */
type Selection = { anchor: Cell; head: Cell };
/** Lokal, optimistisk overstyring til serveren har svart. reset = tilbake til standard. */
type LocalDay = CalendarDay & { reset?: boolean };

const isoDay = (day: Date) => format(day, "yyyy-MM-dd");
const cellKey = (pid: string, date: string) => `${pid}|${date}`;

export default function Calendar() {
  const { guestFor, activeBookings, nightlyRate, properties, today, gaps, calendarDay, calendar } = useData();
  const { locale } = useAppT();
  const t = calendarText[locale];
  const df = dateFmt[locale];
  const [start, setStart] = useState(addDays(today, -3));
  const [span, setSpan] = useState<"14" | "30" | "60">("30");
  const [showPrices, setShowPrices] = useState(true);
  const [filter, setFilter] = useState("alle");
  const [openBooking, setOpenBooking] = useState<Booking | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [dragging, setDragging] = useState(false);
  const [local, setLocal] = useState<Record<string, LocalDay>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const lastPointer = useRef<string>("mouse");
  /** Teller nye valg, så panelets skjemafelt nullstilles for hvert nytt utvalg. */
  const [pickId, setPickId] = useState(0);

  const days = Number(span);
  const cell = days === 14 ? 92 : days === 30 ? 56 : 40;
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => addDays(start, i)), [start, days]);
  const holes = useMemo(() => gaps(60), [gaps]);
  const cities = ["alle", ...Array.from(new Set(properties.map((p) => p.region)))];
  const rows = useMemo(() => properties.filter((p) => filter === "alle" || p.region === filter), [properties, filter]);

  // Ferske data fra serveren erstatter de lokale, optimistiske verdiene.
  useEffect(() => setLocal({}), [calendar]);

  const dayState = (p: Property, day: Date) => {
    const o = local[cellKey(p.id, isoDay(day))];
    const saved = o?.reset ? undefined : calendarDay(p.id, day);
    const base = (day.getDay() === 5 || day.getDay() === 6) && p.weekendRate ? p.weekendRate : p.baseRate;
    return {
      price: o?.price ?? (o?.reset ? base : nightlyRate(p, day)),
      closed: o?.closed ?? !!saved?.closed,
      minStay: o?.minStay ?? saved?.minStay,
      changed: o?.price !== undefined,
    };
  };
  const isGap = (p: Property, day: Date) => holes.some((h) => h.propertyId === p.id && day >= h.start && day < addDays(h.start, h.nights));

  // Escape avbryter valget, og slipp av museknappen avslutter dra.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSelection(null);
      setOpenBooking(null);
      setDragging(false);
    };
    const onUp = () => setDragging(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  /** Utvalget som eiendommer (rader mellom anker og hode) og datointervall. */
  const picked = useMemo(() => {
    if (!selection) return null;
    const a = rows.findIndex((p) => p.id === selection.anchor.pid);
    const h = rows.findIndex((p) => p.id === selection.head.pid);
    if (a < 0 || h < 0) return null;
    const props = rows.slice(Math.min(a, h), Math.max(a, h) + 1);
    const from = selection.anchor.day <= selection.head.day ? selection.anchor.day : selection.head.day;
    const to = selection.anchor.day <= selection.head.day ? selection.head.day : selection.anchor.day;
    const sel: BulkSelection = { propertyIds: props.map((p) => p.id), from: isoDay(from), to: isoDay(to) };
    return { props, from, to, sel, ids: new Set(sel.propertyIds) };
  }, [selection, rows]);

  const isSelected = (p: Property, day: Date) => !!picked && picked.ids.has(p.id) && day >= picked.from && day <= picked.to;

  function select(next: Selection) {
    setOpenBooking(null);
    setNotice(null);
    setSelection(next);
  }
  function onCellDown(e: React.PointerEvent, c: Cell) {
    lastPointer.current = e.pointerType;
    // Berøring: dra ruller kalenderen. Der velges én natt med trykk, og området utvides i panelet.
    if (e.pointerType === "touch" || e.button !== 0) return;
    if (e.shiftKey && selection) select({ anchor: selection.anchor, head: c });
    else {
      select({ anchor: c, head: c });
      setPickId((n) => n + 1);
      setDragging(true);
    }
  }
  function onCellEnter(c: Cell) {
    if (dragging) setSelection((s) => (s ? { anchor: s.anchor, head: c } : s));
  }
  function onCellClick(e: React.MouseEvent, c: Cell) {
    // Mus håndteres i pointerdown. Her: berøring og tastatur (Enter/mellomrom).
    if (e.detail !== 0 && lastPointer.current !== "touch") return;
    if (e.shiftKey && selection) return select({ anchor: selection.anchor, head: c });
    select({ anchor: c, head: c });
    setPickId((n) => n + 1);
  }

  /** Lagrer handlingen for hele utvalget i ett kall. Optimistisk, med tilbakerulling ved feil. */
  const apply = useCallback(
    async (action: BulkAction) => {
      if (!picked || saving) return;
      const invalid = validateBulk(picked.sel, action, locale);
      if (invalid) return setNotice({ text: invalid, error: true });
      const plan = planBulk({ selection: picked.sel, action, properties, bookings: activeBookings, calendar });
      if (!plan.applied) return setNotice({ text: bulkResultText(0, plan.skippedBooked, locale), error: true });

      const keys = plan.cells.map((c) => cellKey(c.propertyId, c.date));
      const before = Object.fromEntries(keys.map((k) => [k, local[k]]));
      setLocal((s) => {
        const next = { ...s };
        for (const c of plan.cells) {
          const k = cellKey(c.propertyId, c.date);
          next[k] = c.patch === null ? { reset: true, closed: false } : { ...next[k], ...c.patch };
        }
        return next;
      });
      setSaving(true);
      setNotice(null);
      const r = await bulkCalendarAction(picked.sel, action).catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : t.saveFailed }));
      setSaving(false);
      if (!r.ok) {
        setLocal((s) => {
          const next = { ...s };
          for (const k of keys) {
            if (before[k]) next[k] = before[k];
            else delete next[k];
          }
          return next;
        });
        setNotice({ text: t.nothingChanged(r.error), error: true });
      } else {
        setNotice({ text: bulkResultText(r.applied, r.skippedBooked, locale) });
      }
    },
    [picked, saving, properties, activeBookings, calendar, local, locale, t],
  );

  const panelOpen = !!openBooking || (!!picked && !dragging);

  return (
    <div>
      <PageHeader
        title={t.title}
        translated
        actions={
          <>
            <Link href="/app/bookinger?ny=1"><Button variant="primary"><Plus className="h-4 w-4" />{t.newBooking}</Button></Link>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-sand-200 px-4 py-3">
          <div className="flex items-center gap-1">
            <Button size="sm" variant="secondary" onClick={() => setStart(addDays(start, -7))} aria-label={t.prevWeek}><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="secondary" onClick={() => setStart(addDays(today, -3))}>{t.today}</Button>
            <Button size="sm" variant="secondary" onClick={() => setStart(addDays(start, 7))} aria-label={t.nextWeek}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <span className="px-2 text-sm font-semibold capitalize">{d(start, MONTH_YEAR)}</span>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted">
              <Filter className="h-3.5 w-3.5" />
              <select value={filter} onChange={(e) => { setFilter(e.target.value); setSelection(null); }} className="rounded-lg bg-white px-2 py-1.5 text-xs ring-1 ring-sand-300">
                {cities.map((c) => <option key={c} value={c}>{c === "alle" ? t.allRegions : c}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs text-muted">
              <Toggle on={showPrices} onChange={setShowPrices} label={t.showPrices} /> {t.prices}
            </label>
            <Tabs value={span} onChange={setSpan} tabs={[{ id: "14", label: t.span14 }, { id: "30", label: t.span30 }, { id: "60", label: t.span60 }]} />
          </div>
        </div>

        <div className="relative overflow-x-auto">
          <div style={{ width: 220 + cell * days }} className="select-none">
            {/* header */}
            <div className="sticky top-0 z-20 flex border-b border-sand-200 bg-white">
              <div className="sticky left-0 z-30 w-[220px] shrink-0 border-r border-sand-200 bg-white px-4 py-2 text-xs font-medium text-muted">
                {t.properties(rows.length)}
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
                      <p className="truncate text-[11px] text-muted">{p.city} · {t.guestsShort(p.maxGuests)}</p>
                    </div>
                  </Link>
                  {dates.map((day) => {
                    const weekend = [5, 6].includes(day.getDay());
                    const gap = isGap(p, day);
                    const st = dayState(p, day);
                    const selected = isSelected(p, day);
                    const c = { pid: p.id, day };
                    return (
                      <button
                        key={+day}
                        onPointerDown={(e) => onCellDown(e, c)}
                        onPointerEnter={() => onCellEnter(c)}
                        onClick={(e) => onCellClick(e, c)}
                        aria-pressed={selected}
                        aria-label={`${p.name}, ${d(day, df.dmLong)}, ${st.closed ? t.closedWord : kr(Math.round(st.price))}`}
                        style={{ width: cell }}
                        className={clsx(
                          "relative h-[60px] shrink-0 border-r border-sand-100 text-[10px] tabular-nums transition-colors cursor-pointer",
                          !selected && "hover:bg-fjord-50",
                          weekend && !selected && "bg-sand-50/70",
                          st.closed && "bg-[repeating-linear-gradient(135deg,#ede7db_0_4px,transparent_4px_8px)]",
                          selected && "bg-fjord-100 shadow-[inset_0_0_0_1px_var(--color-fjord-400)]",
                        )}
                      >
                        {st.minStay !== undefined && cell >= 56 && !st.closed && (
                          <span className="absolute left-1 top-1 text-[9px] text-muted" title={t.minNightsTitle(st.minStay)}>{t.minShort(st.minStay)}</span>
                        )}
                        {showPrices && !st.closed && (
                          <span className={clsx("absolute bottom-1 left-1/2 -translate-x-1/2", st.changed ? "font-semibold text-fjord-600" : gap ? "font-semibold text-sol-600" : "text-muted/80")}>
                            {cell >= 56 ? num(Math.round(st.price)) : `${Math.round(st.price / 100) / 10}k`}
                          </span>
                        )}
                        {st.closed && <Lock className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 text-muted" />}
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
                        onClick={() => { setSelection(null); setNotice(null); setOpenBooking(b); }}
                        className={clsx(
                          "absolute top-2 z-[5] flex h-8 items-center gap-1.5 overflow-hidden rounded-lg border-l-[3px] px-1.5 text-left text-xs font-medium text-ink shadow-sm ring-1 ring-black/5 transition hover:brightness-95 cursor-pointer",
                          b.status === "forespørsel" && "opacity-70 outline-2 outline-dashed outline-sol-400",
                          openBooking?.id === b.id && "ring-2 ring-offset-1 ring-ink",
                          dragging && "pointer-events-none",
                        )}
                        style={{
                          left: left + clipLeft,
                          width: Math.max(18, width - clipLeft),
                          background: `color-mix(in srgb, ${channelColor[b.channel]} 14%, white)`,
                          borderLeftColor: channelColor[b.channel],
                        }}
                        title={`${g.name} · ${rangeOf(b.checkIn, b.checkOut, locale)} · ${channelLabel(b.channel, locale)}`}
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white ring-1 ring-black/5">
                          <ChannelIcon channel={b.channel} size={16} bare />
                        </span>
                        {width > 70 && <span className="truncate">{g.name}</span>}
                        {width > 150 && <span className="ml-auto shrink-0 text-[10px] text-muted">{t.guestsShort(b.adults + b.children)}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {rows.length === 0 && <p className="px-5 py-12 text-center text-sm text-muted">{t.empty}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-sand-200 px-4 py-3 text-xs text-muted">
          {(["airbnb", "booking", "vrbo", "expedia", "direct"] as const).map((c) => (
            <span key={c} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: channelColor[c] }} />{channelLabel(c, locale)}</span>
          ))}
          <span className="flex items-center gap-1.5"><span className="font-semibold text-sol-600">{num(1234)}</span>{t.legendGap}</span>
          <span className="flex items-center gap-1.5"><Lock className="h-3 w-3" />{t.legendClosed}</span>
          <span className="ml-auto hidden md:inline">{t.hint}</span>
        </div>
      </Card>

      {/* Sidepanel */}
      {panelOpen && (
        <div className="fixed inset-y-0 right-0 z-40 w-full max-w-sm overflow-y-auto border-l border-sand-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-sand-200 px-5 py-3">
            <p className="text-sm font-semibold">{openBooking ? t.panelBooking : t.panelSelection}</p>
            <button onClick={() => { setOpenBooking(null); setSelection(null); }} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={t.close}><X className="h-4 w-4" /></button>
          </div>
          {openBooking ? (
            <BookingPanel b={openBooking} />
          ) : picked ? (
            <SelectionPanel
              key={pickId}
              props={picked.props}
              from={picked.from}
              to={picked.to}
              rowsInView={rows}
              today={today}
              current={dayState(picked.props[0], picked.from)}
              counts={planBulk({ selection: picked.sel, action: { type: "block" }, properties, bookings: activeBookings, calendar })}
              saving={saving}
              notice={notice}
              onApply={apply}
              onRange={(from, to) => setSelection((s) => (s ? { anchor: { pid: s.anchor.pid, day: from }, head: { pid: s.head.pid, day: to } } : s))}
              onAllRows={() => rows.length && setSelection((s) => (s ? { anchor: { pid: rows[0].id, day: s.anchor.day }, head: { pid: rows[rows.length - 1].id, day: s.head.day } } : s))}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function BookingPanel({ b }: { b: Booking }) {
  const { guestFor, getProperty } = useData();
  const { locale } = useAppT();
  const t = calendarText[locale];
  const df = dateFmt[locale];
  const p = getProperty(b.propertyId);
  const g = guestFor(b);
  return (
    <div className="space-y-5 p-5">
      <Photo src={img(p.images[0], 700)} alt={p.name} className="h-36 w-full rounded-xl" />
      <div className="flex items-center gap-3">
        <Avatar name={g.name} color={g.avatar} size={40} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{g.flag} {g.name}</p>
          <p className="text-xs text-muted">{g.stays > 1 ? t.returning(g.stays) : t.firstStay}</p>
        </div>
        <ChannelIcon channel={b.channel} size={28} />
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">{t.checkIn}</dt><dd className="font-medium">{d(b.checkIn, df.wdm)}</dd></div>
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">{t.checkOut}</dt><dd className="font-medium">{d(b.checkOut, df.wdm)}</dd></div>
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">{t.guests}</dt><dd className="font-medium">{t.adults(b.adults, b.children)}</dd></div>
        <div className="rounded-xl bg-sand-50 p-3"><dt className="text-[11px] text-muted">{t.total}</dt><dd className="font-medium">{kr(b.total)}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <Badge tone={b.status === "forespørsel" ? "amber" : b.status === "innsjekket" ? "blue" : "green"}>{bookingsText[locale].status[b.status]}</Badge>
        <Badge tone={b.paid >= b.total ? "green" : "amber"}>{b.paid >= b.total ? t.paid : t.outstanding(kr(b.total - b.paid))}</Badge>
        <Badge>{b.code}</Badge>
      </div>
      {b.notes && <p className="rounded-xl bg-sol-50 p-3 text-sm text-sol-600">{b.notes}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/app/bookinger/${b.id}`}><Button variant="primary" className="w-full">{t.openBooking}</Button></Link>
        <Link href={`/app/innboks`}><Button className="w-full">{t.sendMessage}</Button></Link>
      </div>
    </div>
  );
}

function SelectionPanel({
  props,
  from,
  to,
  rowsInView,
  today,
  current,
  counts,
  saving,
  notice,
  onApply,
  onRange,
  onAllRows,
}: {
  props: Property[];
  from: Date;
  to: Date;
  rowsInView: Property[];
  today: Date;
  current: { price: number; closed: boolean; minStay?: number };
  counts: { applied: number; skippedBooked: number };
  saving: boolean;
  notice: { text: string; error?: boolean } | null;
  onApply: (a: BulkAction) => void;
  onRange: (from: Date, to: Date) => void;
  onAllRows: () => void;
}) {
  const { locale } = useAppT();
  const t = calendarText[locale];
  const df = dateFmt[locale];
  const single = props.length === 1 && isSameDay(from, to);
  const p = props[0];
  const [price, setPrice] = useState(single ? String(Math.round(current.price)) : "");
  const [pct, setPct] = useState("10");
  const [minStay, setMinStay] = useState(String(current.minStay ?? p.minNights ?? 1));
  const nights = differenceInCalendarDays(to, from) + 1;
  const label = isSameDay(from, to) ? d(from, df.wdmLong) : `${d(from, from.getMonth() === to.getMonth() ? df.day : df.dm)}–${d(to, df.dm)}`;
  const setDate = (which: "from" | "to", value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    const day = startOfDay(parseISO(value));
    if (which === "from") onRange(day, day > to ? day : to);
    else onRange(day < from ? day : from, day);
  };
  const field = "w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400";

  return (
    <div className="space-y-5 p-5">
      <div>
        <p className="font-semibold first-letter:uppercase">{label}, {props.length === 1 ? p.name : t.properties(props.length)}</p>
        <p className="mt-0.5 text-xs text-muted">
          {t.freeNights(counts.applied, nights * props.length)}
          {counts.skippedBooked > 0 && ` · ${t.skipped(counts.skippedBooked)}`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs font-medium text-muted">{t.from}</span>
          <input type="date" value={isoDay(from)} onChange={(e) => setDate("from", e.target.value)} className={clsx(field, "mt-1")} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-muted">{t.to}</span>
          <input type="date" value={isoDay(to)} onChange={(e) => setDate("to", e.target.value)} className={clsx(field, "mt-1")} />
        </label>
        {rowsInView.length > 1 && props.length < rowsInView.length && (
          <button onClick={onAllRows} className="col-span-2 text-left text-xs font-medium text-fjord-600 hover:underline cursor-pointer">
            {t.selectAll(rowsInView.length)}
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className={clsx("rounded-xl px-3 py-2 text-sm", notice.error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-800")}>{notice.text}</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button disabled={saving} onClick={() => onApply({ type: "block" })}><Lock className="h-4 w-4" />{t.block}</Button>
        <Button disabled={saving} onClick={() => onApply({ type: "open" })}><LockOpen className="h-4 w-4" />{t.open}</Button>
      </div>

      <form className="block" onSubmit={(e) => { e.preventDefault(); onApply({ type: "price", price: Number(price) }); }}>
        <label htmlFor="bulk-price" className="text-xs font-medium text-muted">{t.pricePerNight}</label>
        <div className="mt-1 flex gap-2">
          <div className="flex flex-1 items-center rounded-xl bg-white ring-1 ring-sand-300 focus-within:ring-fjord-400">
            <Tag className="ml-3 h-4 w-4 text-muted" />
            <input id="bulk-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} className="w-full bg-transparent px-2 py-2 text-sm outline-none" />
            <span className="pr-3 text-xs text-muted">{currencyUnit()}</span>
          </div>
          <Button type="submit" variant="primary" disabled={saving || !price}>{t.setPrice}</Button>
        </div>
      </form>

      <form className="block" onSubmit={(e) => { e.preventDefault(); onApply({ type: "adjust", percent: Number(pct.replace(",", ".")) }); }}>
        <label htmlFor="bulk-pct" className="text-xs font-medium text-muted">{t.adjustLabel}</label>
        <div className="mt-1 flex gap-2">
          <div className="flex flex-1 items-center rounded-xl bg-white ring-1 ring-sand-300 focus-within:ring-fjord-400">
            <Percent className="ml-3 h-4 w-4 text-muted" />
            <input id="bulk-pct" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d.,+-]/g, ""))} className="w-full bg-transparent px-2 py-2 text-sm outline-none" />
            <span className="pr-3 text-xs text-muted">%</span>
          </div>
          <Button type="submit" disabled={saving || !pct}>{t.adjust}</Button>
        </div>
      </form>

      <form className="block" onSubmit={(e) => { e.preventDefault(); onApply({ type: "minStay", nights: Number(minStay) }); }}>
        <label htmlFor="bulk-min" className="text-xs font-medium text-muted">{t.minStayLabel}</label>
        <div className="mt-1 flex gap-2">
          <div className="flex flex-1 items-center rounded-xl bg-white ring-1 ring-sand-300 focus-within:ring-fjord-400">
            <Moon className="ml-3 h-4 w-4 text-muted" />
            <input id="bulk-min" inputMode="numeric" value={minStay} onChange={(e) => setMinStay(e.target.value.replace(/\D/g, ""))} className="w-full bg-transparent px-2 py-2 text-sm outline-none" />
          </div>
          <Button type="submit" disabled={saving || !minStay}>{t.set}</Button>
        </div>
      </form>

      <button disabled={saving} onClick={() => onApply({ type: "reset" })} className="flex items-center gap-1.5 text-xs font-medium text-fjord-600 hover:underline disabled:opacity-50 cursor-pointer">
        <RotateCcw className="h-3.5 w-3.5" />{t.reset}
      </button>

      {single && (
        <Link href={`/app/bookinger?ny=1&p=${p.id}&fra=${isoDay(from)}`} className="block">
          <Button className="w-full"><Plus className="h-4 w-4" />{t.newBookingFrom}</Button>
        </Link>
      )}
      {from < today && <p className="text-xs text-muted">{t.pastNights}</p>}
    </div>
  );
}
