/**
 * Merverdiavgift (MVA/moms/ALV) og overnattingsavgift (besøksbidrag) for korttidsutleie i Norden.
 *
 * Kilder (sjekket desember 2026):
 * - Norge: overnatting 12 %, alminnelig sats 25 %. Registreringsplikt når avgiftspliktig omsetning
 *   passerer 50 000 kr i løpet av 12 måneder.
 * - Sverige: rumsuthyrning 12 %, alminnelig 25 %.
 * - Danmark: udlejning af ferieboliger/overnatning 25 %.
 * - Finland: majoitus 14 % fra 2025, 13,5 % fra 1.1.2026; alminnelig 25,5 % fra 1.9.2024.
 * - Besøksbidrag (lov i kraft 1.7.2026): 3 % av overnattingsprisen ekskl. mva, for opphold under
 *   30 døgn, også privat utleie. Mva beregnes oppå avgiften. Kommunen må ha fått godkjent plan;
 *   tidligst innkreving 1.1.2027. Hvilke kommuner som beregnes kommer fra kommuneregisteret i
 *   accounting/levy-registry.ts (samme kilde som besøksbidragsrapporten).
 *
 * Alt her er beregningslogikk; verten er selv ansvarlig for riktig avgiftsbehandling.
 */
import { lodgingTaxRules } from "../accounting/visitor-levy";
import { allocate, roundMinor, type Currency } from "./money";

export type Country = "NO" | "SE" | "DK" | "FI";

/** Hvilken type linje dette er, avgjør momssats og om den inngår i grunnlaget for overnattingsavgift. */
export type LineKind =
  | "accommodation" // overnatting (natteleie)
  | "cleaning" // obligatorisk sluttrengjøring, del av overnattingen
  | "mandatory_fee" // andre obligatoriske gebyrer (sengetøy, strøm) solgt sammen med overnattingen
  | "extra_service" // frivillige tillegg (sykkelleie, badestamp, transport): alminnelig sats
  | "damage_fee" // skadegebyr på direktebooking: obligatorisk, følger overnattingen, refunderes ikke
  | "discount" // rabatt på overnatting (negativt beløp)
  | "deposit"; // depositum, ingen mva

export type TaxLineKind = "lodging_tax";

interface DatedRate {
  from: string; // ISO-dato, inklusive
  rate: number;
}

const VAT_RATES: Record<Country, { accommodation: DatedRate[]; standard: DatedRate[] }> = {
  NO: {
    accommodation: [{ from: "2018-01-01", rate: 0.12 }],
    standard: [{ from: "2005-01-01", rate: 0.25 }],
  },
  SE: {
    accommodation: [{ from: "2001-01-01", rate: 0.12 }],
    standard: [{ from: "1990-07-01", rate: 0.25 }],
  },
  DK: {
    accommodation: [{ from: "1992-01-01", rate: 0.25 }],
    standard: [{ from: "1992-01-01", rate: 0.25 }],
  },
  FI: {
    accommodation: [
      { from: "2013-01-01", rate: 0.1 },
      { from: "2025-01-01", rate: 0.14 },
      { from: "2026-01-01", rate: 0.135 },
    ],
    standard: [
      { from: "2013-01-01", rate: 0.24 },
      { from: "2024-09-01", rate: 0.255 },
    ],
  },
};

export const CURRENCY_BY_COUNTRY: Record<Country, Currency> = {
  NO: "NOK",
  SE: "SEK",
  DK: "DKK",
  FI: "EUR",
};

/** Hva skatten heter i grensesnittet. */
export const VAT_LABEL: Record<Country, string> = { NO: "MVA", SE: "Moms", DK: "Moms", FI: "ALV" };

export const NO_VAT_REGISTRATION_THRESHOLD_MINOR = 50_000_00;

function pick(rates: DatedRate[], date: string): number {
  let current = rates[0].rate;
  for (const r of rates) if (r.from <= date) current = r.rate;
  return current;
}

