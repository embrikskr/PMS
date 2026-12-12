import type { Addon, AddonUnit, CabinSettings } from "./types";

/** Antall enheter av et tillegg for et opphold. */
export function addonQuantity(unit: AddonUnit, chosen: number, stay: { nights: number; guests: number }): number {
  if (unit === "per_natt") return chosen > 0 ? stay.nights : 0;
  if (unit === "per_person") return Math.min(Math.max(0, Math.round(chosen)), stay.guests);
  if (unit === "per_opphold") return chosen > 0 ? 1 : 0;
  return Math.max(0, Math.min(20, Math.round(chosen)));
}

export function addonLine(a: Pick<Addon, "id" | "name" | "price" | "unit" | "vatKind">, chosen: number, stay: { nights: number; guests: number }) {
  const quantity = addonQuantity(a.unit, chosen, stay);
  return { addonId: a.id, name: a.name, quantity, unitPrice: a.price, total: Math.round(a.price * quantity * 100) / 100, vatKind: a.vatKind };
}

export const UNIT_LABEL: Record<AddonUnit, string> = {
  per_opphold: "per opphold",
  per_natt: "per natt",
  per_person: "per person",
  per_stk: "per stk",
};

/** Strøm for et opphold. Negativt forbruk (måleren byttet/feil avlest) gir null. */
export function powerCost(s: Pick<CabinSettings, "powerBilling" | "kwhPrice" | "includedKwhPerNight">, startKwh: number, endKwh: number, nights: number) {
  const used = Math.max(0, Math.round((endKwh - startKwh) * 10) / 10);
  const included = s.includedKwhPerNight * nights;
  const billable = s.powerBilling === "etter_forbruk" ? Math.max(0, used - included) : 0;
  return { used, included, billable, amount: Math.round(billable * s.kwhPrice) };
}

/** Er det sannsynlig frost i ledningene? Sommervann er tømt, så da er det ingen fare. */
export function frostRisk(s: Pick<CabinSettings, "waterType" | "frostAlertC">, min: number | null) {
  if (min === null || s.waterType === "sommervann" || s.waterType === "bæres") return false;
  return min <= s.frostAlertC;
}
