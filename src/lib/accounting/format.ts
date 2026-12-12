import { getCurrency, getNumberLocale } from "../app/format";
import type { Currency } from "../billing/money";

/**
 * Beløp i regnskapet er heltall i minste enhet (øre/cent). Valutaen følger organisasjonen:
 * i dashboardet settes den av <AppI18n>/useCurrency(), i serverkomponenter utenfor dashboardet
 * (eierportal, utskrift) sendes den eksplisitt som andre argument.
 */
function fmt(minor: number, currency: Currency | undefined, digits: number, locale?: string): string {
  return new Intl.NumberFormat(locale ? (BCP[locale] ?? locale) : getNumberLocale(), {
    style: "currency",
    currency: currency ?? getCurrency(),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 100);
}

/** Øre → «1 234 kr» (hele kroner). Euro vises med cent når beløpet ikke er helt. */
export const nok = (minor: number, currency?: Currency, locale?: string) => {
  const c = currency ?? getCurrency();
  if (c === "EUR" && minor % 100 !== 0) return fmt(minor, c, 2, locale);
  return fmt(Math.round(minor / 100) * 100, c, 0, locale);
};

/** Øre → «1 234,50 kr» (for oppgjør og rapporter). */
export const nok2 = (minor: number, currency?: Currency, locale?: string) => fmt(minor, currency, 2, locale);

export const pctLabel = (n: number, locale?: string) => `${n.toLocaleString(bcp(locale), { maximumFractionDigits: 2 })} %`;

// ---------------------------------------------------------------------------
// Språk: datoer, månedsnavn og tall for dashbordspråket (nb, sv, da, fi, en).
// Uten `locale` brukes språket <AppI18n> har satt. Serverkomponenter sender språket selv.
// ---------------------------------------------------------------------------

const BCP: Record<string, string> = { nb: "nb-NO", sv: "sv-SE", da: "da-DK", fi: "fi-FI", en: "en-GB" };
const FROM_BCP: Record<string, UiLocale> = { "nb-NO": "nb", "sv-SE": "sv", "da-DK": "da", "fi-FI": "fi", "en-GB": "en" };
export type UiLocale = "nb" | "sv" | "da" | "fi" | "en";

const bcp = (locale?: string | null) => (locale ? (BCP[locale] ?? locale) : getNumberLocale());

/** Dashbordspråket som gjelder nå (satt av <AppI18n>). */
export const currentLocale = (): UiLocale => FROM_BCP[getNumberLocale()] ?? "nb";

/** Språk for en organisasjon uten eget valg: landets språk. */
export function localeForOrg(orgLocale?: string | null, country?: string | null): UiLocale {
  if (orgLocale && orgLocale in BCP) return orgLocale as UiLocale;
  return ({ NO: "nb", SE: "sv", DK: "da", FI: "fi" } as Record<string, UiLocale>)[(country ?? "").toUpperCase()] ?? "nb";
}

const utcDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
};
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** "2026-11" eller "2026-11-01" → «November 2026» på valgt språk. */
export function monthLabel(isoOrKey: string, locale?: string | null): string {
  return cap(new Intl.DateTimeFormat(bcp(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(utcDate(isoOrKey.length === 7 ? `${isoOrKey}-01` : isoOrKey)));
}

/** Månedsnavn med liten forbokstav (1–12). */
export function monthName(month: number, locale?: string | null): string {
  return new Intl.DateTimeFormat(bcp(locale), { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, month - 1, 1)));
}

/** ISO-dag → dato med år. Norsk: «24.12.2026» som før. */
export function dateLabel(iso: string, locale?: string | null): string {
  const l = bcp(locale);
  if (l === "nb-NO") {
    const [y, m, d] = iso.slice(0, 10).split("-");
    return `${d}.${m}.${y}`;
  }
  return new Intl.DateTimeFormat(l, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(utcDate(iso));
}

const NB_SHORT = ["jan", "feb", "mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "des"];

/** ISO-dag → kort dato uten år. Norsk: «24. des» som før. */
export function shortDateLabel(iso: string, locale?: string | null): string {
  const l = bcp(locale);
  if (l === "nb-NO") {
    const [, m, d] = iso.slice(0, 10).split("-").map(Number);
    return `${d}. ${NB_SHORT[m - 1]}`;
  }
  return new Intl.DateTimeFormat(l, { day: "numeric", month: "short", timeZone: "UTC" }).format(utcDate(iso));
}

/** Tidspunkt (ISO med klokkeslett) eller ISO-dag → kort dato, med klokkeslett når `withTime`. */
export function stampLabel(iso: string | null | undefined, withTime = false, locale?: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(bcp(locale), { day: "numeric", month: "short", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));
}

/** Tall med språkets desimaltegn. */
export const numLabel = (n: number, maxDigits = 2, locale?: string | null) => n.toLocaleString(bcp(locale), { maximumFractionDigits: maxDigits });

/** Valutasymbolet slik det skrives på språket («kr», «€»). */
export function currencySymbol(currency?: string | null, locale?: string | null): string {
  const part = new Intl.NumberFormat(bcp(locale), { style: "currency", currency: currency ?? getCurrency() }).formatToParts(0).find((x) => x.type === "currency");
  return part?.value ?? String(currency ?? getCurrency());
}
