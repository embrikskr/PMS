import "server-only";

/**
 * Arrangementer i nærheten fra Ticketmaster Discovery API (gratis nøkkel, 5000 kall per døgn).
 * https://developer.ticketmaster.com · Nøkkel i TICKETMASTER_API_KEY. Uten nøkkel: ingen arrangementer.
 *
 * Dekker det som selges via Ticketmaster (konserter, sport, teater, store festivaler). Lokale
 * arrangementer som selges andre steder (f.eks. Tikkio, Ticketco, egne nettsider) kommer ikke med:
 * dem legger verten inn selv under «Egne arrangementer».
 */
import type { AreaEvent } from "./area";

const HOUR = 3_600_000;
type Cached = { at: number; items: AreaEvent[] };
const g = globalThis as unknown as { __tmCache?: Map<string, Cached> };
const cache: Map<string, Cached> = (g.__tmCache ??= new Map());

export const isTicketmasterConfigured = () => !!process.env.TICKETMASTER_API_KEY;

type TmEvent = {
  name?: string;
  url?: string;
  dates?: { start?: { localDate?: string } };
  classifications?: { segment?: { name?: string } }[];
  _embedded?: { venues?: { name?: string; city?: { name?: string } }[] };
};

export function mapEvents(json: unknown): AreaEvent[] {
  const list = ((json as { _embedded?: { events?: TmEvent[] } })?._embedded?.events ?? []) as TmEvent[];
  const seen = new Set<string>();
  const out: AreaEvent[] = [];
  for (const e of list) {
    const date = e.dates?.start?.localDate;
    if (!e.name || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const venue = e._embedded?.venues?.[0];
    // Samme arrangement selges ofte som flere billettyper: ta det med én gang per dag og sted.
    const key = `${date}|${e.name.toLowerCase()}|${venue?.name ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      date,
      name: e.name.slice(0, 120),
      venue: venue?.name?.slice(0, 80) ?? null,
      city: venue?.city?.name?.slice(0, 60) ?? null,
      url: e.url && /^https:\/\//.test(e.url) ? e.url : null,
      segment: e.classifications?.[0]?.segment?.name ?? null,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export async function fetchAreaEvents(
  place: { city?: string | null; countryCode?: string | null; lat?: number | null; lng?: number | null },
  range: { from: string; to: string },
  opts: { signal?: AbortSignal; fetchImpl?: typeof fetch; radiusKm?: number } = {},
): Promise<{ configured: boolean; items: AreaEvent[]; error?: string | null }> {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) return { configured: false, items: [] };
  if (place.lat == null && !place.city) return { configured: true, items: [] };
  const q = new URLSearchParams({
    apikey: key,
    size: "200",
    sort: "date,asc",
    startDateTime: `${range.from}T00:00:00Z`,
    endDateTime: `${range.to}T23:59:59Z`,
    locale: "*",
  });
  if (place.lat != null && place.lng != null) {
    q.set("latlong", `${place.lat},${place.lng}`);
    q.set("radius", String(opts.radiusKm ?? 30));
    q.set("unit", "km");
  } else {
    q.set("city", String(place.city));
    if (place.countryCode) q.set("countryCode", place.countryCode);
  }
  const cacheKey = [...q.entries()].filter(([k]) => k !== "apikey").map(([k, v]) => `${k}=${v}`).join("&");
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < 12 * HOUR) return { configured: true, items: hit.items };
  try {
    const res = await (opts.fetchImpl ?? fetch)(`https://app.ticketmaster.com/discovery/v2/events.json?${q}`, {
      signal: opts.signal ?? AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Ticketmaster svarte ${res.status}`);
    const items = mapEvents(await res.json());
    cache.set(cacheKey, { at: Date.now(), items });
    return { configured: true, items };
  } catch (err) {
    return { configured: true, items: [], error: (err as Error).message };
  }
}
