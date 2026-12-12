/**
 * Datomønstre og små formathjelpere for kalender, bookinger, prising og rapporter.
 * Norsk er uendret; de andre språkene får sin vanlige skrivemåte («5 jan» på svensk, «5.1.» på finsk).
 * Alt går gjennom d()/num() i src/lib/app/format.ts, som følger valgt språk og valuta.
 */
import type { Locale } from "@/i18n/config";
import { d, getCurrency, getNumberLocale } from "@/lib/app/format";

export interface DateFmt {
  /** 5. jan */
  dm: string;
  /** 5. januar */
  dmLong: string;
  /** man 5. jan */
  wdm: string;
  /** mandag 5. januar */
  wdmLong: string;
  /** 5. jan 2026 */
  dmy: string;
  /** Bare dagen, første del av et intervall i samme måned: «5.» */
  day: string;
  /** 05.01.2026 */
  numeric: string;
  /** 05.01 */
  numericShort: string;
}

const nordic: DateFmt = { dm: "d. MMM", dmLong: "d. MMMM", wdm: "EEE d. MMM", wdmLong: "EEEE d. MMMM", dmy: "d. MMM yyyy", day: "d.", numeric: "dd.MM.yyyy", numericShort: "dd.MM" };
const plain: DateFmt = { dm: "d MMM", dmLong: "d MMMM", wdm: "EEE d MMM", wdmLong: "EEEE d MMMM", dmy: "d MMM yyyy", day: "d", numeric: "dd/MM/yyyy", numericShort: "dd/MM" };

export const dateFmt: Record<Locale, DateFmt> = {
  nb: nordic,
  da: nordic,
  sv: { ...plain, numeric: "yyyy-MM-dd", numericShort: "d/M" },
  fi: { dm: "d.M.", dmLong: "d. MMMM", wdm: "EEE d.M.", wdmLong: "EEEE d. MMMM", dmy: "d.M.yyyy", day: "d.", numeric: "d.M.yyyy", numericShort: "d.M." },
  en: plain,
};

/** Måned og år («januar 2026»). LLLL er månedsnavnet alene, så finsk ikke får partitiv. */
export const MONTH_YEAR = "LLLL yyyy";
/** Kort månedsnavn alene («jan»). */
export const MONTH_SHORT = "LLL";

/** «5.–8. jan» i samme måned, ellers «28. jan – 2. feb». */
export function rangeOf(a: Date, b: Date, locale: Locale): string {
  const f = dateFmt[locale];
  return a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? `${d(a, f.day)}–${d(b, f.dm)}` : `${d(a, f.dm)} – ${d(b, f.dm)}`;
}

/** Valutasymbolet slik det skrives på valgt språk («kr», «€»). */
export function currencyUnit(): string {
  const parts = new Intl.NumberFormat(getNumberLocale(), { style: "currency", currency: getCurrency() }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? getCurrency();
}

/** Desimaltall med fast antall desimaler på valgt språk («4,67»). */
export function dec(n: number, digits: number): string {
  return new Intl.NumberFormat(getNumberLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}
