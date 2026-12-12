import { getCurrency, getNumberLocale } from "@/lib/app/format";

/** Valutasymbolet slik språket skriver det («kr», «€»), til etiketter som «Pris per natt (kr)». */
export function currencySymbol(): string {
  try {
    const parts = new Intl.NumberFormat(getNumberLocale(), { style: "currency", currency: getCurrency() }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? getCurrency();
  } catch {
    return getCurrency();
  }
}
