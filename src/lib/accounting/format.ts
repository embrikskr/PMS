import { getCurrency, getNumberLocale } from "../app/format";
import type { Currency } from "../billing/money";

/**
 * Beløp i regnskapet er heltall i minste enhet (øre/cent). Valutaen følger organisasjonen:
 * i dashboardet settes den av <AppI18n>/useCurrency(), i serverkomponenter utenfor dashboardet
 * (eierportal, utskrift) sendes den eksplisitt som andre argument.
 */
function fmt(minor: number, currency: Currency | undefined, digits: number, locale?: string): string {
  return new Intl.NumberFormat(locale ?? getNumberLocale(), {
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

export const pctLabel = (n: number) => `${n.toLocaleString("nb-NO", { maximumFractionDigits: 2 })} %`;
