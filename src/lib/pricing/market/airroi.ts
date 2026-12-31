import "server-only";

/**
 * Samletall for sammenlignbare boliger fra AirROI (https://www.airroi.com/api/documentation).
 * Nøkkel i AIRROI_API_KEY. Uten nøkkel brukes ingen markedstall (demoen viser eksempeltall).
 *
 * Vilkårene (airroi.com/tos, lest 31.12.2026) setter disse grensene, og koden følger dem:
 * - Bare samletall vises til kunder, aldri enkeltannonser (5.4, 5.10). Vi henter bare samletall.
 * - Kilden oppgis, og tallene omtales som anslag (5.10 b).
 * - Data lagres i maks 30 dager (10). Vi henter på nytt etter 25 og bruker aldri noe eldre enn 30.
 * - Data brukes ikke til å trene modeller (5.4 vi). AI-en får bare samletallene som grunnlag.
 *
 * Pris per 31.12.2026: 0,01 dollar for å slå opp stedet og 0,50 for månedstallene, per gruppe.
 * Hver gruppe hentes derfor omtrent én gang i måneden, uansett hvor mange hytter som bruker den.
 */
import { createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { MIN_LISTINGS, buildComps, exampleComps, type CompData, type CompGroup, type CompPoint } from "./comps";
import { SKI_DESTINATIONS } from "./ski";

const API = "https://api.airroi.com";
const DAY = 86_400_000;
const REFRESH_AFTER = 25 * DAY;
export const MAX_AGE = 30 * DAY;
const RETRY_AFTER_ERROR = 6 * 3_600_000;

/** data null = kilden hadde for få boliger, eller oppslaget feilet. Lagres så vi ikke betaler for samme svar igjen. */
export type CompRow = { data: CompData | null; fetchedAt: number; failed: boolean };
export type CompStore = { get(key: string): Promise<CompRow | null>; set(key: string, row: CompRow): Promise<void> };

const g = globalThis as unknown as { __compRows?: Map<string, CompRow>; __compInflight?: Map<string, Promise<CompData | null>> };
const rows = (g.__compRows ??= new Map());
const inflight = (g.__compInflight ??= new Map());

const memoryStore: CompStore = {
  get: async (k) => rows.get(k) ?? null,
  set: async (k, r) => void rows.set(k, r),
};

/** market_comps er felles for alle kunder (ingen kundedata) og leses bare av serveren. */
function dbStore(): CompStore {
  // Tabellen er ikke i de genererte typene ennå.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any;
  return {
    async get(key) {
      const { data, error } = await db.from("market_comps").select("data, failed, fetched_at").eq("group_key", key).maybeSingle();
      if (error) throw new Error(`market_comps: ${error.message}`);
      return data ? { data: data.data, failed: data.failed, fetchedAt: Date.parse(data.fetched_at) } : null;
    },
    async set(key, row) {
      const { error } = await db.from("market_comps").upsert({ group_key: key, data: row.data, failed: row.failed, fetched_at: new Date(row.fetchedAt).toISOString() }, { onConflict: "group_key" });
      if (error) throw new Error(`market_comps: ${error.message}`);
    },
  };
}

type Metric = { avg?: number | null; p50?: number | null } | null | undefined;
type MetricsResponse = { results?: { date?: string; occupancy?: Metric; average_daily_rate?: Metric; active_listings_count?: number | null }[] };

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);

export function parseMetrics(js: MetricsResponse): CompPoint[] {
  return (js.results ?? []).flatMap((r) =>
    typeof r.date === "string" && /^\d{4}-\d{2}/.test(r.date)
      ? [{ period: r.date.slice(0, 7), medianRate: num(r.average_daily_rate?.p50), occupancy: num(r.occupancy?.p50), listings: num(r.active_listings_count) }]
      : [],
  );
}

export function metricsFilter(group: CompGroup) {
  return {
    room_type: { eq: "entire_home" },
    bedrooms: group.bedrooms === 5 ? { gte: 5 } : group.bedrooms === 1 ? { lte: 1 } : { eq: group.bedrooms },
    // AirROI bruker Airbnbs egne typenavn. Må bekreftes med nøkkel (se docs/ai.md).
    ...(group.kind === "cabin" ? { listing_type: { eq: "Entire cabin" } } : {}),
  };
}

