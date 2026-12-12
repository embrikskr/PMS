import { addDaysISO, easterSunday, inMonthDayRange, isoWeek, type ISODate } from "./dates";
import type { HolidayKey } from "./settings";
import type { Locale } from "@/i18n/config";
import { pricingText } from "@/i18n/messages/app/pricing";

export type PropertyProfile = "cabin" | "city";

/** Norske navn på høytidene. Andre språk: pricingText[locale].engine.holidays. */
export const HOLIDAY_LABELS: Record<HolidayKey, string> = pricingText.nb.engine.holidays;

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

/** Hva slags kjent dato dette er. Brukes i begrunnelser og i oversikten på prissiden. */
export type KnownDateKind = "helligdag" | "skoleferie";

/**
 * Høytidsnøklene i prismotoren er perioder rundt faste datoer. De merkes som
 * helligdag eller skoleferie: aldri som «arrangement», det legger verten inn selv.
 */
export const HOLIDAY_KIND: Record<HolidayKey, KnownDateKind> = {
  easter: "skoleferie",
  winterBreak: "skoleferie",
  christmas: "skoleferie",
  newYear: "skoleferie",
  summerHoliday: "skoleferie",
  autumnBreak: "skoleferie",
  may17: "helligdag",
  ascension: "helligdag",
  whitsun: "helligdag",
};

/**
 * Norske offentlige fridager i et år (lov om helligdager og 1. og 17. mai), beregnet fra påskedag.
 * Navnene er norske som standard; `locale` gir dem på dashbordspråket.
 */
export function norwegianPublicHolidays(year: number, locale: Locale = "nb"): { date: ISODate; name: string }[] {
  const easter = easterSunday(year);
  const t = pricingText[locale].engine.publicHolidays;
  return [
    { date: `${year}-01-01`, name: t.newYearsDay },
    { date: addDaysISO(easter, -3), name: t.maundyThursday },
    { date: addDaysISO(easter, -2), name: t.goodFriday },
    { date: easter, name: t.easterSunday },
    { date: addDaysISO(easter, 1), name: t.easterMonday },
    { date: `${year}-05-01`, name: t.may1 },
    { date: `${year}-05-17`, name: t.may17 },
    { date: addDaysISO(easter, 39), name: t.ascensionDay },
    { date: addDaysISO(easter, 49), name: t.whitSunday },
    { date: addDaysISO(easter, 50), name: t.whitMonday },
    { date: `${year}-12-25`, name: t.christmasDay },
    { date: `${year}-12-26`, name: t.boxingDay },
  ].sort((a, b) => a.date.localeCompare(b.date));
}

/** Navnet på helligdagen, eller null. */
export function publicHolidayOn(date: ISODate, locale: Locale = "nb"): string | null {
  return norwegianPublicHolidays(Number(date.slice(0, 4)), locale).find((h) => h.date === date)?.name ?? null;
}

/**
 * Norske skoleferier. Datoene varierer litt mellom fylker og kommuner, så dette er de
 * vanlige ukene: vinterferie uke 8–9, høstferie uke 40–41, juleferie, påskeferie og sommerferie.
 */
export function schoolHolidayOn(date: ISODate, locale: Locale = "nb"): string | null {
  const t = pricingText[locale].engine.school;
  const easter = easterSunday(Number(date.slice(0, 4)));
  if (date >= addDaysISO(easter, -8) && date <= addDaysISO(easter, 1)) return t.easter;
  const week = isoWeek(date);
  if (week === 8 || week === 9) return t.winter;
  if (week === 40 || week === 41) return t.autumn;
  if (inMonthDayRange(date, "06-21", "08-17")) return t.summer;
  if (inMonthDayRange(date, "12-21", "01-02")) return t.christmas;
  return null;
}

export interface KnownPeriod {
  kind: KnownDateKind;
  name: string;
  from: ISODate;
  /** Til og med. */
  to: ISODate;
}

/** Helligdager og skoleferier i perioden, sammenslått til perioder og sortert på startdato. */
export function knownPeriods(from: ISODate, days: number, locale: Locale = "nb"): KnownPeriod[] {
  const out: KnownPeriod[] = [];
  const open = new Map<string, KnownPeriod>();
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(from, i);
    const today: [KnownDateKind, string | null][] = [
      ["helligdag", publicHolidayOn(date, locale)],
      ["skoleferie", schoolHolidayOn(date, locale)],
    ];
    const seen = new Set<string>();
    for (const [kind, name] of today) {
      if (!name) continue;
      const key = `${kind}:${name}`;
      seen.add(key);
      const cur = open.get(key);
      if (cur) cur.to = date;
      else {
        const p = { kind, name, from: date, to: date };
        open.set(key, p);
        out.push(p);
      }
    }
    for (const key of [...open.keys()]) if (!seen.has(key)) open.delete(key);
  }
  return out.sort((a, b) => a.from.localeCompare(b.from) || a.kind.localeCompare(b.kind));
}
