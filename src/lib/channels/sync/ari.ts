import { addDays } from "../dates";
import type { AvailabilityUpdate, ISODate, RestrictionUpdate, StayRecord } from "../types";

export interface CalendarDay {
  date: ISODate;
  price: string | null;
  minStay: number | null;
  closed: boolean;
}

/**
 * Regner ut tilgjengelighet per dag (1 = ledig, 0 = opptatt) for en enhet
 * og slår like dager sammen til perioder, slik Channex ønsker dem.
 */
export function buildAvailability(
  unitId: string,
  stays: StayRecord[],
  from: ISODate,
  to: ISODate,
): AvailabilityUpdate[] {
  const busy = new Set<ISODate>();
  for (const s of stays) {
    if (s.unitId !== unitId) continue;
    for (let d = s.checkIn; d < s.checkOut; d = addDays(d, 1)) busy.add(d);
  }
  const out: AvailabilityUpdate[] = [];
  for (let d = from; d < to; d = addDays(d, 1)) {
    const availability = busy.has(d) ? 0 : 1;
    const last = out[out.length - 1];
    if (last && last.availability === availability && addDays(last.dateTo, 1) === d) {
      last.dateTo = d;
    } else {
      out.push({ unitId, dateFrom: d, dateTo: d, availability });
    }
  }
  return out;
}

/** Slår sammen påfølgende kalenderdager med lik pris/minimumsopphold/stengt. */
export function buildRestrictions(
  unitId: string,
  ratePlanId: string,
  days: CalendarDay[],
): RestrictionUpdate[] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const out: RestrictionUpdate[] = [];
  for (const day of sorted) {
    if (day.price == null && day.minStay == null && !day.closed) continue;
    const next: RestrictionUpdate = {
      unitId,
      ratePlanId,
      dateFrom: day.date,
      dateTo: day.date,
      ...(day.price != null ? { rate: day.price } : {}),
      ...(day.minStay != null ? { minStay: day.minStay } : {}),
      stopSell: day.closed,
    };
    const last = out[out.length - 1];
    if (
      last &&
      addDays(last.dateTo, 1) === day.date &&
      last.rate === next.rate &&
      last.minStay === next.minStay &&
      last.stopSell === next.stopSell
    ) {
      last.dateTo = day.date;
    } else {
      out.push(next);
    }
  }
  return out;
}

/**
 * Dager verten har sperret manuelt i kalenderen (unit_calendar.closed), slått sammen til
 * sammenhengende perioder som «opptatt». Dager som allerede dekkes av et opphold tas ikke med.
 * Sperringer importert fra en kanal lagres som opphold (kind "block") med kanalen på, ikke som
 * closed-dager, så disse periodene kan aldri være et ekko av kanalens egen kalender.
 */
export function closedBlocks(unitId: string, days: CalendarDay[], stays: StayRecord[] = []): StayRecord[] {
  const busy = new Set<ISODate>();
  for (const s of stays) {
    if (s.unitId !== unitId) continue;
    for (let d = s.checkIn; d < s.checkOut; d = addDays(d, 1)) busy.add(d);
  }
  const closed = [...new Set(days.filter((d) => d.closed && !busy.has(d.date)).map((d) => d.date))].sort();
  const out: StayRecord[] = [];
  for (const d of closed) {
    const last = out[out.length - 1];
    if (last && last.checkOut === d) last.checkOut = addDays(d, 1);
    else out.push({ id: `sperret-${unitId}-${d}`, unitId, checkIn: d, checkOut: addDays(d, 1), status: "confirmed", kind: "block", channel: "direct", externalRef: null, source: "manual" });
  }
  return out;
}