export function vatRate(country: Country, kind: LineKind | TaxLineKind, date: string): number {
  if (kind === "deposit") return 0;
  const table = VAT_RATES[country];
  if (kind === "extra_service") return pick(table.standard, date);
  // Overnatting, rengjøring og obligatoriske gebyrer solgt sammen med oppholdet følger
  // hovedytelsen (overnatting). Overnattingsavgiften er en del av vederlaget og får samme sats.
  return pick(table.accommodation, date);
}

// ---------------------------------------------------------------------------
// Overnattingsavgift / besøksbidrag
// ---------------------------------------------------------------------------

export interface LodgingTaxRule {
  /** Kommunenummer (2024-inndeling). */
  municipalityCode: string;
  municipality: string;
  rate: number;
  /** Første innsjekkingsdato avgiften gjelder for. */
  effectiveFrom: string;
  /** Avgiften gjelder bare opphold kortere enn dette antall døgn. */
  maxNights: number;
  /** Valgfri sesong (MM-DD, inklusive). Tom = hele året. */
  season?: { from: string; to: string };
  note?: string;
}

/**
 * Reglene gjestens pris regnes etter: kommuneregisteret (bare kommuner med status som beregnes og
 * kjent startdato), så gjesten belastes etter samme register som rapporten viser.
 */
export function defaultLodgingTaxRules(): LodgingTaxRule[] {
  return lodgingTaxRules();
}

/**
 * @deprecated Fast liste fra før kommuneregisteret. Brukes ikke i beregning lenger: bruk
 * defaultLodgingTaxRules() (eller lodgingTaxRules() i accounting/visitor-levy).
 */
export const LODGING_TAX_RULES: LodgingTaxRule[] = ["5501:Tromsø", "1865:Vågan", "1525:Stranda"].map((x) => {
  const [municipalityCode, municipality] = x.split(":");
  return { municipalityCode, municipality, rate: 0.03, effectiveFrom: "2027-01-01", maxNights: 30 };
});

export function findLodgingTaxRule(
  municipalityCode: string | null | undefined,
  checkIn: string,
  nights: number,
  rules: LodgingTaxRule[] = defaultLodgingTaxRules(),
): LodgingTaxRule | null {
  if (!municipalityCode) return null;
  const rule = rules.find((r) => r.municipalityCode === municipalityCode);
  if (!rule) return null;
  if (checkIn < rule.effectiveFrom) return null;
  if (nights >= rule.maxNights) return null;
  if (rule.season) {
    const md = checkIn.slice(5);
    const { from, to } = rule.season;
    const inSeason = from <= to ? md >= from && md <= to : md >= from || md <= to;
    if (!inSeason) return null;
  }
  return rule;
}

// ---------------------------------------------------------------------------
// Prisberegning for et opphold
// ---------------------------------------------------------------------------

export interface StayLineInput {
  kind: LineKind;
  description: string;
  /** Beløp i øre. Inkl. mva hvis pricesIncludeVat, ellers ekskl. mva. */
  amount: number;
  quantity?: number;
}

export interface StayTaxInput {
  country: Country;
  checkIn: string; // YYYY-MM-DD
  nights: number;
  /** Er utleier mva-registrert? Hvis ikke beregnes ingen mva. */
  vatRegistered: boolean;
  /** Er prisene verten har satt inkludert mva? Forbrukerpriser i Norden er normalt det. */
  pricesIncludeVat: boolean;
  municipalityCode?: string | null;
  lines: StayLineInput[];
  /** Uten denne brukes kommuneregisteret (defaultLodgingTaxRules). */
  lodgingTaxRules?: LodgingTaxRule[];
}

export interface PricedLine {
  kind: LineKind | TaxLineKind;
  description: string;
  quantity: number;
  /** Nettobeløp (ekskl. mva) for hele linjen, i øre. */
  net: number;
  vatRate: number;
  vat: number;
  /** Bruttobeløp (inkl. mva) for hele linjen, i øre. */
  gross: number;
}

export interface VatSummaryRow {
  rate: number;
  net: number;
  vat: number;
}

export interface StayQuote {
  currency: Currency;
  lines: PricedLine[];
  netTotal: number;
  vatTotal: number;
  /** Det gjesten betaler, i øre. */
  grossTotal: number;
  /** Depositum som holdes av, inngår ikke i grossTotal. */
  depositTotal: number;
  vatByRate: VatSummaryRow[];
  lodgingTax: { rule: LodgingTaxRule; base: number; amount: number } | null;
  vatLabel: string;
}

