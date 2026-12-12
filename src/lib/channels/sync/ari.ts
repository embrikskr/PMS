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
