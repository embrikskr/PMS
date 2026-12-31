"use client";
/** Delen av prisreglene som handler om egne sesonger, lignende boliger, skisesong og vinterferier. */
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { pricingMarketText } from "@/i18n/messages/app/pricing-market";
import { d } from "@/lib/app/format";
import { SKI_DESTINATIONS, skiDestinationFor } from "@/lib/pricing/market/ski";
import type { PricingRules } from "@/lib/pricing/settings";

export type SeasonForm = {
  seasons: { name: string; from: string; to: string; pct: string }[];
  compsOn: boolean;
  compsStrength: string;
  compsMax: string;
  skiOn: boolean;
  skiPct: string;
  skiDestination: string;
  breaksOn: boolean;
  webOn: boolean;
  dk: string;
  se: string;
  nl: string;
};

const n = (v: string) => (v.trim() ? Number(v.replace("−", "-").replace(",", ".").replace(/\s/g, "")) : NaN);

export function toSeasonForm(r: PricingRules): SeasonForm {
  return {
    seasons: r.seasons.map((s) => ({ name: s.name, from: s.from, to: s.to, pct: String(s.adjustPct) })),
    compsOn: r.comps.enabled,
    compsStrength: String(r.comps.strengthPct),
    compsMax: String(r.comps.maxAdjustPct),
    skiOn: r.ski.enabled,
    skiPct: String(r.ski.seasonPct),
    skiDestination: r.skiDestination ?? "",
    breaksOn: r.foreignBreaks.enabled,
    webOn: r.webSearch.enabled,
    dk: String(r.foreignBreaks.dk),
    se: String(r.foreignBreaks.se),
    nl: String(r.foreignBreaks.nl),
  };
}

/** Skjemaet som regler. Valideres samlet av PricingRules. */
export function fromSeasonForm(f: SeasonForm) {
  return {
    seasons: f.seasons.map((s) => ({ name: s.name.trim(), from: s.from, to: s.to, adjustPct: n(s.pct) })),
    comps: { enabled: f.compsOn, strengthPct: n(f.compsStrength), maxAdjustPct: n(f.compsMax) },
    ski: { enabled: f.skiOn, seasonPct: n(f.skiPct) },
    skiDestination: f.skiDestination || undefined,
    webSearch: { enabled: f.webOn },
    foreignBreaks: { enabled: f.breaksOn, dk: n(f.dk), se: n(f.se), nl: n(f.nl) },
  };
}

const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const pad = (x: number) => String(x).padStart(2, "0");

/** Dag og måned uten år: sesongen gjelder hvert år. */
function DayMonth({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className: string }) {
  const t = pricingMarketText[useAppT().locale].rules;
  const [m, day] = value.split("-").map(Number);
  return (
    <span className="mt-1 flex gap-1">
      <select aria-label={`${label}: ${t.day}`} value={day} onChange={(e) => onChange(`${pad(m)}-${pad(Number(e.target.value))}`)} className={className}>
        {Array.from({ length: DAYS_IN[m - 1] }, (_, i) => <option key={i} value={i + 1}>{i + 1}.</option>)}
      </select>
      <select aria-label={`${label}: ${t.month}`} value={m} onChange={(e) => { const next = Number(e.target.value); onChange(`${pad(next)}-${pad(Math.min(day, DAYS_IN[next - 1]))}`); }} className={className}>
        {DAYS_IN.map((_, i) => <option key={i} value={i + 1}>{d(new Date(2026, i, 15), "MMM").replace(".", "")}</option>)}
      </select>
    </span>
  );
}

