"use client";
/** Prisloggen: hver prisendring med gammel og ny pris, minimum netter, begrunnelse og hvem som gjorde den. */
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, History } from "lucide-react";
import clsx from "clsx";
import { Badge, Card, CardHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { pricingAreaText } from "@/i18n/messages/app/pricing-area";
import { d, kr } from "@/lib/app/format";
import type { Property } from "@/lib/app/types";
import type { PriceChange } from "@/lib/pricing/changelog";
import { dateFmt } from "../kalender/fmt";
import { listPriceChangesAction } from "./actions";

const noon = (date: string) => new Date(`${date}T12:00:00`);

type Group = { key: string; at: string; propertyId: string; source: string; items: PriceChange[] };

export function PriceLogCard({ properties, selected, refresh }: { properties: Property[]; selected: string; refresh: number }) {
  const { locale } = useAppT();
  const t = pricingAreaText[locale].log;
  const df = dateFmt[locale];
  const [onlySelected, setOnlySelected] = useState(true);
  const [rows, setRows] = useState<PriceChange[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void listPriceChangesAction(onlySelected ? selected : null).then((r) => {
      if (!live) return;
      if (r.ok) {
        setRows(r.data);
        setError(null);
      } else setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [selected, onlySelected, refresh]);

  // Én linje per kjøring: samme tidspunkt (til minuttet), eiendom og kilde.
  const groups = useMemo(() => {
    const out: Group[] = [];
    for (const c of rows ?? []) {
      const key = `${c.changedAt.slice(0, 16)}|${c.propertyId}|${c.source}`;
      const last = out.at(-1);
      if (last?.key === key) last.items.push(c);
      else out.push({ key, at: c.changedAt, propertyId: c.propertyId, source: c.source, items: [c] });
    }
    for (const g of out) g.items.sort((a, b) => a.night.localeCompare(b.night));
    return out.slice(0, 30);
  }, [rows]);
  const name = (id: string) => properties.find((x) => x.id === id)?.nickname ?? "";

  return (
    <Card>
      <CardHeader
        title={t.title}
        subtitle={t.sub}
        icon={<History className="h-4 w-4 text-fjord-500" />}
        action={
          <select value={onlySelected ? "one" : "all"} onChange={(e) => setOnlySelected(e.target.value === "one")} className="rounded-lg bg-white px-2 py-1 text-xs ring-1 ring-sand-300">
            <option value="one">{name(selected)}</option>
            <option value="all">{t.allProperties}</option>
          </select>
        }
      />
      <div className="px-5 pb-5">
        {error ? (
          <p className="rounded-xl bg-sol-50 p-3 text-sm text-sol-600">{t.error(error)}</p>
        ) : rows === null ? (
          <p className="text-xs text-muted">…</p>
        ) : groups.length === 0 ? (
          <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">{t.empty}</p>
        ) : (
          <ul className="space-y-2">
            {groups.map((g) => {
              const up = g.items.filter((c) => (c.newPrice ?? 0) > (c.oldPrice ?? 0)).length;
              const down = g.items.filter((c) => c.newPrice != null && c.oldPrice != null && c.newPrice < c.oldPrice).length;
              const isOpen = open === g.key;
              return (
                <li key={g.key} className="rounded-xl bg-sand-50">
                  <button type="button" onClick={() => setOpen(isOpen ? null : g.key)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm cursor-pointer" aria-expanded={isOpen}>
                    <span className="w-24 shrink-0 text-xs text-muted">{d(new Date(g.at), "d. MMM HH:mm")}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{name(g.propertyId)} · {t.nights(g.items.length)}</span>
                    {up > 0 && <span className="text-xs text-emerald-700">▲ {up}</span>}
                    {down > 0 && <span className="text-xs text-rose-700">▼ {down}</span>}
                    <Badge tone={g.source === "manual" ? "neutral" : "fjord"}>{t.source[g.source] ?? g.source}</Badge>
                    <ChevronDown className={clsx("h-4 w-4 shrink-0 text-muted transition", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <ul className="space-y-1.5 border-t border-sand-200 px-3 py-2.5">
                      {g.items.map((c) => (
                        <li key={c.id} className="flex gap-3 text-xs">
                          <span className="w-16 shrink-0 font-medium capitalize">{d(noon(c.night), df.dm)}</span>
                          <span className="min-w-0 flex-1 text-muted">
                            {c.reasons.join(" · ")}
                            {c.newMinStay != null && c.newMinStay !== c.oldMinStay && <span className="block text-ink">{t.minStay(c.oldMinStay, c.newMinStay)}</span>}
                          </span>
                          <span className="shrink-0 text-right tabular-nums">
                            <span className="block font-semibold">{c.newPrice != null ? kr(c.newPrice) : "–"}</span>
                            {c.oldPrice != null && c.oldPrice !== c.newPrice && <span className="text-muted line-through">{kr(c.oldPrice)}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