export async function fetchComps(group: CompGroup, key: string, now: Date, fetchImpl: typeof fetch = fetch): Promise<CompData | null> {
  const dest = SKI_DESTINATIONS.find((d) => d.id === group.destinationId);
  if (!dest) return null;
  const call = async (path: string, init?: RequestInit) => {
    const res = await fetchImpl(`${API}${path}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { "X-API-KEY": key, "Content-Type": "application/json", Accept: "application/json" } });
    if (!res.ok) throw new Error(`AirROI svarte ${res.status}`);
    return res.json();
  };
  const m = (await call(`/markets/lookup?lat=${dest.lat}&lng=${dest.lng}`)) as Record<string, string | null>;
  if (!m.country || !m.region || !m.locality) throw new Error("AirROI kjenner ikke stedet");
  // Hele kommunen (uten district): flere boliger og stødigere median.
  const market = { country: m.country, region: m.region, locality: m.locality };
  const metrics = (await call("/markets/metrics/all", { method: "POST", body: JSON.stringify({ market, filter: metricsFilter(group), currency: "native", num_months: 24 }) })) as MetricsResponse;
  return buildComps(group, parseMetrics(metrics), { source: "airroi", currency: "NOK", fetchedAt: now.toISOString() });
}

/** Tallene for en gruppe. Null = ingen nøkkel, for få boliger eller feil. Kaster aldri. */
export async function getComps(group: CompGroup | null, opts: { now?: Date; store?: CompStore; key?: string; fetchImpl?: typeof fetch } = {}): Promise<CompData | null> {
  if (!group) return null;
  const now = opts.now ?? new Date();
  const key = opts.key ?? process.env.AIRROI_API_KEY;
  if (!key) return isSupabaseConfigured ? null : exampleComps(group, now);
  const running = inflight.get(group.key);
  if (running) return running;
  const job = (async () => {
    // Uten et lager som virker, henter vi ikke: ellers ville hver serverprosess betalt for de samme tallene.
    const store = opts.store ?? (isSupabaseConfigured ? dbStore() : memoryStore);
    const row = await store.get(group.key);
    const age = row ? now.getTime() - row.fetchedAt : Infinity;
    if (row && age < (row.failed ? RETRY_AFTER_ERROR : REFRESH_AFTER)) return usable(row.data, now);
    try {
      const data = await fetchComps(group, key, now, opts.fetchImpl);
      if (!data) console.warn(`[pricing] AirROI har under ${MIN_LISTINGS} boliger i gruppen`, group.key);
      await store.set(group.key, { data, fetchedAt: now.getTime(), failed: false });
      return data;
    } catch (err) {
      console.warn("[pricing] AirROI feilet for", group.key, (err as Error).message);
      const old = usable(row?.data ?? null, now);
      await store.set(group.key, { data: old, fetchedAt: now.getTime(), failed: true });
      return old;
    }
  })()
    .catch((err) => {
      console.warn("[pricing] markedstall utilgjengelig", (err as Error).message);
      return null;
    })
    .finally(() => inflight.delete(group.key));
  inflight.set(group.key, job);
  return job;
}

/** Aldersgrensen i vilkårene følger tallene selv (data.fetchedAt), også når et nytt forsøk har feilet. */
function usable(data: CompData | null, now: Date): CompData | null {
  return data && now.getTime() - Date.parse(data.fetchedAt) < MAX_AGE ? data : null;
}

/** Vilkårene tillater lagring i maks 30 dager. Sletter tall som er eldre. Feiler stille (tabellen kan mangle). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function purgeOldComps(db: any, now: Date): Promise<void> {
  try {
    const { error } = await db.from("market_comps").delete().lt("data->>fetchedAt", new Date(now.getTime() - MAX_AGE).toISOString());
    if (error) console.warn("[pricing] market_comps:", error.message);
  } catch (err) {
    console.warn("[pricing] market_comps:", (err as Error).message);
  }
}
