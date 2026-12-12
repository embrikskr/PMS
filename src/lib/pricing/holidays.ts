import { addDaysISO, easterSunday, inMonthDayRange, isoWeek, type ISODate } from "./dates";
import type { HolidayKey } from "./settings";

export type PropertyProfile = "cabin" | "city";

export const HOLIDAY_LABELS: Record<HolidayKey, string> = {
  easter: "Påske",
  winterBreak: "Vinterferie",
  christmas: "Jul",
  newYear: "Nyttår",
  summerHoliday: "Fellesferie",
  may17: "17. mai",
  ascension: "Kristi himmelfart",
  whitsun: "Pinse",
  autumnBreak: "Høstferie",
};

/** Standard tillegg (prosent) per høytid. Hytter: vinter og påske; byleiligheter: sommer og 17. mai. */
export const DEFAULT_HOLIDAY_PCT: Record<PropertyProfile, Record<HolidayKey, number>> = {
  cabin: {
    easter: 45,
    winterBreak: 30,
    christmas: 30,
    newYear: 40,
    summerHoliday: 15,
    may17: 10,
    ascension: 15,
    whitsun: 15,
    autumnBreak: 15,
  },
  city: {
    easter: 5,
    winterBreak: 0,
    christmas: 0,
    newYear: 20,
    summerHoliday: 15,
    may17: 25,
    ascension: 10,
    whitsun: 10,
    autumnBreak: 5,
  },
};

export function profileFor(propertyType: string | null | undefined): PropertyProfile {
  return propertyType === "cabin" || propertyType === "house" || propertyType === "villa" ? "cabin" : "city";
}

/** Hvilke norske/nordiske høytider faller natten som starter på denne datoen inn i? */
export function holidaysOn(date: ISODate): HolidayKey[] {
  const year = Number(date.slice(0, 4));
  const easter = easterSunday(year);
  const out: HolidayKey[] = [];
  // Påske: fredagen før palmesøndag til 2. påskedag.
  if (date >= addDaysISO(easter, -9) && date <= addDaysISO(easter, 1)) out.push("easter");
  const ascension = addDaysISO(easter, 39);
  if (date >= addDaysISO(ascension, -1) && date <= addDaysISO(ascension, 3)) out.push("ascension");
  const whitsun = addDaysISO(easter, 49);
  if (date >= addDaysISO(whitsun, -2) && date <= addDaysISO(whitsun, 1)) out.push("whitsun");
  const week = isoWeek(date);
  if (week === 8 || week === 9) out.push("winterBreak");
  if (week === 40 || week === 41) out.push("autumnBreak");
  if (week >= 28 && week <= 31) out.push("summerHoliday");
  if (inMonthDayRange(date, "05-15", "05-17")) out.push("may17");
  if (inMonthDayRange(date, "12-20", "12-27")) out.push("christmas");
  if (inMonthDayRange(date, "12-28", "01-01")) out.push("newYear");
  return out;
}
