/**
 * «Dette har jeg endret»: automatiske prisendringer samlet til korte meldinger.
 * Netter som henger sammen og fikk samme nye pris blir én melding.
 */
import { addDays, format } from "date-fns";
import type { PriceChange } from "@/lib/pricing/changelog";

export type ChangeGroup = {
  key: string;
  propertyId: string;
  from: string;
  to: string;
  nights: string[];
  newPrice: number;
  oldMin: number | null;
  oldMax: number | null;
  reasons: string[];
  items: PriceChange[];
};

const nextDay = (date: string) => format(addDays(new Date(`${date}T12:00:00`), 1), "yyyy-MM-dd");
const isAuto = (c: PriceChange) => c.source === "auto" || c.source === "cron";

/**
 * changes: prisloggen, nyeste først. Bare den nyeste endringen per natt teller, så en natt
 * verten har endret selv etterpå, vises ikke. since: når verten sist trykket «Behold alle».
 */
export function groupAutoChanges(changes: PriceChange[], opts: { since?: string | null; today: string }): ChangeGroup[] {
  const latest = new Map<string, PriceChange>();
  for (const c of changes) {
    const k = `${c.propertyId}|${c.night}`;
    if (!latest.has(k)) latest.set(k, c);
  }
  const since = opts.since ? Date.parse(opts.since) : -Infinity;
  const rows = [...latest.values()]
    .filter((c) => isAuto(c) && c.newPrice != null && c.newPrice !== c.oldPrice && c.night >= opts.today && Date.parse(c.changedAt) > since)
    .sort((a, b) => a.propertyId.localeCompare(b.propertyId) || a.night.localeCompare(b.night));

  const groups: ChangeGroup[] = [];
  for (const c of rows) {
    const g = groups[groups.length - 1];
    if (g && g.propertyId === c.propertyId && g.newPrice === c.newPrice && nextDay(g.to) === c.night) {
      g.to = c.night;
      g.nights.push(c.night);
      g.items.push(c);
      if (c.oldPrice != null) {
        g.oldMin = Math.min(g.oldMin ?? c.oldPrice, c.oldPrice);
        g.oldMax = Math.max(g.oldMax ?? c.oldPrice, c.oldPrice);
      }
      for (const r of c.reasons) if (!g.reasons.includes(r)) g.reasons.push(r);
      continue;
    }
    groups.push({
      key: `${c.propertyId}|${c.night}|${c.newPrice}`,
      propertyId: c.propertyId,
      from: c.night,
      to: c.night,
      nights: [c.night],
      newPrice: c.newPrice!,
      oldMin: c.oldPrice,
      oldMax: c.oldPrice,
      reasons: [...c.reasons],
      items: [c],
    });
  }
  // Nærmeste netter først, på tvers av eiendommene.
  return groups.sort((a, b) => a.from.localeCompare(b.from) || a.propertyId.localeCompare(b.propertyId));
}

/** Legger til eller fjerner låste netter og tar bort netter som er passert. */
export function updateLocks(locks: Record<string, string[]>, propertyId: string, add: string[], remove: string[], today: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [id, dates] of Object.entries({ ...locks, [propertyId]: [...(locks[propertyId] ?? []), ...add] })) {
    const keep = [...new Set(dates)].filter((d) => d >= today && !(id === propertyId && remove.includes(d))).sort();
    if (keep.length) out[id] = keep;
  }
  return out;
}
