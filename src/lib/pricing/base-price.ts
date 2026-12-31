/**
 * Hjelp til å sette grunnpris ut fra egne bookinger siste 12 måneder og SSB-sesongen i området.
 * Ren funksjon. Grunnprisen er prisen for en «vanlig» natt før helg, høytid og sesong legges på.
 *
 * 1. Snittpris per natt (ADR) fra egne bookinger, der hver natt deles på områdets sesongfaktor
 *    (samme formel som prismotoren), så en høysesong-natt ikke drar grunnprisen opp.
 * 2. Justeres etter belegg mot målet: høyt belegg betyr at prisen tåler å gå opp, lavt at den bør ned.
 * 3. Hotellprisen i området (SSB) vises bare som sammenligning, ikke i utregningen.
 */
import { demandIndexOn, type MonthProfile } from "./market/area";

export type StayForBase = { checkIn: string; checkOut: string; accommodation: number };

export type BasePriceHelp = {
  /** Null når vi har for lite egne data. */
  suggested: number | null;
  adr: number | null;
  /** ADR med sesongen trukket ut. */
  neutralAdr: number | null;
  nights: number;
  occupancyPct: number | null;
  targetPct: number;
  occupancyAdjustPct: number;
  /** SSB: snittpris per hotellrom i området gjennom året. */
  hotelAvg: number | null;
  minNightsNeeded: number;
};

const DAY = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

export function suggestBasePrice(input: {
  today: string;
  stays: StayForBase[];
  targetOccupancyPct: number;
  area?: { months: MonthProfile[]; strengthPct: number; maxAdjustPct: number; enabled: boolean } | null;
  /** Sesongen prismotoren bruker når den ikke er hotellbelegget (sammenlignbare boliger). Trekkes ut i stedet for area. */
  season?: { months: { index: number | null }[]; strengthPct: number; maxAdjustPct: number } | null;
  roundTo?: number;
  minNights?: number;
}): BasePriceHelp {
  const season = input.season ?? (input.area?.enabled ? input.area : null);
  const from = addDays(input.today, -365);
  const minNights = input.minNights ?? 20;
  let nights = 0;
  let revenue = 0;
  let neutral = 0;
  let firstNight: string | null = null;
  for (const s of input.stays) {
    const n = Math.round((Date.parse(s.checkOut) - Date.parse(s.checkIn)) / DAY);
    if (n <= 0 || !(s.accommodation > 0)) continue;
    const perNight = s.accommodation / n;
    for (let i = 0; i < n; i++) {
      const d = addDays(s.checkIn, i);
      if (d < from || d >= input.today) continue;
      nights++;
      revenue += perNight;
      let factor = 1;
      if (season) {
        const idx = demandIndexOn(season.months, d);
        if (idx != null) factor = 1 + Math.max(-season.maxAdjustPct, Math.min(season.maxAdjustPct, (idx - 1) * season.strengthPct)) / 100;
      }
      neutral += perNight / factor;
      if (!firstNight || d < firstNight) firstNight = d;
    }
  }
  const hotel = input.area?.months.map((m) => m.pricePerRoom).filter((x): x is number => x != null) ?? [];
  const hotelAvg = hotel.length ? Math.round(hotel.reduce((a, b) => a + b, 0) / hotel.length) : null;
  const window = firstNight ? Math.max(30, Math.round((Date.parse(input.today) - Date.parse(firstNight)) / DAY)) : 365;
  const occ = nights ? Math.min(100, Math.round((nights / Math.min(365, window)) * 100)) : null;
  const adjust = occ == null ? 0 : Math.round(Math.max(-15, Math.min(15, (occ - input.targetOccupancyPct) * 0.5)));
  const round = input.roundTo ?? 50;
  const neutralAdr = nights ? neutral / nights : null;
  return {
    suggested: nights >= minNights && neutralAdr ? Math.max(round, Math.round((neutralAdr * (1 + adjust / 100)) / round) * round) : null,
    adr: nights ? Math.round(revenue / nights) : null,
    neutralAdr: neutralAdr == null ? null : Math.round(neutralAdr),
    nights,
    occupancyPct: occ,
    targetPct: input.targetOccupancyPct,
    occupancyAdjustPct: adjust,
    hotelAvg,
    minNightsNeeded: minNights,
  };
}
