/**
 * Grupper med sammenlignbare boliger per skidestinasjon. Ren modul (ingen nettverk).
 *
 * En gruppe er destinasjon + boligtype + antall soverom, f.eks. «hytter i Trysil med 3 soverom».
 * Alle hytter med samme gruppe deler tall, så 100 hytter på tre steder blir rundt ti grupper.
 *
 * Vi henter og lagrer bare samletall for gruppen (median per måned), aldri enkeltannonser.
 * Det er også det vilkårene til AirROI tillater å vise til kunder (punkt 5.10).
 */
import type { SkiDestination } from "./ski";

export type BedroomBucket = 1 | 2 | 3 | 4 | 5;
export type CompKind = "cabin" | "home";
export type CompGroup = { key: string; destinationId: string; destination: string; kind: CompKind; bedrooms: BedroomBucket };

/** Én måned slik kilden gir den. */
export type CompPoint = { period: string; medianRate: number | null; occupancy: number | null; listings: number | null };

export type CompMonth = {
  month: number; // 1–12
  medianRate: number | null;
  occupancyPct: number | null;
  /** Medianprisen i måneden delt på snittet for året. */
  index: number | null;
};

export type CompData = {
  group: CompGroup;
  /** airroi = ekte anslag fra AirROI, example = oppdiktede eksempeltall i demoen. */
  source: "airroi" | "example";
  fetchedAt: string;
  listings: number;
  currency: string;
  annualRate: number;
  months: CompMonth[];
};

/** Færre boliger enn dette gir ingen pålitelig median, og kan avsløre enkeltannonser. */
export const MIN_LISTINGS = 10;

export function compGroupFor(dest: SkiDestination | null, home: { bedrooms?: number | null; propertyType?: string | null }): CompGroup | null {
  if (!dest || home.bedrooms == null || !Number.isFinite(home.bedrooms)) return null;
  const bedrooms = Math.min(5, Math.max(1, Math.round(home.bedrooms))) as BedroomBucket;
  const kind: CompKind = ["cabin", "house", "villa"].includes(home.propertyType ?? "") ? "cabin" : "home";
  return { key: `${dest.id}:${kind}:${bedrooms}`, destinationId: dest.id, destination: dest.name, kind, bedrooms };
}

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

/** Samletall per kalendermåned. Null når gruppen er for liten eller mangler for mange måneder. */
export function buildComps(group: CompGroup, points: CompPoint[], meta: { source: CompData["source"]; currency: string; fetchedAt: string }): CompData | null {
  const latest = [...points].sort((a, b) => a.period.localeCompare(b.period)).slice(-12);
  const listings = Math.round(avg(latest.map((p) => p.listings)) ?? 0);
  if (listings < MIN_LISTINGS) return null;
  const raw = Array.from({ length: 12 }, (_, i) => {
    const mine = points.filter((p) => Number(p.period.slice(5, 7)) === i + 1);
    const occ = avg(mine.map((p) => p.occupancy));
    return { month: i + 1, medianRate: avg(mine.map((p) => (p.medianRate && p.medianRate > 0 ? p.medianRate : null))), occupancyPct: occ == null ? null : Math.round(occ * 100) };
  });
  if (raw.filter((m) => m.medianRate != null).length < 9) return null;
  const annual = avg(raw.map((m) => m.medianRate))!;
  return {
    group,
    ...meta,
    listings,
    annualRate: Math.round(annual),
    months: raw.map((m) => ({ ...m, medianRate: m.medianRate == null ? null : Math.round(m.medianRate), index: m.medianRate == null ? null : Math.round((m.medianRate / annual) * 100) / 100 })),
  };
}

/** Det AI-en får: samletall for gruppen, aldri enkeltboliger. Eksempeltall sendes aldri. */
export function aiComps(c: CompData | null | undefined) {
  if (!c || c.source !== "airroi") return null;
  return {
    source: "AirROI (anslag)",
    group: `${c.group.kind === "cabin" ? "hytter" : "boliger"} i ${c.group.destination}, ${c.group.bedrooms === 5 ? "5 eller flere" : c.group.bedrooms} soverom`,
    listings: c.listings,
    currency: c.currency,
    annualMedianRate: c.annualRate,
    months: c.months.map(({ month, medianRate, occupancyPct }) => ({ month, medianRate, occupancyPct })),
  };
}

/** Oppdiktede tall til demoen, så skjermen kan vises uten nøkkel. Alltid merket «eksempeltall». */
export function exampleComps(group: CompGroup, now: Date): CompData {
  const shape = [1.15, 1.5, 1.3, 1.1, 0.75, 0.75, 0.9, 0.8, 0.75, 0.85, 0.8, 1.35];
  const occ = [0.55, 0.8, 0.7, 0.45, 0.15, 0.2, 0.35, 0.25, 0.2, 0.25, 0.25, 0.5];
  const level = { 1: 1500, 2: 2000, 3: 2700, 4: 3600, 5: 4800 }[group.bedrooms];
  const points = shape.map((s, i) => ({ period: `2026-${String(i + 1).padStart(2, "0")}`, medianRate: level * s, occupancy: occ[i], listings: 60 }));
  return buildComps(group, points, { source: "example", currency: "NOK", fetchedAt: now.toISOString() })!;
}
