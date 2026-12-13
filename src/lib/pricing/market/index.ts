import "server-only";

/** Samler områdedata for én eiendom: SSB-belegg for regionen og arrangementer i nærheten. */
import { buildProfile, type AreaData } from "./area";
import { regionFor, regionName } from "./regions";
import { fetchRegionMonths } from "./ssb";
import { fetchAreaEvents } from "./ticketmaster";

export type { AreaData } from "./area";

const COUNTRY_CODES: Record<string, string> = { norge: "NO", norway: "NO", no: "NO", sverige: "SE", sweden: "SE", se: "SE", danmark: "DK", denmark: "DK", dk: "DK", finland: "FI", fi: "FI" };

export async function getAreaData(
  place: { city?: string | null; country?: string | null; regionOverride?: string | null; lat?: number | null; lng?: number | null },
  range: { from: string; to: string },
  opts: { signal?: AbortSignal; events?: boolean } = {},
): Promise<AreaData> {
  const code = regionFor({ city: place.city, country: place.country, override: place.regionOverride });
  const [months, events] = await Promise.all([
    code ? fetchRegionMonths(code, { signal: opts.signal }) : Promise.resolve(null),
    opts.events === false
      ? Promise.resolve({ configured: false, items: [] })
      : fetchAreaEvents(
          { city: place.city, lat: place.lat, lng: place.lng, countryCode: COUNTRY_CODES[(place.country ?? "").toLowerCase()] ?? null },
          range,
          { signal: opts.signal },
        ),
  ]);
  const profile = months ? buildProfile(months.points) : { months: [], annualOccupancyPct: null, trend: null, latestPeriod: null };
  return {
    region: code ? { code, name: regionName(code)! } : null,
    source: months?.source ?? null,
    ...profile,
    events,
  };
}
