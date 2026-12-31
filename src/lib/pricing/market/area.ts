/**
 * Områdedata for prising. Ren modul (ingen nettverk), så den kan testes og brukes i dashbordet.
 *
 * Kilder:
 * - SSB tabell 14176: rombelegg og pris per rom på hoteller per reiselivsregion og måned.
 *   Gratis og åpen. Viser når på året området har mye og lite etterspørsel.
 * - Ticketmaster Discovery API: arrangementer i nærheten. Gratis nøkkel (TICKETMASTER_API_KEY).
 *
 * Ingen av kildene gir priser eller belegg for korttidsutleie hos konkurrentene.
 */

export type MonthPoint = {
  /** "2026M02" */
  period: string;
  occupancyPct: number | null;
  pricePerRoom: number | null;
};

export type MonthProfile = {
  month: number; // 1–12
  /** Snitt rombelegg for måneden de årene vi har tall for. */
  occupancyPct: number | null;
  pricePerRoom: number | null;
  /** Belegget i måneden delt på årssnittet. 1 = vanlig, 1,5 = halvparten mer enn vanlig. */
  index: number | null;
};

export type AreaEvent = {
  date: string; // YYYY-MM-DD
  name: string;
  venue: string | null;
  city: string | null;
  url: string | null;
  segment: string | null;
  /** Siste dag når arrangementet varer flere dager. */
  to?: string;
};

export type AreaData = {
  region: { code: string; name: string } | null;
  /** live = hentet fra SSB nå, snapshot = lagret utdrag (SSB svarte ikke), null = ingen tall for området. */
  source: "live" | "snapshot" | null;
  /** Siste måned SSB har tall for, f.eks. "2026M10". */
  latestPeriod: string | null;
  months: MonthProfile[];
  annualOccupancyPct: number | null;
  /** Siste tre måneder mot samme måneder året før. */
  trend: { occupancyPts: number | null; pricePct: number | null; periods: string } | null;
  events: { configured: boolean; items: AreaEvent[]; error?: string | null };
};

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

/** Lager månedsprofil og trend fra SSB-tallene. */
export function buildProfile(points: MonthPoint[]): Pick<AreaData, "months" | "annualOccupancyPct" | "trend" | "latestPeriod"> {
  const sorted = [...points].sort((a, b) => a.period.localeCompare(b.period));
  const byMonth = new Map<number, MonthPoint[]>();
  for (const p of sorted) {
    const m = Number(p.period.slice(5));
    if (!byMonth.has(m)) byMonth.set(m, []);
    byMonth.get(m)!.push(p);
  }
  const raw = Array.from({ length: 12 }, (_, i) => {
    const list = byMonth.get(i + 1) ?? [];
    return { month: i + 1, occupancyPct: avg(list.map((p) => p.occupancyPct)), pricePerRoom: avg(list.map((p) => p.pricePerRoom)) };
  });
  const annual = avg(raw.map((r) => r.occupancyPct));
  const months: MonthProfile[] = raw.map((r) => ({
    month: r.month,
    occupancyPct: r.occupancyPct == null ? null : Math.round(r.occupancyPct),
    pricePerRoom: r.pricePerRoom == null ? null : Math.round(r.pricePerRoom),
    index: r.occupancyPct != null && annual ? Math.round((r.occupancyPct / annual) * 100) / 100 : null,
  }));

  const withOcc = sorted.filter((p) => p.occupancyPct != null || p.pricePerRoom != null);
  const latest = withOcc.at(-1)?.period ?? null;
  let trend: AreaData["trend"] = null;
  if (latest) {
    const recent = withOcc.slice(-3);
    const yearBefore = recent.map((p) => sorted.find((q) => q.period === `${Number(p.period.slice(0, 4)) - 1}${p.period.slice(4)}`));
    const pairs = recent.map((p, i) => [p, yearBefore[i]] as const).filter(([, b]) => !!b);
    if (pairs.length) {
      const occNow = avg(pairs.map(([a]) => a.occupancyPct));
      const occThen = avg(pairs.map(([, b]) => b!.occupancyPct));
      const priceNow = avg(pairs.map(([a]) => a.pricePerRoom));
      const priceThen = avg(pairs.map(([, b]) => b!.pricePerRoom));
      trend = {
        occupancyPts: occNow != null && occThen != null ? Math.round(occNow - occThen) : null,
        pricePct: priceNow != null && priceThen ? Math.round(((priceNow - priceThen) / priceThen) * 100) : null,
        periods: `${pairs[0][0].period}–${pairs.at(-1)![0].period}`,
      };
    }
  }
  return { months, annualOccupancyPct: annual == null ? null : Math.round(annual), trend, latestPeriod: latest };
}

/**
 * Etterspørselsindeks for en dato, glidende mellom månedene (midt i måneden = månedens indeks),
 * så prisen ikke hopper den 1. i hver måned. Null når vi mangler tall.
 */
export function demandIndexOn(months: { index: number | null }[], date: string): number | null {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const idx = (mm: number) => months[((mm - 1 + 12) % 12)]?.index ?? null;
  const here = idx(m);
  if (here == null) return null;
  const mid = (dim + 1) / 2;
  const otherMonth = d < mid ? m - 1 : m + 1;
  const other = idx(otherMonth);
  if (other == null) return here;
  // Andel av veien til nabomånedens midtpunkt.
  const t = d < mid ? (mid - d) / dim : (d - mid) / dim;
  return Math.round((here + (other - here) * Math.min(0.5, t)) * 1000) / 1000;
}

/** Det prismotoren trenger fra områdedataene. */
export type AreaDemand = {
  regionName: string;
  months: MonthProfile[];
  annualOccupancyPct: number;
};

export function areaDemandFrom(area: AreaData | null | undefined): AreaDemand | null {
  if (!area?.region || area.annualOccupancyPct == null || !area.months.some((m) => m.index != null)) return null;
  return { regionName: area.region.name, months: area.months, annualOccupancyPct: area.annualOccupancyPct };
}

/** Arrangementer per dato, for AI-en og visningen. */
export function eventsByDate(events: AreaEvent[]): Map<string, AreaEvent[]> {
  const map = new Map<string, AreaEvent[]>();
  for (const e of events) {
    if (!map.has(e.date)) map.set(e.date, []);
    map.get(e.date)!.push(e);
  }
  return map;
}

/** Det AI-en får av områdedataene (uten arrangementene, som står per natt i listen). */
export function aiArea(area: AreaData | null | undefined) {
  if (!area?.region || !area.months.length) return null;
  return {
    region: area.region.name,
    annualOccupancyPct: area.annualOccupancyPct,
    months: area.months.map(({ month, occupancyPct, pricePerRoom }) => ({ month, occupancyPct, pricePerRoom })),
    trend: area.trend,
  };
}
