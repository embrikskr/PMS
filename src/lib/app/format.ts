import { format, formatDistanceToNowStrict, type Locale as DateLocale } from "date-fns";
import { da, enGB, fi, nb as nbLocale, sv } from "date-fns/locale";

/**
 * Språk og valuta for dashboardet. Settes av <AppI18n> ut fra språkvalget (src/i18n) og
 * organisasjonens valuta. Kallstedene bruker kr()/num()/d() uten å vite om valuta eller språk.
 *
 * Serverkomponenter som ikke ligger under <AppI18n> (eierportal, utskrift, e-post) skal sende
 * valuta eksplisitt: money(beløp, "SEK", "sv").
 */
const dateLocales: Record<string, DateLocale> = { nb: nbLocale, sv, da, fi, en: enGB };
let nb: DateLocale = nbLocale;

export type CurrencyCode = "NOK" | "SEK" | "DKK" | "EUR";
export const CURRENCY_CODES: CurrencyCode[] = ["NOK", "SEK", "DKK", "EUR"];

/** BCP 47-kode for tallformat per dashbordspråk. */
const NUMBER_LOCALE: Record<string, string> = { nb: "nb-NO", sv: "sv-SE", da: "da-DK", fi: "fi-FI", en: "en-GB" };
/** Valuta som følger landet når organisasjonen ikke har valgt valuta selv. */
const CURRENCY_BY_COUNTRY: Record<string, CurrencyCode> = { NO: "NOK", SE: "SEK", DK: "DKK", FI: "EUR" };

let numberLocale = "nb-NO";
let currency: CurrencyCode = "NOK";

export function setDateLocale(locale: string) {
  nb = dateLocales[locale] ?? nbLocale;
  numberLocale = NUMBER_LOCALE[locale] ?? "nb-NO";
}

export function isCurrencyCode(v: unknown): v is CurrencyCode {
  return typeof v === "string" && (CURRENCY_CODES as string[]).includes(v.toUpperCase());
}

/** Valuta for en organisasjon: eget valg, ellers landets valuta, ellers NOK. */
export function currencyFor(orgCurrency?: string | null, country?: string | null): CurrencyCode {
  if (isCurrencyCode(orgCurrency)) return orgCurrency.toUpperCase() as CurrencyCode;
  return CURRENCY_BY_COUNTRY[(country ?? "").toUpperCase()] ?? "NOK";
}

/** Setter valutaen kr() bruker. Ukjent kode gir NOK. */
export function setCurrency(code?: string | null) {
  currency = isCurrencyCode(code) ? (code.toUpperCase() as CurrencyCode) : "NOK";
}

export const getCurrency = (): CurrencyCode => currency;
export const getNumberLocale = (): string => numberLocale;

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(locale: string, cur: CurrencyCode, digits: number) {
  const key = `${locale}|${cur}|${digits}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { style: "currency", currency: cur, minimumFractionDigits: digits, maximumFractionDigits: digits });
    formatters.set(key, f);
  }
  return f;
}

export interface MoneyOptions {
  /** true = alltid to desimaler, false = aldri. Standard: hele beløp for kroner, desimaler for euro når beløpet ikke er helt. */
  decimals?: boolean;
}

/**
 * Formaterer et beløp i hovedenhet (kroner/euro) med riktig symbol og plassering for språket.
 * `locale` er dashbordspråk (nb, sv, da, fi, en) eller en BCP 47-kode.
 */
export function money(amount: number, cur?: string | null, locale?: string | null, opts?: MoneyOptions): string {
  const c = isCurrencyCode(cur) ? (cur.toUpperCase() as CurrencyCode) : currency;
  const l = locale ? (NUMBER_LOCALE[locale] ?? locale) : numberLocale;
  const n = Number.isFinite(amount) ? amount : 0;
  // Euro-priser har ofte cent; kronebeløp vises som hele kroner slik dashboardet alltid har gjort.
  const wantDecimals = opts?.decimals ?? (c === "EUR" && Math.round(n * 100) % 100 !== 0);
  return formatter(l, c, wantDecimals ? 2 : 0).format(n);
}

/** Beløp i organisasjonens valuta. Navnet er historisk: brukes overalt i dashboardet. */
export const kr = (n: number) => money(n);

export const num = (n: number) => new Intl.NumberFormat(numberLocale).format(n);

export const pct = (n: number) => `${Math.round(n)} %`;

export const d = (date: Date, f = "d. MMM") => format(date, f, { locale: nb });

export const ago = (date: Date) => formatDistanceToNowStrict(date, { locale: nb, addSuffix: true });

export const range = (a: Date, b: Date) =>
  a.getMonth() === b.getMonth() ? `${format(a, "d.", { locale: nb })}–${format(b, "d. MMM", { locale: nb })}` : `${d(a)} – ${d(b)}`;

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export const statusTone = {
  bekreftet: "green",
  forespørsel: "amber",
  avbestilt: "red",
  innsjekket: "blue",
  fullført: "neutral",
} as const;
