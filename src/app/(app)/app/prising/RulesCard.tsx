"use client";
/**
 * Prisregler per eiendom: grunnpris (med hjelp fra egne tall og SSB), grenser, rabatter, minimum netter,
 * områdets sesong og hvor mye AI-en får justere. Eiendommen kan følge et felles regelsett;
 * felt som avviker fra settet lagres som unntak for eiendommen.
 */
import { useEffect, useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button, Card, CardHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { pricingAreaText } from "@/i18n/messages/app/pricing-area";
import { kr } from "@/lib/app/format";
import type { BasePriceHelp } from "@/lib/pricing/base-price";
import { REGION_OPTIONS, regionFor, regionName } from "@/lib/pricing/market/regions";
import { diffOverrides, isMember, newSetId, overrideKeys, ruleSetFrom, type PricingEntry, type RuleSet } from "@/lib/pricing/rule-sets";
import { PricingRules, type PropertyPricingRules } from "@/lib/pricing/settings";
import type { Property } from "@/lib/app/types";
import { defaultRulesFor } from "./client";
import { SeasonRules, fromSeasonForm, toSeasonForm, type SeasonForm } from "./SeasonRules";
import { pricingMarketText } from "@/i18n/messages/app/pricing-market";

type Form = {
  basePrice: string;
  minPrice: string;
  maxPrice: string;
  weekend: string;
  lastMinuteDays: string;
  lastMinutePct: string;
  gapPct: string;
  maxChange: string;
  areaOn: boolean;
  areaStrength: string;
  areaMax: string;
  areaRegion: string;
  useAi: boolean;
  aiMax: string;
  msOn: boolean;
  msHigh: string;
  msWeekend: string;
  msLastDays: string;
  msLast: string;
  season: SeasonForm;
};

/** Standardreglene for en eiendom som ikke har lagret noe. */
export function initialRules(p: Property, saved: PropertyPricingRules | null | undefined): PropertyPricingRules {
  return saved ?? { minPrice: p.minRate || null, maxPrice: null, useAi: true, rules: PricingRules.parse(defaultRulesFor(p) ?? {}) };
}

function toForm(p: Property, s: PropertyPricingRules): Form {
  const r = s.rules;
  return {
    basePrice: String(r.basePrice ?? p.baseRate),
    minPrice: s.minPrice ? String(s.minPrice) : "",
    maxPrice: s.maxPrice ? String(s.maxPrice) : "",
    weekend: String(r.weekendUpliftPct),
    lastMinuteDays: String(r.lastMinute.days),
    lastMinutePct: String(r.lastMinute.discountPct),
    gapPct: String(r.orphanGaps.discountPct),
    maxChange: String(r.maxChangePct),
    areaOn: r.area.enabled,
    areaStrength: String(r.area.strengthPct),
    areaMax: String(r.area.maxAdjustPct),
    areaRegion: r.areaRegion ?? "",
    useAi: s.useAi ?? true,
    aiMax: String(r.aiMaxAdjustPct),
    msOn: r.minStay.enabled,
    msHigh: String(r.minStay.highSeasonNights),
    msWeekend: String(r.minStay.weekendNights),
    msLastDays: String(r.minStay.lastMinuteDays),
    msLast: String(r.minStay.lastMinuteNights),
    season: toSeasonForm(r),
  };
}

const n = (v: string) => Number(v.replace(",", ".").replace(/\s/g, ""));

/** Skjemaet som fulle regler. Grunnprisen lagres bare når den avviker fra eiendommens grunnpris. */
function fromForm(p: Property, f: Form, start: PropertyPricingRules): { ok: true; value: PropertyPricingRules } | { ok: false; error: string } {
  const base = n(f.basePrice);
  const parsed = PricingRules.safeParse({
    ...start.rules,
    ...fromSeasonForm(f.season),
    basePrice: base > 0 && base !== p.baseRate ? base : undefined,
    weekendUpliftPct: n(f.weekend),
    lastMinute: { days: Math.round(n(f.lastMinuteDays)), discountPct: n(f.lastMinutePct) },
    orphanGaps: { ...start.rules.orphanGaps, discountPct: n(f.gapPct) },
    maxChangePct: n(f.maxChange),
    area: { enabled: f.areaOn, strengthPct: n(f.areaStrength), maxAdjustPct: n(f.areaMax) },
    areaRegion: f.areaRegion || undefined,
    aiMaxAdjustPct: n(f.aiMax),
    minStay: {
      ...start.rules.minStay,
      enabled: f.msOn,
      highSeasonNights: Math.round(n(f.msHigh)),
      weekendNights: Math.round(n(f.msWeekend)),
      lastMinuteDays: Math.round(n(f.msLastDays)),
      lastMinuteNights: Math.round(n(f.msLast)),
    },
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "?" };
  return {
    ok: true,
    value: { minPrice: f.minPrice ? n(f.minPrice) : null, maxPrice: f.maxPrice ? n(f.maxPrice) : null, useAi: f.useAi, rules: parsed.data },
  };
}

/** Hvilke regelnøkler hvert skjemafelt hører til (for unntak-merket). */
const FIELD_KEY: Partial<Record<keyof Form, string>> = {
  minPrice: "minPrice",
  maxPrice: "maxPrice",
  weekend: "weekendUpliftPct",
  lastMinuteDays: "lastMinute",
  lastMinutePct: "lastMinute",
  gapPct: "orphanGaps",
  maxChange: "maxChangePct",
  areaOn: "area",
  areaStrength: "area",
  areaMax: "area",
  areaRegion: "areaRegion",
  useAi: "useAi",
  aiMax: "aiMaxAdjustPct",
  msOn: "minStay",
  msHigh: "minStay",
  msWeekend: "minStay",
  msLastDays: "minStay",
  msLast: "minStay",
};

export function RulesCard({
  property: p,
  entry,
  sets,
  effective,
  memberCount,
  baseHelp,
  areaName,
  onSave,
}: {
  property: Property;
  entry: PricingEntry | null | undefined;
  sets: RuleSet[];
  effective: PropertyPricingRules;
  memberCount: (setId: string) => number;
  baseHelp: BasePriceHelp | null;
  areaName: string | null;
  /** Lagrer eiendommens oppføring (og eventuelt nye regelsett). Svarer med feilmelding eller null. */
  onSave: (entry: PricingEntry, sets?: RuleSet[]) => Promise<string | null>;
}) {
  const { locale } = useAppT();
  const t = pricingAreaText[locale].rules;
  const [f, setF] = useState<Form>(() => toForm(p, effective));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [newName, setNewName] = useState<string | null>(null);
  const member = isMember(entry) ? sets.find((s) => s.id === entry.setId) ?? null : null;
  // Bytt skjema når verten velger en annen eiendom eller et annet regelsett.
  const effKey = JSON.stringify(effective);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setF(toForm(p, effective)); }, [p.id, effKey]);
  useEffect(() => { setMsg(null); setNewName(null); }, [p.id]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const full = useMemo(() => fromForm(p, f, effective), [p, f, effective]);
  const exceptions = useMemo(() => (member && full.ok ? overrideKeys(diffOverrides(member, full.value)) : new Set<string>()), [member, full]);
  const autoRegion = regionName(regionFor({ city: p.city, country: p.country }));
  const field = "mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400 tabular-nums disabled:opacity-50";
  const isExc = (k: keyof Form) => !!FIELD_KEY[k] && exceptions.has(FIELD_KEY[k]!);
  // Vanlig funksjon, ikke komponent: en komponent definert her ville montert feltene på nytt ved hvert tastetrykk.
  const lab = (k: keyof Form, text: string, children: React.ReactNode) => (
    <label className="block text-xs font-medium text-muted">
      <span className="flex items-center gap-1.5">{text}{isExc(k) && <span className="rounded-full bg-sol-50 px-1.5 text-[10px] font-semibold text-sol-600 ring-1 ring-sol-200">{t.exception}</span>}</span>
      {children}
    </label>
  );

  async function save(next: PricingEntry, nextSets?: RuleSet[], ok?: string) {
    setBusy(true);
    setMsg(null);
    const err = await onSave(next, nextSets);
    setBusy(false);
    setMsg(err ? { text: err, error: true } : { text: ok ?? t.saved });
    return !err;
  }

  function validated(): PropertyPricingRules | null {
    if (!full.ok) {
      setMsg({ text: full.error, error: true });
      return null;
    }
    const v = full.value;
    if (v.rules.seasons.some((s) => !s.name)) {
      setMsg({ text: pricingMarketText[locale].rules.needName, error: true });
      return null;
    }
    if (v.minPrice != null && v.maxPrice != null && v.minPrice > v.maxPrice) {
      setMsg({ text: t.minOverMax, error: true });
      return null;
    }
    return v;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const v = validated();
    if (!v) return;
    if (member) await save({ setId: member.id, overrides: diffOverrides(member, v) });
    else await save(v);
  }

  async function updateSet() {
    const v = validated();
    if (!v || !member) return;
    const updated = { ...ruleSetFrom(member.id, member.name, v) };
    await save({ setId: member.id, overrides: diffOverrides(updated, v) }, sets.map((s) => (s.id === member.id ? updated : s)), t.setSaved(member.name));
  }

  async function createSet() {
    const v = validated();
    const name = (newName ?? "").trim();
    if (!v || !name) return;
    const created = ruleSetFrom(newSetId(name, sets.map((s) => s.id)), name.slice(0, 60), v);
    if (await save({ setId: created.id, overrides: diffOverrides(created, v) }, [...sets, created], t.setSaved(name))) setNewName(null);
  }

  async function follow(value: string) {
    const v = full.ok ? full.value : effective;
    if (value === "") {
      await save(v, undefined, t.left);
      return;
    }
    const target = sets.find((s) => s.id === value);
    if (!target) return;
    // Kronebeløpene (grunnpris, minste- og makspris) følger eiendommen; alt annet tas fra settet.
    await save(
      { setId: target.id, overrides: { minPrice: v.minPrice ?? null, maxPrice: v.maxPrice ?? null, rules: v.rules.basePrice != null ? { basePrice: v.rules.basePrice } : {} } },
      undefined,
      t.joined(target.name),
    );
  }

  return (
    <Card>
      <CardHeader title={t.title} subtitle={t.sub(p.nickname || p.name)} icon={<SlidersHorizontal className="h-4 w-4 text-fjord-500" />} />
      <form onSubmit={onSubmit} className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3">
        <label className="col-span-2 block text-xs font-medium text-muted sm:col-span-3">{t.follows}
          <select value={member?.id ?? ""} disabled={busy} onChange={(e) => void follow(e.target.value)} className={field}>
            <option value="">{t.ownRules}</option>
            {sets.map((s) => <option key={s.id} value={s.id}>{t.setOption(s.name, memberCount(s.id))}</option>)}
          </select>
        </label>
        {member && <p className="col-span-2 -mt-1 text-xs text-muted sm:col-span-3">{t.exceptionsNote(exceptions.size)}</p>}

        {lab("basePrice", t.basePrice, <input inputMode="numeric" value={f.basePrice} onChange={(e) => set("basePrice", e.target.value)} className={field} />)}
        {lab("minPrice", t.minPrice, <input inputMode="numeric" value={f.minPrice} placeholder={t.none} onChange={(e) => set("minPrice", e.target.value)} className={field} />)}
        {lab("maxPrice", t.maxPrice, <input inputMode="numeric" value={f.maxPrice} placeholder={t.none} onChange={(e) => set("maxPrice", e.target.value)} className={field} />)}

        {baseHelp && (
          <div className="col-span-2 rounded-xl bg-fjord-50 p-3 text-xs text-fjord-900 ring-1 ring-fjord-100 sm:col-span-3">
            <p className="font-semibold">{t.baseHelp.title}</p>
            {baseHelp.suggested != null ? (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{t.baseHelp.suggest(kr(baseHelp.suggested))}</p>
                  <p className="mt-0.5 leading-relaxed">{t.baseHelp.why(kr(baseHelp.neutralAdr ?? 0), baseHelp.nights, baseHelp.occupancyPct, baseHelp.targetPct, baseHelp.occupancyAdjustPct)}</p>
                </div>
                <Button type="button" size="sm" onClick={() => set("basePrice", String(baseHelp.suggested))}>{t.baseHelp.use}</Button>
              </div>
            ) : (
              <p className="mt-1">{t.baseHelp.tooLittle(baseHelp.nights, baseHelp.minNightsNeeded)}</p>
            )}
            {baseHelp.hotelAvg != null && areaName && <p className="mt-1 text-fjord-800/80">{t.baseHelp.hotel(areaName, kr(baseHelp.hotelAvg))}</p>}
          </div>
        )}

        {lab("weekend", t.weekend, <input inputMode="numeric" value={f.weekend} onChange={(e) => set("weekend", e.target.value)} className={field} />)}
        {lab("lastMinuteDays", t.lastMinuteDays, <input inputMode="numeric" value={f.lastMinuteDays} onChange={(e) => set("lastMinuteDays", e.target.value)} className={field} />)}
        {lab("lastMinutePct", t.lastMinutePct, <input inputMode="numeric" value={f.lastMinutePct} onChange={(e) => set("lastMinutePct", e.target.value)} className={field} />)}
        {lab("gapPct", t.gapPct, <input inputMode="numeric" value={f.gapPct} onChange={(e) => set("gapPct", e.target.value)} className={field} />)}
        {lab("maxChange", t.maxChange, <input inputMode="numeric" value={f.maxChange} onChange={(e) => set("maxChange", e.target.value)} className={field} />)}
        {lab("areaRegion", t.region, <select value={f.areaRegion} onChange={(e) => set("areaRegion", e.target.value)} className={field}>
            <option value="">{t.regionAuto(autoRegion)}</option>
            {REGION_OPTIONS.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
          </select>)}

        <div className="col-span-2 grid grid-cols-2 gap-3 rounded-xl bg-sand-50 p-3 sm:col-span-3 sm:grid-cols-4">
          <label className="col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-4">
            <input type="checkbox" checked={f.msOn} onChange={(e) => set("msOn", e.target.checked)} className="h-4 w-4 accent-fjord-600" />{t.minStayOn}
            {isExc("msOn") && <span className="rounded-full bg-sol-50 px-1.5 text-[10px] font-semibold text-sol-600 ring-1 ring-sol-200">{t.exception}</span>}
          </label>
          <label className="block text-xs font-medium text-muted">{t.minStayHigh}<input inputMode="numeric" disabled={!f.msOn} value={f.msHigh} onChange={(e) => set("msHigh", e.target.value)} className={field} /></label>
          <label className="block text-xs font-medium text-muted">{t.minStayWeekend}<input inputMode="numeric" disabled={!f.msOn} value={f.msWeekend} onChange={(e) => set("msWeekend", e.target.value)} className={field} /></label>
          <label className="block text-xs font-medium text-muted">{t.minStayLastDays}<input inputMode="numeric" disabled={!f.msOn} value={f.msLastDays} onChange={(e) => set("msLastDays", e.target.value)} className={field} /></label>
          <label className="block text-xs font-medium text-muted">{t.minStayLast}<input inputMode="numeric" disabled={!f.msOn} value={f.msLast} onChange={(e) => set("msLast", e.target.value)} className={field} /></label>
          <p className="col-span-2 text-xs leading-relaxed text-muted sm:col-span-4">{t.minStayNote}</p>
        </div>

        <div className="col-span-2 grid grid-cols-2 gap-3 rounded-xl bg-sand-50 p-3 sm:col-span-3 sm:grid-cols-3">
          <label className="col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-1">
            <input type="checkbox" checked={f.areaOn} onChange={(e) => set("areaOn", e.target.checked)} className="h-4 w-4 accent-fjord-600" />{t.areaOn}
            {isExc("areaOn") && <span className="rounded-full bg-sol-50 px-1.5 text-[10px] font-semibold text-sol-600 ring-1 ring-sol-200">{t.exception}</span>}
          </label>
          <label className="block text-xs font-medium text-muted">{t.areaStrength}<input inputMode="numeric" disabled={!f.areaOn} value={f.areaStrength} onChange={(e) => set("areaStrength", e.target.value)} className={field} /></label>
          <label className="block text-xs font-medium text-muted">{t.areaMax}<input inputMode="numeric" disabled={!f.areaOn} value={f.areaMax} onChange={(e) => set("areaMax", e.target.value)} className={field} /></label>
          <label className="col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-1">
            <input type="checkbox" checked={f.useAi} onChange={(e) => set("useAi", e.target.checked)} className="h-4 w-4 accent-fjord-600" />{t.useAi}
            {isExc("useAi") && <span className="rounded-full bg-sol-50 px-1.5 text-[10px] font-semibold text-sol-600 ring-1 ring-sol-200">{t.exception}</span>}
          </label>
          {lab("aiMax", t.aiMax, <input inputMode="numeric" disabled={!f.useAi} value={f.aiMax} onChange={(e) => set("aiMax", e.target.value)} className={field} />)}
        </div>

        <SeasonRules
          form={f.season}
          onChange={(v) => set("season", v)}
          city={p.city}
          country={p.country}
          exception={(rule) => (exceptions.has(rule) ? <span className="rounded-full bg-sol-50 px-1.5 text-[10px] font-semibold text-sol-600 ring-1 ring-sol-200">{t.exception}</span> : null)}
        />

        <p className="col-span-2 text-xs leading-relaxed text-muted sm:col-span-3">{t.guard(Number(f.maxChange) || 30)}</p>
        {msg && <p role="status" className={msg.error ? "col-span-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-3" : "col-span-2 rounded-xl bg-fjord-50 px-3 py-2 text-sm text-fjord-900 sm:col-span-3"}>{msg.text}</p>}

        <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-3">
          <Button type="submit" variant="primary" disabled={busy}>{busy ? t.saving : member ? t.saveFor(p.nickname || p.name) : t.save}</Button>
          {member ? (
            <>
              <Button type="button" disabled={busy} onClick={updateSet}>{t.updateSet(memberCount(member.id))}</Button>
              {exceptions.size > 0 && <Button type="button" variant="ghost" disabled={busy} onClick={() => void follow(member.id)}>{t.clearExceptions}</Button>}
            </>
          ) : newName === null ? (
            <>
              <Button type="button" onClick={() => setNewName("")}>{t.newSet}</Button>
              <Button type="button" variant="ghost" onClick={() => setF(toForm(p, initialRules(p, null)))}>{t.reset}</Button>
            </>
          ) : (
            <div className="flex flex-1 flex-wrap items-end gap-2">
              <label className="block min-w-[12rem] flex-1 text-xs font-medium text-muted">{t.newSetName}
                <input autoFocus value={newName} maxLength={60} placeholder={t.newSetPh} onChange={(e) => setNewName(e.target.value)} className={field} />
              </label>
              <Button type="button" variant="primary" disabled={busy || !newName.trim()} onClick={createSet}>{t.create}</Button>
            </div>
          )}
        </div>
      </form>
    </Card>
  );
}
