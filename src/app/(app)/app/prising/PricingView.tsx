"use client";
import { useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import clsx from "clsx";
import { CalendarDays, Check, Plus, Trash2 } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Badge, Button, Card, CardHeader, PageHeader, Photo } from "@/components/app/ui";
import { AiLevel } from "@/components/app/AiLevel";
import { knownPeriods } from "@/lib/pricing/holidays";
import { SEMI_AUTO_MAX_CHANGE_PCT } from "@/lib/pricing/settings";
import type { PricingEvent } from "@/lib/pricing/events";
import { d, kr, num, pct as pctFmt } from "@/lib/app/format";
import { useAppT } from "@/components/app/AppI18n";
import { pricingText } from "@/i18n/messages/app/pricing";
import { dateFmt } from "../kalender/fmt";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import type { Property } from "@/lib/app/types";
import { savePricingMode } from "@/lib/app/pricing-client";
import { updateOrgSettingsAction } from "../actions";
import { addPricingEventAction, applyPricesAction, removePricingEventAction } from "./actions";
import { bookingPace, fetchPreview, smallChanges, usePricingSuggestions } from "./client";
import { pricingAreaText } from "@/i18n/messages/app/pricing-area";
import { savePricingRulesRemote } from "@/lib/app/pricing-client";
import type { PropertyPricingRules } from "@/lib/pricing/settings";
import type { AreaEvent } from "@/lib/pricing/market/area";
import { AreaCard } from "./AreaCard";
import { RulesCard, initialRules } from "./RulesCard";
import { PriceLogCard } from "./PriceLogCard";
import { RuleSet, effectiveRules, isMember, parseEntry, type PricingEntry } from "@/lib/pricing/rule-sets";
import { suggestBasePrice } from "@/lib/pricing/base-price";

type Rec = { current: number; rec: number; minStay?: number; booked: boolean; reasons: string[] };

const iso = (day: Date) => format(day, "yyyy-MM-dd");
const noon = (date: string) => new Date(`${date}T12:00:00`);
const span = (from: string, to: string, dm: string) => (from === to ? d(noon(from), dm) : `${d(noon(from), dm)} – ${d(noon(to), dm)}`);

