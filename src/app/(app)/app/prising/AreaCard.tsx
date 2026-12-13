"use client";
/**
 * Områdekortet på prissiden: hotellbelegg per måned i reiselivsregionen (SSB) og arrangementer
 * i nærheten (Ticketmaster). Viser hvor tallene kommer fra og hvordan de brukes i prisene.
 */
import { useState } from "react";
import clsx from "clsx";
import { MapPin, Ticket } from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { pricingAreaText } from "@/i18n/messages/app/pricing-area";
import { d, kr } from "@/lib/app/format";
import type { AreaData, AreaEvent } from "@/lib/pricing/market/area";
import type { PricingRules } from "@/lib/pricing/settings";
import { dateFmt } from "../kalender/fmt";

const noon = (date: string) => new Date(`${date}T12:00:00`);

export function AreaCard({
  area,
  city,
  country,
  rules,
  today,
  loading,
  onAddEvent,
}: {
  area: AreaData | null | undefined;
  city: string;
  country: string;
  rules: PricingRules | null;
  today: Date;
  loading: boolean;
  onAddEvent: (e: AreaEvent) => Promise<boolean>;
}) {
  const { locale } = useAppT();
  const t = pricingAreaText[locale].area;
  const df = dateFmt[locale];
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState(false);
  const months = area?.months ?? [];
  const maxOcc = Math.max(1, ...months.map((m) => m.occupancyPct ?? 0));
  const thisMonth = today.getMonth() + 1;
  const ahead = new Set([0, 1, 2].map((i) => ((thisMonth - 1 + i) % 12) + 1));
  const areaRule = rules?.area ?? { enabled: true, strengthPct: 50, maxAdjustPct: 25 };
  const events = area?.events.items ?? [];
  const shown = showAll ? events : events.slice(0, 6);
  const monthLabel = (m: number) => d(new Date(2026, m - 1, 15), "MMM").replace(".", "");

  return (
    <Card>
      <CardHeader
        title={area?.region ? t.title(area.region.name) : t.titleNone}
        icon={<MapPin className="h-4 w-4 text-fjord-500" />}
        action={area?.source ? <span title={t.sourceTip(area.latestPeriod)}><Badge tone={area.source === "live" ? "fjord" : "neutral"}>{area.source === "live" ? t.sourceLive : t.sourceSnapshot}</Badge></span> : undefined}
      />
      <div className="space-y-4 px-5 pb-5">
        {loading && !area ? (
          <p className="text-xs text-muted">…</p>
        ) : !area?.region ? (
          <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">{country !== "Norge" ? t.notNorway : t.noRegion(city)}</p>
        ) : !months.some((m) => m.occupancyPct != null) ? (
          <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">{t.noData}</p>
        ) : (
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <p className="text-xs font-medium text-muted">{t.chartLabel}</p>
              {area.annualOccupancyPct != null && <p className="text-xs text-muted">{t.annual(area.annualOccupancyPct)}</p>}
            </div>
            <div className="flex h-28 items-end gap-1" role="img" aria-label={t.chartLabel}>
              {months.map((m) => (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-1" title={`${monthLabel(m.month)}: ${m.occupancyPct ?? "–"} %${m.pricePerRoom ? ` · ${kr(m.pricePerRoom)}` : ""}`}>
                  <span className="text-[9px] tabular-nums text-muted">{m.occupancyPct ?? ""}</span>
                  <div
                    className={clsx("w-full rounded-t-md", ahead.has(m.month) ? "bg-fjord-600" : "bg-fjord-200")}
                    style={{ height: `${Math.max(3, ((m.occupancyPct ?? 0) / maxOcc) * 80)}px` }}
                  />
                  <span className={clsx("text-[10px] capitalize", ahead.has(m.month) ? "font-semibold text-ink" : "text-muted")}>{monthLabel(m.month)}</span>
                </div>
              ))}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {area.trend && (
                <div className="rounded-xl bg-sand-50 p-3">
                  <dt className="text-muted">{t.trendLabel}</dt>
                  <dd className="mt-0.5 font-semibold">{t.trend(area.trend.occupancyPts, area.trend.pricePct) || "–"}</dd>
                </div>
              )}
              {months[thisMonth - 1]?.pricePerRoom != null && (
                <div className="rounded-xl bg-sand-50 p-3">
                  <dt className="text-muted">{t.hotelPrice} ({monthLabel(thisMonth)})</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{kr(months[thisMonth - 1].pricePerRoom!)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-muted">{areaRule.enabled ? t.howUsed(areaRule.strengthPct, areaRule.maxAdjustPct) : t.off}</p>
          </div>
        )}

        <div className="border-t border-sand-200 pt-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Ticket className="h-4 w-4 text-fjord-500" />{t.eventsTitle}</p>
          {!area ? null : !area.events.configured ? (
            <p className="mt-2 rounded-xl bg-sand-50 p-3 text-xs leading-relaxed text-muted">{t.eventsNotConfigured}</p>
          ) : area.events.error ? (
            <p className="mt-2 rounded-xl bg-sol-50 p-3 text-xs text-sol-600">{t.eventsError(area.events.error)}</p>
          ) : events.length === 0 ? (
            <p className="mt-2 text-xs text-muted">{t.eventsNone}</p>
          ) : (
            <>
              <ul className="mt-2 space-y-1.5">
                {shown.map((e) => {
                  const k = `${e.date}|${e.name}`;
                  return (
                    <li key={k} className="flex items-center gap-3 rounded-xl bg-sand-50 px-3 py-2 text-sm">
                      <span className="w-14 shrink-0 text-xs font-medium capitalize text-muted">{d(noon(e.date), df.dm)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{e.url ? <a href={e.url} target="_blank" rel="noreferrer" className="hover:underline">{e.name}</a> : e.name}</span>
                        {e.venue && <span className="block truncate text-xs text-muted">{e.venue}</span>}
                      </span>
                      {added[k] ? (
                        <Badge tone="green">{t.added}</Badge>
                      ) : (
                        <button
                          type="button"
                          title={t.addAsEventTitle(e.name)}
                          onClick={async () => {
                            if (await onAddEvent(e)) setAdded((s) => ({ ...s, [k]: true }));
                          }}
                          className="shrink-0 rounded-lg bg-white px-2 py-1 text-xs font-medium text-fjord-700 ring-1 ring-sand-300 hover:bg-fjord-50 cursor-pointer"
                        >
                          {t.addAsEvent}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {events.length > shown.length && (
                <button type="button" onClick={() => setShowAll(true)} className="mt-2 text-xs font-medium text-fjord-700 hover:underline cursor-pointer">{t.more(events.length - shown.length)}</button>
              )}
              <p className="mt-2 text-xs text-muted">{t.eventsAi}</p>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
