/**
 * Hvordan leverandøren omtales i juridiske tekster. Når firmanavn/org.nr. ikke er fylt inn
 * (src/lib/company.ts), brukes nøytrale formuleringer uten synlige plassholdere.
 */
import type { Locale } from "@/i18n/config";
import { company } from "@/lib/company";
import { legalLabels } from "./labels";

/** Dato tekstene sist ble endret. Oppdater når innholdet endres (alle språk samtidig). */
export const LEGAL_UPDATED_ISO = "2026-12-14";

/** Datoen skrevet ut på språket, f.eks. «14. desember 2026». */
export function legalUpdated(locale: Locale): string {
  const tag = { nb: "nb-NO", sv: "sv-SE", da: "da-DK", fi: "fi-FI", en: "en-GB" }[locale];
  return new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${LEGAL_UPDATED_ISO}T12:00:00Z`));
}

/** Sett NEXT_PUBLIC_LEGAL_REVIEWED=1 når en jurist har lest tekstene: da skjules utkast-merket. */
export const legalReviewed = process.env.NEXT_PUBLIC_LEGAL_REVIEWED === "1";

/** Kort navn på leverandøren: juridisk navn hvis satt, ellers produktnavnet. */
export function supplierName(): string {
  return company.legalName || company.product;
}

/** Full identifikasjon til partsangivelse: «Eksempel AS, org.nr. 123 456 789, Gate 1, 0001 Oslo». */
export function supplierIdentity(locale: Locale = "nb"): string {
  const l = legalLabels[locale];
  if (!company.legalName) return l.supplierOf(company.product);
  return [company.legalName, company.orgNumber && `${l.orgNo} ${company.orgNumber}`, company.address].filter(Boolean).join(", ");
}

/** E-post for personvernhenvendelser, eller null (da viser sidene lenke til kontaktskjemaet). */
export function privacyContact(): string | null {
  return company.privacyEmail || company.email || null;
}
