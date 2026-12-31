"use client";
/** Det AI-en har funnet på nettet for stedet: arrangementer og priser, alltid med lenke til kilden. */
import { useState } from "react";
import { Globe } from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { pricingAreaText } from "@/i18n/messages/app/pricing-area";
import { pricingMarketText } from "@/i18n/messages/app/pricing-market";
import { d, kr } from "@/lib/app/format";
import type { AreaEvent } from "@/lib/pricing/market/area";
import { usablePrices, type Research } from "@/lib/pricing/market/research";
import { dateFmt } from "../kalender/fmt";

const noon = (date: string) => new Date(`${date}T12:00:00`);
const SHOWN = 5;

export function ResearchCard({ research: r, on, place, guests, basePrice, loading, onAddEvent }: { research: Research | null | undefined; on: boolean; place: string; guests: number | null; basePrice: number; loading: boolean; onAddEvent: (e: AreaEvent) => Promise<boolean> }) {
  const { locale } = useAppT();
  const t = pricingMarketText[locale].web;
  const ta = pricingAreaText[locale].area;
  const df = dateFmt[locale];
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [all, setAll] = useState(false);
  const events = r?.events?.items ?? [];
  const prices = r?.prices?.items ?? [];
  const use = usablePrices(prices, guests);
  const searched = [r?.events?.searchedAt, r?.prices?.searchedAt].filter((x): x is string => !!x).sort().at(-1);
  const link = (url: string | null, source: string) => <a href={url ?? undefined} target="_blank" rel="noreferrer" className="text-fjord-700 underline underline-offset-2">{source}</a>;

  return (
    <Card>
      <CardHeader
        title={t.title}
        subtitle={r?.origin === "web" && searched ? t.sub(d(new Date(searched), df.dm)) : undefined}
        icon={<Globe className="h-4 w-4 text-fjord-500" />}
        action={r?.origin === "manual" ? <Badge tone="amber">{t.manual}</Badge> : undefined}
      />
      <div className="space-y-4 px-5 pb-5 text-sm">
        {!on ? (
          <p className="rounded-xl bg-sand-50 p-3 text-muted">{t.off}</p>
        ) : !r ? (
          <p className="rounded-xl bg-sand-50 p-3 text-muted">{loading ? "…" : t.none(place)}</p>
        ) : (
          <>
            {r.events && (
              <section>
                <p className="text-xs font-medium text-muted">{t.events}</p>
                {events.length === 0 && <p className="mt-1 text-xs text-muted">{t.noEvents}</p>}
                <ul className="mt-2 space-y-1.5">
                  {(all ? events : events.slice(0, SHOWN)).map((e) => {
                    const k = `${e.date}|${e.name}`;
                    return (
                      <li key={k} className="flex items-center gap-3 rounded-xl bg-sand-50 px-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{e.name}</span>
                          <span className="block text-xs text-muted">{d(noon(e.date), df.dm)}{e.to > e.date ? ` – ${d(noon(e.to), df.dm)}` : ""} · {link(e.url, e.source)}</span>
                          {!e.dateChecked && <span className="block text-xs text-sol-600">{t.unsure}</span>}
                        </span>
                        {added[k] ? (
                          <Badge tone="green">{ta.added}</Badge>
                        ) : (
                          <button type="button" title={ta.addAsEventTitle(e.name)} onClick={async () => { if (await onAddEvent(e)) setAdded((s) => ({ ...s, [k]: true })); }} className="shrink-0 rounded-lg bg-white px-2 py-1 text-xs font-medium text-fjord-700 ring-1 ring-sand-300 hover:bg-fjord-50 cursor-pointer">{ta.addAsEvent}</button>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {!all && events.length > SHOWN && <button type="button" onClick={() => setAll(true)} className="mt-2 text-xs font-medium text-fjord-700 hover:underline cursor-pointer">{t.more(events.length - SHOWN)}</button>}
              </section>
            )}
            {r.prices && (
              <section>
                <p className="text-xs font-medium text-muted">{t.prices}</p>
                {prices.length === 0 ? (
                  <p className="mt-1 text-xs text-muted">{t.noPrices}</p>
                ) : (
                  <>
                    <ul className="mt-1 divide-y divide-sand-100">
                      {prices.map((p) => (
                        <li key={`${p.source}|${p.name}|${p.perNight}|${p.period}`} className="flex items-start justify-between gap-3 py-2">
                          <span className="min-w-0">
                            <span className="block font-medium">{p.name}</span>
                            <span className="block text-xs text-muted">{[p.guests ? t.guests(p.guests) : null, p.period, p.perWeek ? t.week : null].filter(Boolean).join(" · ")}{p.guests || p.period || p.perWeek ? " · " : ""}{link(p.url, p.source)}</span>
                          </span>
                          <span className="shrink-0 text-right font-semibold tabular-nums">{kr(p.perNight)}<span className="block text-xs font-normal text-muted">{t.perNight}</span></span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{use.enough ? t.used(use.items.length, kr(use.median!), kr(basePrice)) : t.tooFew(use.items.length)}</p>
                  </>
                )}
              </section>
            )}
            <p className="text-xs leading-relaxed text-muted">{r.origin === "manual" ? `${t.manualNote} ` : ""}{t.note}</p>
          </>
        )}
      </div>
    </Card>
  );
}
