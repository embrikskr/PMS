/**
 * Beløp og datoer for betalingssidene i dashbordet. Beløp ligger i øre og går gjennom money()
 * i src/lib/app/format.ts, med språket sendt inn (serverkomponenter deler ikke klientens tilstand).
 */
import { money } from "@/lib/app/format";
import type { Locale } from "@/i18n/config";

const BCP47: Record<Locale, string> = { nb: "nb-NO", sv: "sv-SE", da: "da-DK", fi: "fi-FI", en: "en-GB" };

/** Beløp i øre. Desimaler vises når beløpet ikke er helt, eller når `decimals` er satt. */
export function minorMoney(minor: number, currency: string, locale: Locale, opts?: { decimals?: boolean }): string {
  return money(minor / 100, currency, locale, { decimals: opts?.decimals ?? minor % 100 !== 0 });
}

/** ISO-dag (YYYY-MM-DD) eller tidspunkt, formatert etter dashbordspråket. */
export function isoDate(iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  return date.toLocaleDateString(BCP47[locale], opts);
}

export function percent(rate: number, locale: Locale): string {
  return `${(rate * 100).toLocaleString(BCP47[locale], { maximumFractionDigits: 1 })} %`;
}

/** Enheten i etiketter som «Pris per natt (kr)». */
export function currencyUnit(currency: string): string {
  return currency === "EUR" ? "€" : "kr";
}

/**
 * Abonnementsprisen er i norske kroner uansett språk (ikke omregnet). Norsk: «149 kr».
 * Andre språk: «149 NOK», så ingen tror beløpet er i egen valuta.
 */
export function nokPrice(minor: number, locale: Locale): string {
  if (locale === "nb") return minorMoney(minor, "NOK", "nb");
  const decimals = minor % 100 !== 0 ? 2 : 0;
  return `${(minor / 100).toLocaleString(BCP47[locale], { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} NOK`;
}