export function SeasonRules({ form: f, onChange, city, country, exception }: { form: SeasonForm; onChange: (f: SeasonForm) => void; city: string; country: string; exception: (rule: string) => React.ReactNode }) {
  const t = pricingMarketText[useAppT().locale].rules;
  const set = <K extends keyof SeasonForm>(k: K, v: SeasonForm[K]) => onChange({ ...f, [k]: v });
  const setSeason = (i: number, patch: Partial<SeasonForm["seasons"][number]>) => set("seasons", f.seasons.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const base = "rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400 tabular-nums disabled:opacity-50";
  const field = `mt-1 w-full ${base}`;
  const small = "min-w-0 flex-1 rounded-xl bg-white px-2 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400";
  const auto = skiDestinationFor({ city, country });
  const check = (k: "compsOn" | "skiOn" | "breaksOn" | "webOn", text: string, rule: string) => (
    <label className="col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-3">
      <input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} className="h-4 w-4 accent-fjord-600" />{text}{exception(rule)}
    </label>
  );
  const pct = (k: "compsStrength" | "compsMax" | "skiPct" | "dk" | "se" | "nl", text: string, on: boolean) => (
    <label className="block text-xs font-medium text-muted">{text}<input inputMode="numeric" disabled={!on} value={f[k]} onChange={(e) => set(k, e.target.value)} className={field} /></label>
  );
  const countries = pricingMarketText[useAppT().locale].winter.countries;

  return (
    <>
      <div className="col-span-2 rounded-xl bg-sand-50 p-3 sm:col-span-3">
        <p className="flex items-center gap-2 text-sm font-medium">{t.seasons}{exception("seasons")}</p>
        {f.seasons.length === 0 && <p className="mt-1 text-xs text-muted">{t.noSeasons}</p>}
        {f.seasons.map((s, i) => (
          <div key={i} className="mt-2 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1.4fr_1.2fr_1.2fr_0.7fr_auto]">
            <label className="col-span-2 block text-xs font-medium text-muted sm:col-span-1">{t.name}<input value={s.name} maxLength={60} placeholder={t.namePh} onChange={(e) => setSeason(i, { name: e.target.value })} className={field} /></label>
            <div className="text-xs font-medium text-muted">{t.from}<DayMonth label={t.from} value={s.from} onChange={(v) => setSeason(i, { from: v })} className={small} /></div>
            <div className="text-xs font-medium text-muted">{t.to}<DayMonth label={t.to} value={s.to} onChange={(v) => setSeason(i, { to: v })} className={small} /></div>
            <label className="block text-xs font-medium text-muted">{t.pct}<input inputMode="text" value={s.pct} onChange={(e) => setSeason(i, { pct: e.target.value })} className={field} /></label>
            <button type="button" aria-label={t.remove(s.name)} onClick={() => set("seasons", f.seasons.filter((_, j) => j !== i))} className="mb-1 justify-self-start rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-rose-700 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" disabled={f.seasons.length >= 20} onClick={() => set("seasons", [...f.seasons, { name: "", from: "12-20", to: "04-15", pct: "20" }])}><Plus className="h-3.5 w-3.5" />{t.add}</Button>
          <p className="text-xs text-muted">{t.seasonsNote}</p>
        </div>
      </div>

      <div className="col-span-2 grid grid-cols-2 gap-3 rounded-xl bg-sand-50 p-3 sm:col-span-3 sm:grid-cols-3">
        <label className="col-span-2 block text-xs font-medium text-muted sm:col-span-3"><span className="flex items-center gap-1.5">{t.destination}{exception("skiDestination")}</span>
          <select value={f.skiDestination} onChange={(e) => set("skiDestination", e.target.value)} className={field}>
            <option value="">{t.destAuto(auto?.name ?? null)}</option>
            <option value="none">{t.destNone}</option>
            {[...SKI_DESTINATIONS].sort((a, b) => a.name.localeCompare(b.name, "nb")).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        {check("compsOn", t.compsOn, "comps")}
        {pct("compsStrength", t.strength, f.compsOn)}
        {pct("compsMax", t.max, f.compsOn)}
        {check("skiOn", t.skiOn, "ski")}
        {pct("skiPct", t.skiPct, f.skiOn)}
        {check("breaksOn", t.breaksOn, "foreignBreaks")}
        {pct("dk", `${countries.dk} %`, f.breaksOn)}
        {pct("se", `${countries.se} %`, f.breaksOn)}
        {pct("nl", `${countries.nl} %`, f.breaksOn)}
        <p className="col-span-2 text-xs text-muted sm:col-span-3">{t.breaksNote}</p>
        {check("webOn", t.webOn, "webSearch")}
      </div>
    </>
  );
}
