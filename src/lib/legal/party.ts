/**
 * Hvordan leverandøren omtales i juridiske tekster. Når firmanavn/org.nr. ikke er fylt inn
 * (src/lib/company.ts), brukes nøytrale formuleringer uten synlige plassholdere.
 */
import { company } from "@/lib/company";

/** Dato tekstene sist ble endret. Oppdater når innholdet endres. */
export const LEGAL_UPDATED = "12. desember 2026";

/** Sett NEXT_PUBLIC_LEGAL_REVIEWED=1 når en jurist har lest tekstene: da skjules utkast-merket. */
export const legalReviewed = process.env.NEXT_PUBLIC_LEGAL_REVIEWED === "1";

/** Kort navn på leverandøren: juridisk navn hvis satt, ellers produktnavnet. */
export function supplierName(): string {
  return company.legalName || company.product;
}

/** Full identifikasjon til partsangivelse: «Eksempel AS, org.nr. 123 456 789, Gate 1, 0001 Oslo». */
export function supplierIdentity(): string {
  if (!company.legalName) return `leverandøren av ${company.product}`;
  return [company.legalName, company.orgNumber && `org.nr. ${company.orgNumber}`, company.address].filter(Boolean).join(", ");
}

/** E-post for personvernhenvendelser, eller null (da viser sidene lenke til kontaktskjemaet). */
export function privacyContact(): string | null {
  return company.privacyEmail || company.email || null;
}
