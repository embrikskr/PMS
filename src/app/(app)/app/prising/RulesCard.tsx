"use client";
/** Prisregler per eiendom: grunnpris, grenser, rabatter, områdets sesong og hvor mye AI-en får justere. */
import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button, Card, CardHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { pricingAreaText } from "@/i18n/messages/app/pricing-area";
import { REGION_OPTIONS, regionFor, regionName } from "@/lib/pricing/market/regions";
import { PricingRules, SEMI_AUTO_MAX_CHANGE_PCT, type PropertyPricingRules } from "@/lib/pricing/settings";
import type { Property } from "@/lib/app/types";
import { defaultRulesFor } from "./client";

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
};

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
  };
}

const n = (v: string) => Number(v.replace(",", ".").replace(/\s/g, ""));

export function RulesCard({
  property: p,
  saved,
  onSave,
}: {
  property: Property;
  saved: PropertyPricingRules | null | undefined;
  onSave: (next: PropertyPricingRules) => Promise<string | null>;
}) {
  const { locale } = useAppT();
  const t = pricingAreaText[locale].rules;
  const start = initialRules(p, saved);
  const [f, setF] = useState<Form>(() => toForm(p, start));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  // Bytt skjema når verten velger en annen eiendom.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setF(toForm(p, initialRules(p, saved))); setMsg(null); }, [p.id]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const autoRegion = regionName(regionFor({ city: p.city, country: p.country }));
  const field = "mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400 tabular-nums";
  const label = "block text-xs font-medium text-muted";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const minPrice = f.minPrice ? n(f.minPrice) : null;
    const maxPrice = f.maxPrice ? n(f.maxPrice) : null;
    if (minPrice != null && maxPrice != null && minPrice > maxPrice) return setMsg({ text: t.minOverMax, error: true });
    const parsed = PricingRules.safeParse({
      ...start.rules,
      basePrice: n(f.basePrice) || undefined,
      weekendUpliftPct: n(f.weekend),
      lastMinute: { days: Math.round(n(f.lastMinuteDays)), discountPct: n(f.lastMinutePct) },
      orphanGaps: { ...start.rules.orphanGaps, discountPct: n(f.gapPct) },
      maxChangePct: n(f.maxChange),
      area: { enabled: f.areaOn, strengthPct: n(f.areaStrength), maxAdjustPct: n(f.areaMax) },
      areaRegion: f.areaRegion || undefined,
      aiMaxAdjustPct: n(f.aiMax),
    });
    if (!parsed.success) return setMsg({ text: parsed.error.issues[0]?.message ?? "?", error: true });
    setBusy(true);
    const err = await onSave({ minPrice, maxPrice, useAi: f.useAi, rules: parsed.data });
    setBusy(false);
    setMsg(err ? { text: err, error: true } : { text: t.saved });
  }

  return (
    <Card>
      <CardHeader title={t.title} subtitle={t.sub(p.nickname || p.name)} icon={<SlidersHorizontal className="h-4 w-4 text-fjord-500" />} />
      <form onSubmit={save} className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3">
        <label className={label}>{t.basePrice}<input inputMode="numeric" value={f.basePrice} onChange={(e) => set("basePrice", e.target.value)} className={field} /></label>
        <label className={label}>{t.minPrice}<input inputMode="numeric" value={f.minPrice} placeholder={t.none} onChange={(e) => set("minPrice", e.target.value)} className={field} /></label>
        <label className={label}>{t.maxPrice}<input inputMode="numeric" value={f.maxPrice} placeholder={t.none} onChange={(e) => set("maxPrice", e.target.value)} className={field} /></label>
        <label className={label}>{t.weekend}<input inputMode="numeric" value={f.weekend} onChange={(e) => set("weekend", e.target.value)} className={field} /></label>
        <label className={label}>{t.lastMinuteDays}<input inputMode="numeric" value={f.lastMinuteDays} onChange={(e) => set("lastMinuteDays", e.target.value)} className={field} /></label>
        <label className={label}>{t.lastMinutePct}<input inputMode="numeric" value={f.lastMinutePct} onChange={(e) => set("lastMinutePct", e.target.value)} className={field} /></label>
        <label className={label}>{t.gapPct}<input inputMode="numeric" value={f.gapPct} onChange={(e) => set("gapPct", e.target.value)} className={field} /></label>
        <label className={label}>{t.maxChange}<input inputMode="numeric" value={f.maxChange} onChange={(e) => set("maxChange", e.target.value)} className={field} /></label>
        <label className={label}>{t.region}
          <select value={f.areaRegion} onChange={(e) => set("areaRegion", e.target.value)} className={field}>
            <option value="">{t.regionAuto(autoRegion)}</option>
            {REGION_OPTIONS.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
          </select>
        </label>

        <div className="col-span-2 grid grid-cols-2 gap-3 rounded-xl bg-sand-50 p-3 sm:col-span-3 sm:grid-cols-3">
          <label className="col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-1">
            <input type="checkbox" checked={f.areaOn} onChange={(e) => set("areaOn", e.target.checked)} className="h-4 w-4 accent-fjord-600" />{t.areaOn}
          </label>
          <label className={label}>{t.areaStrength}<input inputMode="numeric" disabled={!f.areaOn} value={f.areaStrength} onChange={(e) => set("areaStrength", e.target.value)} className={field} /></label>
          <label className={label}>{t.areaMax}<input inputMode="numeric" disabled={!f.areaOn} value={f.areaMax} onChange={(e) => set("areaMax", e.target.value)} className={field} /></label>
          <label className="col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-1">
            <input type="checkbox" checked={f.useAi} onChange={(e) => set("useAi", e.target.checked)} className="h-4 w-4 accent-fjord-600" />{t.useAi}
          </label>
          <label className={label}>{t.aiMax}<input inputMode="numeric" disabled={!f.useAi} value={f.aiMax} onChange={(e) => set("aiMax", e.target.value)} className={field} /></label>
        </div>

        <p className="col-span-2 text-xs leading-relaxed text-muted sm:col-span-3">{t.guard(SEMI_AUTO_MAX_CHANGE_PCT)}</p>
        {msg && <p role="status" className={msg.error ? "col-span-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-3" : "col-span-2 rounded-xl bg-fjord-50 px-3 py-2 text-sm text-fjord-900 sm:col-span-3"}>{msg.text}</p>}
        <div className="col-span-2 flex gap-2 sm:col-span-3">
          <Button type="submit" variant="primary" disabled={busy}>{busy ? t.saving : t.save}</Button>
          <Button type="button" onClick={() => setF(toForm(p, initialRules(p, null)))}>{t.reset}</Button>
        </div>
      </form>
    </Card>
  );
}