export function PricingView({ initialEvents, eventsError }: { initialEvents: PricingEvent[]; eventsError: string | null }) {
  const data = useData();
  const { locale } = useAppT();
  const t = pricingText[locale];
  const ta = pricingAreaText[locale];
  const df = dateFmt[locale];
  const { nightlyRate, properties, today, occupancy, org, gaps, staysOn, bookings } = data;
  const savedAuto = (org.settings.pricing_autopilot ?? {}) as Record<string, boolean>;
  const [auto, setAutoState] = useState<Record<string, boolean>>(Object.fromEntries(properties.map((p) => [p.id, !!savedAuto[p.id]])));
  const [applied, setApplied] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [selected, setSelected] = useState(properties[0]?.id ?? "");
  const [events, setEvents] = useState<PricingEvent[]>(initialEvents);
  /** Økes etter at priser er brukt, så forslagene regnes ut på nytt fra de nye prisene. */
  const [refresh, setRefresh] = useState(0);
  // Prisregler: per eiendom (egne eller { setId, overrides }) og felles regelsett.
  const [entries, setEntries] = useState<Record<string, PricingEntry>>(() =>
    Object.fromEntries(
      Object.entries((org.settings.pricing_rules ?? {}) as Record<string, unknown>).flatMap(([id, raw]) => {
        const e = parseEntry(raw);
        return e ? [[id, e]] : [];
      }),
    ),
  );
  const [sets, setSets] = useState<RuleSet[]>(() =>
    ((org.settings.pricing_rule_sets ?? []) as unknown[]).flatMap((raw) => {
      const r = RuleSet.safeParse(raw);
      return r.success ? [r.data] : [];
    }),
  );
  /** Reglene som faktisk gjelder per eiendom (regelsett + unntak, eller egne). */
  const savedRules = useMemo(
    () => Object.fromEntries(properties.map((x) => [x.id, effectiveRules(entries[x.id], sets, initialRules(x, null))])) as Record<string, PropertyPricingRules>,
    [properties, entries, sets],
  );
  const memberCount = (setId: string) => properties.filter((x) => { const e = entries[x.id]; return isMember(e) && e.setId === setId; }).length;
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i)), [today]);
  const isBooked = (pid: string, day: Date) => staysOn(day).some((b) => b.propertyId === pid);
  const currentMinStay = (x: Property, day: Date) => data.calendarDay(x.id, day)?.minStay;
  const engine = usePricingSuggestions({ properties, today, days: 60, nightlyRate, isBooked, currentMinStay, events, bookings, locale, savedRules, refresh });
  const server = engine.data;
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  /** Forslag fra prismotoren. Uten svar fra motoren vises bare dagens pris: ingen lokal gjetting. */
  function recommend(pid: string, day: Date): Rec {
    const p = properties.find((x) => x.id === pid)!;
    const current = nightlyRate(p, day);
    const booked = isBooked(pid, day);
    const n = server[pid]?.byDate[iso(day)];
    if (!n || booked) return { current, rec: current, booked, reasons: [] };
    return { current, rec: n.price, minStay: n.minStay, booked: false, reasons: n.reasons };
  }

  if (!properties.length) {
    return (
      <div>
        <PageHeader title={t.title} translated />
        <Card className="p-8 text-center text-sm text-muted">{t.empty}</Card>
      </div>
    );
  }
  const p = properties.find((x) => x.id === selected) ?? properties[0];

  /** Lar AI se over regelprisene for valgt eiendom. Får bare de samme dataene som regelmotoren. */
  async function reviewWithAi() {
    setAiBusy(true);
    setAiNote(null);
    try {
      const res = await fetchPreview({ property: p, today, days: 60, nightlyRate, isBooked, currentMinStay, events, bookings, useAi: true, locale, saved: savedRules[p.id] ?? null });
      engine.setProperty(p.id, res);
      if (!res.aiUsed) setAiNote(t.aiNotSetUp);
      else if (!Object.values(res.byDate).some((n) => n.reasons.some((r) => r.startsWith("AI:")))) setAiNote(t.aiNoChanges);
    } catch {
      setAiNote(t.aiUnavailable);
    } finally {
      setAiBusy(false);
    }
  }

  function setAuto(id: string, on: boolean) {
    const next = { ...auto, [id]: on };
    setAutoState(next);
    void updateOrgSettingsAction({ pricing_autopilot: next })
      .then((r) => {
        if (!r.ok) {
          // Ikke lagret (f.eks. uten rettigheter): vis det, og sett bryteren tilbake.
          setAutoState((cur) => ({ ...cur, [id]: !on }));
          setNotice({ text: t.notSaved(r.error), error: true });
          return;
        }
        // Halvautomatisk kjøres av den daglige prisjobben på serveren (pricing_settings.mode = auto).
        void savePricingMode(id, on).catch(() => {});
        // Slått på: bruk de små endringene med en gang, akkurat som prisjobben gjør hver natt.
        if (on) void applySmall(id);
      })
      .catch(() => {
        setAutoState((cur) => ({ ...cur, [id]: !on }));
        setNotice({ text: t.noServer, error: true });
      });
  }

  /** Halvautomatisk: bruker forslag innenfor ±10 % (60 dager frem). Større endringer venter på verten. */
  async function applySmall(id: string, includeLarge = false) {
    const s = server[id];
    if (!s) return;
    const { small, large } = smallChanges(s.byDate, SEMI_AUTO_MAX_CHANGE_PCT);
    const use = includeLarge ? [...small, ...large] : small;
    if (use.length) {
      const pp = properties.find((x) => x.id === id)!;
      const res = await applyPricesAction(
        use.map((n) => ({ propertyId: id, date: n.date, price: n.price, minStay: n.minStay, oldPrice: n.currentPrice, oldMinStay: currentMinStay(pp, noon(n.date)) ?? pp.minNights ?? null, reasons: n.reasons })),
        includeLarge ? "manual" : "semi",
      );
      if (!res.ok) return setNotice({ text: t.noPricesChanged(res.error), error: true });
      setRefresh((x) => x + 1);
    }
    setNotice({ text: includeLarge ? t.nightsUpdated(use.length) : ta.semi.on(small.length, large.length) });
  }

  async function saveRules(id: string, next: PricingEntry, nextSets?: RuleSet[]): Promise<string | null> {
    const allEntries = { ...entries, [id]: next };
    const allSets = nextSets ?? sets;
    const r = await updateOrgSettingsAction(nextSets ? { pricing_rules: allEntries, pricing_rule_sets: allSets } : { pricing_rules: allEntries }).catch(() => null);
    if (!r) return t.noServer;
    if (!r.ok) return r.error;
    setEntries(allEntries);
    if (nextSets) setSets(allSets);
    // Samme regler i pricing_settings, som den daglige prisjobben leser (finnes ikke i demomodus).
    // Endres et regelsett, gjelder det alle eiendommene som følger det.
    const changedSet = nextSets ? new Set(allSets.filter((x) => !sets.some((o) => JSON.stringify(o) === JSON.stringify(x))).map((x) => x.id)) : new Set<string>();
    for (const x of properties) {
      const e = allEntries[x.id];
      if (x.id !== id && !(isMember(e) && changedSet.has(e.setId))) continue;
      void savePricingRulesRemote(x.id, effectiveRules(e, allSets, initialRules(x, null))).catch(() => {});
    }
    return null;
  }

  async function addAreaEvent(e: AreaEvent): Promise<boolean> {
    const res = await addPricingEventAction({ name: e.name.slice(0, 80), from: e.date, to: e.date, adjustPct: 15, propertyId: p.id });
    if (!res.ok) {
      setNotice({ text: res.error, error: true });
      return false;
    }
    setEvents((list) => [...list, res.data].sort((a, b) => a.from.localeCompare(b.from)));
    return true;
  }

  /** Skriver anbefalte priser for de neste 14 nettene til kalenderen (samme felt som kalenderen og bookingsiden leser). */
  async function apply(ids: string[]) {
    setBusy(ids.length > 1 ? "all" : ids[0]);
    setNotice(null);
    const items: { propertyId: string; date: string; price: number; minStay?: number; oldPrice: number; oldMinStay: number | null; reasons: string[] }[] = [];
    for (const id of ids) {
      const pp = properties.find((x) => x.id === id)!;
      for (const day of days) {
        const r = recommend(id, day);
        if (r.booked || (r.rec === r.current && !r.minStay)) continue;
        items.push({ propertyId: id, date: iso(day), price: r.rec, minStay: r.minStay, oldPrice: r.current, oldMinStay: currentMinStay(pp, day) ?? pp.minNights ?? null, reasons: r.reasons });
      }
    }
    if (!items.length) {
      setBusy(null);
      setNotice({ text: engine.loading ? t.stillLoading : t.nothingToApply });
      return;
    }
    const res = await applyPricesAction(items);
    setBusy(null);
    if (!res.ok) return setNotice({ text: t.noPricesChanged(res.error), error: true });
    setApplied((s) => ({ ...s, ...Object.fromEntries(ids.map((id) => [id, true])) }));
    setRefresh((x) => x + 1);
    setNotice({ text: t.nightsUpdated(res.data.nights) });
  }

  const chart = Array.from({ length: 60 }, (_, i) => {
    const day = addDays(today, i);
    const r = recommend(p.id, day);
    return { name: d(day, df.dm), current: r.current, rec: r.booked ? null : r.rec };
  });
  const freeNights30 = properties.reduce((sum, x) => sum + Array.from({ length: 30 }, (_, i) => addDays(today, i)).filter((day) => !isBooked(x.id, day)).length, 0);
  const pace = bookingPace(bookings, p.id, today);
  const why = Object.values(server[p.id]?.byDate ?? {})
    .filter((n) => n.changed)
    .slice(0, 8);
  const periods = knownPeriods(iso(today), 180, locale);
  const sel = server[p.id];
  const effP = savedRules[p.id];
  const baseHelp = suggestBasePrice({
    today: iso(today),
    stays: bookings
      .filter((b) => b.propertyId === p.id && b.status !== "avbestilt" && (b.kind ?? "reservation") === "reservation")
      .map((b) => ({ checkIn: iso(b.checkIn), checkOut: iso(b.checkOut), accommodation: b.accommodation })),
    targetOccupancyPct: effP.rules.occupancy.targetPct,
    area: sel?.area?.months.length ? { months: sel.area.months, ...effP.rules.area } : null,
  });
  const semiCounts = sel ? smallChanges(sel.byDate, SEMI_AUTO_MAX_CHANGE_PCT) : null;

  return (
    <div>
      <PageHeader
        title={t.title}
        translated
        actions={<Button variant="primary" disabled={!!busy || engine.loading} onClick={() => apply(properties.map((x) => x.id))}>{busy === "all" ? t.saving : t.applyAll}</Button>}
      />

      {notice && <div role="status" className={clsx("mb-4 rounded-xl px-4 py-3 text-sm ring-1", notice.error ? "bg-rose-50 text-rose-700 ring-rose-100" : "bg-fjord-50 text-fjord-900 ring-fjord-100")}>{notice.text}</div>}
      {engine.error && <div className="mb-4 rounded-xl bg-sol-50 px-4 py-3 text-sm text-sol-600 ring-1 ring-sol-200">{t.engineError(engine.error)}</div>}

      <p className="mb-4 rounded-xl bg-sand-50 px-4 py-3 text-xs leading-relaxed text-muted ring-1 ring-sand-200">{ta.channelsNote}</p>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-muted">{t.kpiOccupancy}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{pctFmt(occupancy(today, 30))}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{t.kpiFree}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{freeNights30}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{t.kpiGaps}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{gaps(30).length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{t.kpiSemi}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{Object.values(auto).filter(Boolean).length}/{properties.length}</p></Card>
      </div>

      <Card className="mb-6 overflow-hidden">
        <CardHeader title={t.tableTitle} subtitle={t.tableSub} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-xs">
            <thead>
              <tr className="border-y border-sand-200 bg-sand-50 text-muted">
                <th className="px-4 py-2 text-left font-medium">{t.thProperty}</th>
                <th className="px-2 py-2 font-medium" title={t.aiLevelTitle(SEMI_AUTO_MAX_CHANGE_PCT)}>{t.aiLevel}</th>
                {days.map((day) => <th key={+day} className="px-1 py-2 font-medium"><div className="capitalize">{d(day, "EEE")}</div><div>{day.getDate()}</div></th>)}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {properties.map((x) => (
                <tr key={x.id} className={clsx("border-b border-sand-100", p.id === x.id && "bg-fjord-50/50")}>
                  <td className="px-4 py-2">
                    <button onClick={() => setSelected(x.id)} className="flex items-center gap-2 text-left cursor-pointer">
                      <Photo src={img(x.images[0], 120)} alt="" className="h-8 w-8 rounded-md" />
                      <span className="font-medium text-sm">{x.nickname}</span>
                    </button>
                  </td>
                  <td className="px-2 text-center">
                    <AiLevel
                      size="sm"
                      semi={!!auto[x.id]}
                      onChange={(v) => setAuto(x.id, v)}
                      label={t.aiLevelFor(x.nickname)}
                      hints={{
                        draft: t.hintDraft,
                        semi: t.hintSemi(SEMI_AUTO_MAX_CHANGE_PCT),
                      }}
                    />
                  </td>
                  {days.map((day) => {
                    const r = recommend(x.id, day);
                    const diff = r.current ? (r.rec - r.current) / r.current : 0;
                    return (
                      <td key={+day} className="px-0.5 py-1.5">
                        <div
                          className={clsx(
                            "rounded-lg px-1 py-1.5 text-center tabular-nums",
                            r.booked ? "bg-sand-100 text-muted line-through decoration-sand-300" : diff > 0.03 ? "bg-emerald-50 text-emerald-800" : diff < -0.03 ? "bg-rose-50 text-rose-700" : "bg-white ring-1 ring-sand-200",
                          )}
                          title={r.booked ? t.booked : [t.now(kr(r.current)), r.rec !== r.current ? t.suggestion(kr(r.rec)) : "", ...r.reasons].filter(Boolean).join("\n")}
                        >
                          <div className="font-semibold">{num(Math.round(r.current))}</div>
                          {!r.booked && Math.abs(diff) > 0.03 && (
                            <div className="text-[9px]">{diff > 0 ? "▲" : "▼"} {Math.round(Math.abs(diff) * 100)} %</div>
                          )}
                          {!r.booked && r.minStay != null && <div className="text-[9px] font-medium text-fjord-700">{ta.minNights(r.minStay)}</div>}
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-3">
                    {applied[x.id] ? <Badge tone="green"><Check className="h-3 w-3" />{t.saved}</Badge> : <Button size="sm" disabled={!!busy || engine.loading} onClick={() => apply([x.id])}>{busy === x.id ? "…" : t.apply}</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={t.chartTitle(p.name)} subtitle={t.chartSub} />
            <div className="h-72 px-2 pb-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chart} margin={{ left: 8, right: 16 }}>
                  <CartesianGrid vertical={false} stroke="#ede7db" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} interval={6} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                  <YAxis tickLine={false} axisLine={false} width={50} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                  <Tooltip formatter={(v) => kr(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 }} />
                  <Line type="stepAfter" dataKey="current" name={t.current} stroke="#ddd3c1" strokeWidth={2} dot={false} />
                  <Line type="stepAfter" dataKey="rec" name={t.recommended} stroke="#22426d" strokeWidth={2.5} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <RulesCard
            property={p}
            entry={entries[p.id]}
            sets={sets}
            effective={savedRules[p.id]}
            memberCount={memberCount}
            baseHelp={baseHelp}
            areaName={sel?.area?.region?.name ?? null}
            onSave={(next, nextSets) => saveRules(p.id, next, nextSets)}
          />

          <PriceLogCard properties={properties} selected={p.id} refresh={refresh} />

          <EventsCard
            events={events}
            properties={properties.map((x) => ({ id: x.id, name: x.nickname || x.name }))}
            loadError={eventsError}
            minDate={iso(today)}
            onAdd={(e) => setEvents((list) => [...list, e].sort((a, b) => a.from.localeCompare(b.from)))}
            onRemove={(id) => setEvents((list) => list.filter((e) => e.id !== id))}
          />
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-sm font-semibold text-ink">{t.whyTitle}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {ta.why}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-sand-50 p-3"><dt className="text-muted">{t.kpiOccupancy}</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{pctFmt(sel ? sel.occupancyPct : occupancy(today, 30, p.id))}</dd></div>
              <div className="rounded-xl bg-sand-50 p-3"><dt className="text-muted">{t.newBookings30}</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{pace.last30} <span className="font-normal text-muted">{t.previous30(pace.previous30)}</span></dd></div>
            </dl>
            {sel?.aiUsed && sel.summary && <p className="mt-3 rounded-xl bg-fjord-50 p-3 text-sm text-fjord-900">{sel.summary}</p>}
            {engine.loading && !sel ? (
              <p className="mt-3 text-xs text-muted">{t.computing}</p>
            ) : why.length === 0 ? (
              <p className="mt-3 text-xs text-muted">{t.noChangesFor(p.nickname)}</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {why.map((n) => (
                  <li key={n.date} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="font-medium capitalize text-ink">{d(noon(n.date), df.wdm)}</span>
                      <span className="block text-muted">{n.reasons.join(" · ")}</span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="block font-semibold">{kr(n.price)}</span>
                      {n.price !== n.currentPrice && <span className="text-muted line-through">{kr(n.currentPrice)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {aiNote && <p className="mt-3 text-xs text-muted">{aiNote}</p>}
            <Button size="sm" className="mt-4" disabled={aiBusy || engine.loading} onClick={reviewWithAi}>
              {aiBusy ? t.reviewing : t.reviewWithAi}
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">{ta.semi.title}: {p.nickname}</p>
              <AiLevel size="sm" semi={!!auto[p.id]} onChange={(v) => setAuto(p.id, v)} label={t.aiLevelFor(p.nickname)} hints={{ draft: t.hintDraft, semi: t.hintSemi(SEMI_AUTO_MAX_CHANGE_PCT) }} />
            </div>
            <p className="mt-2 text-sm text-muted">{auto[p.id] ? (semiCounts ? ta.semi.statusOn(semiCounts.small.length, semiCounts.large.length) : t.computing) : ta.semi.statusOff}</p>
            {auto[p.id] && semiCounts && semiCounts.large.length > 0 && (
              <Button size="sm" className="mt-3" onClick={() => applySmall(p.id, true)}>{ta.semi.applyLarge}</Button>
            )}
          </Card>

          <AreaCard area={sel?.area} city={p.city} country={p.country} rules={(savedRules[p.id] ?? initialRules(p, null)).rules} today={today} loading={engine.loading} onAddEvent={addAreaEvent} />

          <Card>
            <CardHeader title={t.periodsTitle} subtitle={t.periodsSub} icon={<CalendarDays className="h-4 w-4 text-fjord-500" />} />
            <ul className="space-y-2 px-5 pb-5">
              {periods.map((e) => (
                <li key={`${e.kind}-${e.name}-${e.from}`} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm">
                  <div className="min-w-0 flex-1"><p className="font-medium">{e.name}</p><p className="text-xs text-muted">{span(e.from, e.to, df.dm)}</p></div>
                  <Badge tone={e.kind === "helligdag" ? "fjord" : "neutral"}>{e.kind === "helligdag" ? t.holiday : t.schoolHoliday}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function EventsCard({
  events,
  properties,
  loadError,
  minDate,
  onAdd,
  onRemove,
}: {
  events: PricingEvent[];
  properties: { id: string; name: string }[];
  loadError: string | null;
  minDate: string;
  onAdd: (e: PricingEvent) => void;
  onRemove: (id: string) => void;
}) {
  const { locale } = useAppT();
  const t = pricingText[locale].events;
  const df = dateFmt[locale];
  const [name, setName] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pct, setPct] = useState("20");
  const [propertyId, setPropertyId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(loadError);
  const field = "mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400";

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const adjustPct = Number(pct.replace(",", "."));
    if (!name.trim() || !from || !Number.isFinite(adjustPct)) return setError(t.fillIn);
    setBusy(true);
    const res = await addPricingEventAction({ name, from, to: to || from, adjustPct, propertyId: propertyId || null });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onAdd(res.data);
    setName("");
    setFrom("");
    setTo("");
  }
  async function remove(id: string) {
    setError(null);
    const res = await removePricingEventAction(id);
    if (!res.ok) return setError(res.error);
    onRemove(id);
  }
  const propName = (id: string | null) => (id ? (properties.find((p) => p.id === id)?.name ?? t.oneProperty) : t.allProperties);

  return (
    <Card>
      <CardHeader title={t.title} subtitle={t.sub} />
      <div className="px-5 pb-5">
        {events.length === 0 ? (
          <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">{t.none}</p>
        ) : (
          <ul className="space-y-2">
            {events.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{e.name}</p><p className="text-xs text-muted">{span(e.from, e.to, df.dm)} · {propName(e.propertyId)}</p></div>
                <Badge tone={e.adjustPct >= 0 ? "green" : "amber"}>{e.adjustPct > 0 ? "+" : ""}{e.adjustPct} %</Badge>
                <button onClick={() => remove(e.id)} className="rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-rose-700 cursor-pointer" aria-label={t.remove(e.name)}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-6">
          <label className="block text-xs font-medium text-muted sm:col-span-3">{t.name}
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={t.namePh} className={field} />
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-3">{t.applies}
            <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className={field}>
              <option value="">{t.allProperties}</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-2">{t.from}
            <input type="date" value={from} min={minDate} onChange={(e) => setFrom(e.target.value)} className={field} />
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-2">{t.to}
            <input type="date" value={to} min={from || minDate} onChange={(e) => setTo(e.target.value)} className={field} />
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-2">{t.adjustPct}
            <input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d.,+-]/g, ""))} className={field} />
          </label>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-6">{error}</p>}
          <div className="sm:col-span-6"><Button type="submit" disabled={busy}><Plus className="h-4 w-4" />{busy ? pricingText[locale].saving : t.add}</Button></div>
        </form>
      </div>
    </Card>
  );
}
