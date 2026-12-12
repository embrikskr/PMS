/**
 * Pengebeløp lagres alltid som heltall i minste enhet (øre / cent),
 * slik både Stripe og Vipps MobilePay forventer. Aldri flyttall for penger.
 */
export type Currency = "NOK" | "SEK" | "DKK" | "EUR";

export const CURRENCIES: Currency[] = ["NOK", "SEK", "DKK", "EUR"];

export interface Money {
  /** Beløp i minste enhet (øre). */
  amount: number;
  currency: Currency;
}

/** Runder til nærmeste hele øre, halvveis bort fra null (vanlig kommersiell avrunding). */
export function roundMinor(value: number): number {
  return value < 0 ? -Math.round(-value) : Math.round(value);
}

export function toMinor(major: number): number {
  return roundMinor(major * 100);
}

export function toMajor(minor: number): number {
  return minor / 100;
}

const LOCALE_BY_CURRENCY: Record<Currency, string> = {
  NOK: "nb-NO",
  SEK: "sv-SE",
  DKK: "da-DK",
  EUR: "fi-FI",
};

/** Formaterer f.eks. 129900 NOK som «1 299,00 kr». */
export function formatMoney(minor: number, currency: Currency, opts?: { decimals?: boolean }): string {
  const decimals = opts?.decimals ?? minor % 100 !== 0;
  return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency], {
    style: "currency",
    currency,
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(minor / 100);
}

/** Fordeler et beløp proporsjonalt på vekter uten å miste øre (største rest-metoden). */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const floored = raw.map(Math.floor);
  let rest = total - floored.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (rest <= 0) break;
    floored[i] += 1;
    rest -= 1;
  }
  return floored;
}
