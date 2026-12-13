import "server-only";

/**
 * Henter rombelegg og pris per rom fra SSB (tabell 14176, åpent API uten nøkkel).
 * https://data.ssb.no/api/pxwebapi/v2/tables/14176 · Lisens NLOD/CC BY 4.0 («Kilde: SSB»).
 *
 * Svarer ikke SSB (nede, eller ingen nett, som i enkelte testmiljøer), brukes et lagret
 * utdrag for noen regioner. Utdraget er merket «snapshot» så det vises ærlig i dashbordet.
 */
import type { MonthPoint } from "./area";
import { SSB_SNAPSHOT } from "./ssb-snapshot";

const TABLE = "14176";
const DAY = 86_400_000;

type Cached = { at: number; points: MonthPoint[] };
const g = globalThis as unknown as { __ssbCache?: Map<string, Cached> };
const cache: Map<string, Cached> = (g.__ssbCache ??= new Map());

export function ssbUrl(regionCode: string, months = 36) {
  const q = new URLSearchParams({ lang: "no", outputFormat: "json-stat2" });
  q.set("valueCodes[ContentsCode]", "KapasitetRom,PrisRom");
  q.set("valueCodes[Region]", regionCode);
  q.set("valueCodes[Tid]", `top(${months})`);
  return `https://data.ssb.no/api/pxwebapi/v2/tables/${TABLE}/data?${q}`;
}

type JsonStat = {
  id: string[];
  size: number[];
  value: (number | null)[];
  dimension: Record<string, { category: { index: Record<string, number> | string[] } }>;
};

const indexOf = (cat: Record<string, number> | string[]): Record<string, number> =>
  Array.isArray(cat) ? Object.fromEntries(cat.map((k, i) => [k, i])) : cat;

/** Leser json-stat2-svaret til én rad per måned. */
export function parseJsonStat(js: JsonStat): MonthPoint[] {
  const dims = js.id;
  const strides = dims.map((_, i) => js.size.slice(i + 1).reduce((a, b) => a * b, 1));
  const at = (sel: Record<string, string>) => {
    let off = 0;
    dims.forEach((dim, i) => {
      const idx = indexOf(js.dimension[dim].category.index);
      const key = sel[dim] ?? Object.keys(idx)[0];
      off += (idx[key] ?? 0) * strides[i];
    });
    const v = js.value[off];
    return v == null || !Number.isFinite(Number(v)) ? null : Number(v);
  };
  const periods = Object.keys(indexOf(js.dimension.Tid.category.index));
  return periods.map((period) => ({
    period,
    occupancyPct: at({ Tid: period, ContentsCode: "KapasitetRom" }),
    pricePerRoom: at({ Tid: period, ContentsCode: "PrisRom" }),
  }));
}

/** Månedstall for en region. Hurtiglagres et døgn per serverprosess. */
export async function fetchRegionMonths(regionCode: string, opts: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {}): Promise<{ points: MonthPoint[]; source: "live" | "snapshot" } | null> {
  const hit = cache.get(regionCode);
  if (hit && Date.now() - hit.at < DAY) return { points: hit.points, source: "live" };
  try {
    const res = await (opts.fetchImpl ?? fetch)(ssbUrl(regionCode), {
      signal: opts.signal ?? AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
      next: { revalidate: 86_400 },
    } as RequestInit);
    if (!res.ok) throw new Error(`SSB svarte ${res.status}`);
    const points = parseJsonStat((await res.json()) as JsonStat);
    if (!points.some((p) => p.occupancyPct != null)) throw new Error("SSB har ingen tall for regionen");
    cache.set(regionCode, { at: Date.now(), points });
    return { points, source: "live" };
  } catch (err) {
    const snap = SSB_SNAPSHOT.regions[regionCode];
    if (snap) return { points: snap, source: "snapshot" };
    console.warn("[pricing] SSB-tall ikke tilgjengelig for", regionCode, (err as Error).message);
    return null;
  }
}
