import { vatRate, type Country } from "../billing/tax";
import type { AccountMap, ExpenseCategory } from "./types";

/**
 * Standard kontoplan etter NS 4102. Kontoene kan overstyres per organisasjon
 * (accounting_settings.accounts), siden regnskapsfører ofte har egne underkontoer.
 */
export const DEFAULT_ACCOUNTS: AccountMap = {
  receivable: "1500",
  bank: "1920",
  supplierPayable: "2400",
  ownerPayable: "2410",
  lodgingTaxPayable: "2790",
  outputVat: "2700",
  inputVat: "2710",
  accommodationRevenue: "3000",
  cleaningRevenue: "3010",
  managementFeeRevenue: "3200",
  channelCommission: "7790",
  expense: {
    cleaning: "6360",
    maintenance: "6600",
    supplies: "6540",
    utilities: "6340",
    commission: "7790",
    tax: "7790",
    insurance: "7500",
    software: "6550",
    other: "7790",
  },
};

export const ACCOUNT_NAMES: Record<string, string> = {
  "1500": "Kundefordringer",
  "1920": "Bankinnskudd",
  "2400": "Leverandørgjeld",
  "2410": "Skyldig eiere (klientmidler)",
  "2700": "Utgående merverdiavgift",
  "2710": "Inngående merverdiavgift",
  "2790": "Skyldig besøksbidrag",
  "3000": "Salgsinntekt overnatting",
  "3010": "Salgsinntekt rengjøring",
  "3200": "Forvaltningshonorar",
  "6340": "Lys og varme",
  "6360": "Renhold",
  "6540": "Inventar og forbruksvarer",
  "6550": "Programvare",
  "6600": "Reparasjon og vedlikehold",
  "7500": "Forsikring",
  "7790": "Annen kostnad / provisjon",
};

/** SAF-T standard mva-koder som brukes her. Fiken og Tripletex bruker de samme. */
export const VAT_CODES: Record<string, { label: string; rate: number; direction: "output" | "input" }> = {
  "3": { label: "Utgående mva, alminnelig sats", rate: 0.25, direction: "output" },
  "33": { label: "Utgående mva, lav sats (overnatting)", rate: 0.12, direction: "output" },
  "1": { label: "Inngående mva, alminnelig sats", rate: 0.25, direction: "input" },
  "13": { label: "Inngående mva, lav sats", rate: 0.12, direction: "input" },
  "11": { label: "Inngående mva, middels sats", rate: 0.15, direction: "input" },
};

export function inputVatCode(rate: number): string {
  if (Math.abs(rate - 0.12) < 0.005) return "13";
  if (Math.abs(rate - 0.15) < 0.005) return "11";
  return "1";
}

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  cleaning: "Renhold",
  maintenance: "Vedlikehold",
  supplies: "Forbruksvarer",
  utilities: "Strøm og drift",
  commission: "Provisjon",
  tax: "Skatt og avgift",
  insurance: "Forsikring",
  software: "Programvare",
  other: "Annet",
};

/** Alminnelig mva-sats i Norge (honorar). Bruk managementFeeVatRate(land) i ny kode. */
export const MANAGEMENT_FEE_VAT_RATE = 0.25;

/**
 * Mva på forvaltningshonorar: landets alminnelige sats (NO/SE/DK 25 %, FI 25,5 %).
 * Satsene vedlikeholdes i billing/tax.
 */
export function managementFeeVatRate(country: Country = "NO", date: string = new Date().toISOString().slice(0, 10)): number {
  return vatRate(country, "extra_service", date);
}
