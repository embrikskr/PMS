"use client";
/** Lignende boliger på samme sted (samletall), skisesongen og vinterferiene i nabolandene. */
import clsx from "clsx";
import { Home, Snowflake } from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { pricingMarketText } from "@/i18n/messages/app/pricing-market";
import { d, kr } from "@/lib/app/format";
import { addDaysISO, isoWeek } from "@/lib/pricing/dates";
import type { CompData } from "@/lib/pricing/market/comps";
import { skiSeasonsBetween, type SkiDestination } from "@/lib/pricing/market/ski";
import type { PricingRules } from "@/lib/pricing/settings";
import { winterBreaksBetween } from "@/lib/pricing/winter-breaks";
import { dateFmt } from "../kalender/fmt";

const noon = (date: string) => new Date(`${date}T12:00:00`);

export function MarketCard({ comps, ski, rules, basePrice, today, loading }: { comps: CompData | null | undefined; ski: SkiDestination | null; rules: PricingRules; basePrice: number; today: string; loading: boolean }) {
  const { locale } = useAppT();
  const t = pricingMarketText[locale];
  const df = dateFmt[locale];
  if (!ski) return null;
  const range = (from: string, to: string) => `${d(noon(from), df.dm)} – ${d(noon(to), df.dm)}`;
  const month = Number(today.slice(5, 7));
  const ahead = new Set([0, 1, 2].map((i) => ((month - 1 + i) % 12) + 1));
  const top = Math.max(1, ...(comps?.months ?? []).map((m) => m.medianRate ?? 0));
  const seasons = skiSeasonsBetween(ski, today, addDaysISO(today, 300));
  const breaks = winterBreaksBetween(today, addDaysISO(today, 300));

  return (
    <>
      <Card>
        <CardHeader
          title={t.comps.title}
          subtitle={comps ? t.comps.group(comps.group.kind, comps.group.destination, comps.group.bedrooms) : undefined}
          icon={<Home className="h-4 w-4 text-fjord-500" />}
          action={comps?.source === "example" ? <Badge tone="amber">{t.comps.example}</Badge> : undefined}
        />
        <div className="px-5 pb-5">
          {!comps ? (
            <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">{loading ? "…" : t.comps.none(ski.name)}</p>
          ) : (
            <>
              <p className="mb-2 text-xs font-medium text-muted">{t.comps.chart}</p>
              <div className="flex h-28 items-end gap-1" role="img" aria-label={`${t.comps.chart}: ${comps.months.map((m) => `${d(new Date(2026, m.month - 1, 15), "MMM")} ${m.medianRate ? kr(m.medianRate) : "–"}`).join(", ")}`}>
                {comps.months.map((m) => {
                  const label = d(new Date(2026, m.month - 1, 15), "MMM").replace(".", "");
                  return (
                    <div key={m.month} className="flex flex-1 flex-col items-center gap-1" title={`${label}: ${m.medianRate ? kr(m.medianRate) : "–"}`}>
                      <span className="text-[9px] tabular-nums text-muted">{m.medianRate ? (m.medianRate / 1000).toFixed(1).replace(".", locale === "en" ? "." : ",") : ""}</span>
                      <div className={clsx("w-full rounded-t-md", ahead.has(m.month) ? "bg-fjord-600" : "bg-fjord-200")} style={{ height: `${Math.max(3, ((m.medianRate ?? 0) / top) * 80)}px` }} />
                      <span className={clsx("text-[10px] capitalize", ahead.has(m.month) ? "font-semibold text-ink" : "text-muted")}>{label}</span>
                    </div>
                  );
                })}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl bg-sand-50 p-3"><dt className="text-muted">{t.comps.median}</dt><dd className="mt-0.5 font-semibold tabular-nums">{kr(comps.annualRate)}</dd></div>
                <div className="rounded-xl bg-sand-50 p-3"><dt className="text-muted">{t.comps.yours}</dt><dd className="mt-0.5 font-semibold tabular-nums">{kr(basePrice)}</dd><dd className="text-muted">{t.comps.diff(Math.round((basePrice / comps.annualRate - 1) * 100))}</dd></div>
                <div className="rounded-xl bg-sand-50 p-3"><dt className="text-muted">{t.comps.listings}</dt><dd className="mt-0.5 font-semibold tabular-nums">{comps.listings}</dd></div>
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-muted">{rules.comps.enabled ? t.comps.how(rules.comps.strengthPct, rules.comps.maxAdjustPct) : t.comps.off}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted">{comps.source === "example" ? t.comps.exampleNote : t.comps.source(d(new Date(comps.fetchedAt), df.dm))}</p>
            </>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title={t.winter.title} icon={<Snowflake className="h-4 w-4 text-fjord-500" />} />
        <div className="space-y-3 px-5 pb-5 text-sm">
          {seasons.map((s) => (
            <div key={s.open} className="rounded-xl bg-fjord-50 p-3">
              <p className="font-medium text-ink">{t.winter.season(ski.name)}{s.estimated && <span className="ml-1.5 text-xs font-normal text-muted">({t.winter.estimated})</span>}</p>
              <p className="text-xs text-muted">{range(s.open, s.close)}</p>
            </div>
          ))}
          <table className="w-full text-xs">
            <tbody>
              <tr className="border-b border-sand-100"><td className="py-1.5 pr-2 font-medium">{t.winter.norway}</td><td colSpan={2} className="py-1.5 text-muted">{t.winter.norwayWeeks}</td></tr>
              {breaks.map((b) => (
                <tr key={`${b.country}-${b.from}`} className="border-b border-sand-100 align-top last:border-0">
                  <td className="py-1.5 pr-2 font-medium">{t.winter.countries[b.country]}</td>
                  <td className="whitespace-nowrap py-1.5 pr-2 tabular-nums" title={`${isoWeek(addDaysISO(b.from, 2))}`}>{range(b.from, b.to)}</td>
                  <td className="py-1.5 text-muted">{b.regions}{b.estimated ? ` (${t.winter.estimated})` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted">{t.winter.note}</p>
        </div>
      </Card>
    </>
  );
}