function priceLine(
  input: { kind: LineKind | TaxLineKind; description: string; amount: number; quantity?: number },
  rate: number,
  amountIncludesVat: boolean,
): PricedLine {
  const quantity = input.quantity ?? 1;
  const total = input.amount * quantity;
  let net: number;
  let gross: number;
  if (amountIncludesVat) {
    gross = total;
    net = roundMinor(total / (1 + rate));
  } else {
    net = total;
    gross = net + roundMinor(net * rate);
  }
  return {
    kind: input.kind,
    description: input.description,
    quantity,
    net,
    vatRate: rate,
    vat: gross - net,
    gross,
  };
}

/** Beregner linjer, mva og overnattingsavgift for et opphold. */
export function quoteStay(input: StayTaxInput): StayQuote {
  const currency = CURRENCY_BY_COUNTRY[input.country];
  const rateFor = (kind: LineKind | TaxLineKind) =>
    input.vatRegistered ? vatRate(input.country, kind, input.checkIn) : 0;

  const lines: PricedLine[] = [];
  let depositTotal = 0;
  for (const l of input.lines) {
    if (l.kind === "deposit") {
      depositTotal += l.amount * (l.quantity ?? 1);
      continue;
    }
    lines.push(priceLine(l, rateFor(l.kind), input.pricesIncludeVat));
  }

  // Overnattingsavgift: 3 % av overnattingsprisen ekskl. mva (overnatting, obligatoriske gebyrer,
  // rengjøring og rabatter), lagt på toppen. Mva beregnes deretter på avgiften.
  let lodgingTax: StayQuote["lodgingTax"] = null;
  const rule = findLodgingTaxRule(
    input.municipalityCode,
    input.checkIn,
    input.nights,
    input.lodgingTaxRules,
  );
  if (rule) {
    const base = lines
      .filter((l) => ["accommodation", "cleaning", "mandatory_fee", "discount"].includes(l.kind))
      .reduce((s, l) => s + l.net, 0);
    const amount = Math.max(0, roundMinor(base * rule.rate));
    if (amount > 0) {
      lines.push(
        priceLine(
          {
            kind: "lodging_tax",
            description: `Besøksbidrag ${rule.municipality} (${(rule.rate * 100).toLocaleString("nb-NO")} %)`,
            amount,
          },
          rateFor("lodging_tax"),
          false,
        ),
      );
      lodgingTax = { rule, base, amount };
    }
  }

  const byRate = new Map<number, VatSummaryRow>();
  for (const l of lines) {
    const row = byRate.get(l.vatRate) ?? { rate: l.vatRate, net: 0, vat: 0 };
    row.net += l.net;
    row.vat += l.vat;
    byRate.set(l.vatRate, row);
  }

  return {
    currency,
    lines,
    netTotal: lines.reduce((s, l) => s + l.net, 0),
    vatTotal: lines.reduce((s, l) => s + l.vat, 0),
    grossTotal: lines.reduce((s, l) => s + l.gross, 0),
    depositTotal,
    vatByRate: [...byRate.values()].sort((a, b) => b.rate - a.rate),
    lodgingTax,
    vatLabel: VAT_LABEL[input.country],
  };
}

/**
 * Fordeler en (delvis) refusjon tilbake på mva-satsene i et tilbud, slik at kreditnotaen
 * får riktig mva per sats.
 */
export function splitRefundByVat(quote: StayQuote, refundGross: number): VatSummaryRow[] {
  const grossPerRate = quote.vatByRate.map((r) => r.net + r.vat);
  const parts = allocate(refundGross, grossPerRate);
  return quote.vatByRate.map((r, i) => {
    const gross = parts[i];
    const net = roundMinor(gross / (1 + r.rate));
    return { rate: r.rate, net, vat: gross - net };
  });
}

export function formatRate(rate: number): string {
  return `${(rate * 100).toLocaleString("nb-NO", { maximumFractionDigits: 1 })} %`;
}
