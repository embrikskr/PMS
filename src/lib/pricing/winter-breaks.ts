/**
 * Vinterferier i landene som sender flest skigjester til Norge: Danmark, Sverige og Nederland.
 * De norske står i holidays.ts.
 *
 * Kilder (hentet 31.12.2026):
 * - Nederland: government.nl, fastsatte datoer for 2027 og 2028.
 * - Danmark 2027: kommunenes ferieplaner (de fleste uke 7, blant annet Odense og Aalborg uke 8).
 * - Sverige 2027: kommunenes läsårstider (uke 7–10 etter landsdel).
 * Danmark og Sverige bruker de samme ukene hvert år. År uten bekreftede datoer er merket estimated.
 */
import { addDaysISO, isoWeek, parseISO, weekday, type ISODate } from "./dates";

export const BREAK_COUNTRIES = ["dk", "se", "nl"] as const;
export type BreakCountry = (typeof BREAK_COUNTRIES)[number];

export type WinterBreak = {
  country: BreakCountry;
  /** Første feriedag (lørdag). */
  from: ISODate;
  /** Siste feriedag (søndag). */
  to: ISODate;
  /** Hvem som har fri, som stedsnavn. */
  regions: string;
  /** 1 = full virkning på prisen, 0,5 = få eller langveisfarende gjester. */
  weight: number;
  estimated: boolean;
};

/** Mandagen i en ISO-uke. */
function mondayOfWeek(year: number, week: number): ISODate {
  const jan4 = `${year}-01-04`;
  return addDaysISO(jan4, -((weekday(jan4) + 6) % 7) + (week - 1) * 7);
}

const byWeek = (year: number, country: BreakCountry, week: number, regions: string, weight = 1): WinterBreak => {
  const mon = mondayOfWeek(year, week);
  return { country, from: addDaysISO(mon, -2), to: addDaysISO(mon, 6), regions, weight, estimated: year !== 2027 };
};

const NL: Record<number, Omit<WinterBreak, "country" | "weight" | "estimated">[]> = {
  2027: [
    { from: "2027-02-13", to: "2027-02-21", regions: "Zuid" },
    { from: "2027-02-20", to: "2027-02-28", regions: "Noord, Midden" },
  ],
  2028: [
    { from: "2028-02-19", to: "2028-02-27", regions: "Noord" },
    { from: "2028-02-26", to: "2028-03-05", regions: "Midden, Zuid" },
  ],
};

export function winterBreaks(year: number): WinterBreak[] {
  const nl: WinterBreak[] = NL[year]
    ? NL[year].map((b) => ({ ...b, country: "nl", weight: 1, estimated: false }))
    : [byWeek(year, "nl", 8, "Noord, Midden, Zuid"), byWeek(year, "nl", 9, "Noord, Midden, Zuid")];
  return [
    byWeek(year, "dk", 7, "København, Aarhus m.fl."),
    byWeek(year, "dk", 8, "Odense, Aalborg"),
    byWeek(year, "se", 7, "Göteborg, Borås, Jönköping"),
    byWeek(year, "se", 8, "Malmö, Linköping, Uppsala"),
    byWeek(year, "se", 9, "Stockholm, Karlstad, Falun"),
    byWeek(year, "se", 10, "Umeå, Östersund, Sundsvall", 0.5),
    ...nl,
  ].sort((a, b) => a.from.localeCompare(b.from) || a.country.localeCompare(b.country));
}

const cache = new Map<number, WinterBreak[]>();
function cachedBreaks(year: number) {
  if (!cache.has(year)) cache.set(year, winterBreaks(year));
  return cache.get(year)!;
}

/** Vinterferiene natten hører til. Siste ferienatt er natten til søndag. */
export function winterBreaksOn(date: ISODate): WinterBreak[] {
  const week = isoWeek(date);
  if (week < 6 || week > 11) return [];
  return cachedBreaks(parseISO(date).getUTCFullYear()).filter((b) => date >= b.from && date < b.to);
}

export function winterBreaksBetween(from: ISODate, to: ISODate): WinterBreak[] {
  const years = [...new Set([Number(from.slice(0, 4)), Number(to.slice(0, 4))])];
  return years.flatMap(cachedBreaks).filter((b) => b.to >= from && b.from <= to);
}
