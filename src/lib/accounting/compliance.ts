/**
 * Regler og registrering per eiendom: dagsteller (danske grenser), registreringsnummer og
 * innstillinger for lokale avgifter. Ren logikk uten I/O.
 *
 * Danmark (kontrollert 12.12.2026, kilde Bolius med henvisning til skat.dk og plst.dk):
 *   https://www.bolius.dk/airbnb-her-er-reglerne-for-at-udleje-din-bolig-35638
 *   https://skat.dk/borger/bolig-og-ejendomme/udlejning-af-bolig
 * - Helårsbolig: 70 dager per år når utleien skjer via plattform/byrå som innberetter til Skat.
 *   Kommunen kan heve grensen til 100 dager. Uten innberetning fra tredjepart: 30 dager.
 * - Sommerhus og værelser har andre regler (ikke dagsgrensen over) og telles ikke mot en grense her.
 * - Bundfradrag endres hvert år og vises ikke som tall her: vi lenker til skat.dk.
 *
 * EU-forordning 2024/1028 om korttidsutleie gjelder fra 20. mai 2026. Den krever registreringsnummer
 * der medlemslandet har en registreringsordning. Hvilke land og kommuner som faktisk krever nummer
 * er ikke kontrollert her, så feltet er aldri merket «påkrevd».
 *   https://eur-lex.europa.eu/eli/reg/2024/1028
 */
import type { Country } from "../billing/tax";
import { addDays } from "./period";
import { isRevenueBooking } from "./statement";
import type { AcctBooking, ChannelId } from "./types";
import type { ChannelCollects, CustomLevyRule, LevyKind } from "./visitor-levy";

export const DK_DAY_LIMITS = [30, 70, 100] as const;

/** Standard dagsgrense: bare Danmark har en nasjonal grense vi kjenner. 0 = ingen. */
export const defaultDayLimit = (country: Country): number => (country === "DK" ? 70 : 0);

export interface ComplianceSettings {
  /** propertyId → dagsgrense per kalenderår (0 = ingen grense). */
  dayLimits: Record<string, number>;
  channelCollects: ChannelCollects;
  customRules: CustomLevyRule[];
}

export const EMPTY_COMPLIANCE: ComplianceSettings = { dayLimits: {}, channelCollects: {}, customRules: [] };

/** Utleide netter per eiendom i et kalenderår (bare gjestebookinger, ikke blokkeringer/eieropphold). */
export function rentedNightsInYear(bookings: AcctBooking[], year: number): Map<string, number> {
  const from = `${year}-01-01`;
  const to = `${year + 1}-01-01`;
  const out = new Map<string, number>();
  for (const b of bookings) {
    if (!isRevenueBooking(b) || b.checkOut <= from || b.checkIn >= to) continue;
    let n = 0;
    for (let i = 0; i < Math.max(0, b.nights); i++) {
      const night = addDays(b.checkIn, i);
      if (night >= from && night < to) n++;
    }
    out.set(b.propertyId, (out.get(b.propertyId) ?? 0) + n);
  }
  return out;
}

export interface DayLimitStatus {
  limit: number;
  nights: number;
  remaining: number;
  pct: number;
  level: "none" | "ok" | "near" | "reached";
}

/** «near» fra 85 % av grensen, «reached» når grensen er nådd eller passert. */
export function dayLimitStatus(nights: number, limit: number): DayLimitStatus {
  if (!limit || limit <= 0) return { limit: 0, nights, remaining: 0, pct: 0, level: "none" };
  const pct = (nights / limit) * 100;
  return { limit, nights, remaining: Math.max(0, limit - nights), pct, level: nights >= limit ? "reached" : pct >= 85 ? "near" : "ok" };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const KINDS: LevyKind[] = ["percent", "per_night", "per_guest_night"];
const CHANNELS: ChannelId[] = ["airbnb", "booking", "vrbo", "expedia", "google", "direct", "other"];

export interface CustomRuleInput {
  id?: string;
  name: string;
  municipalityCode?: string | null;
  propertyIds?: string[];
  kind: LevyKind;
  /** Prosent (3 = 3 %) eller beløp i hovedenhet (kroner/euro) per natt. */
  value: number;
  validFrom: string;
  validTo?: string | null;
  maxNights?: number | null;
}

/** Validerer og normaliserer en egen lokal avgift. Kaster Error med norsk tekst. */
export function cleanCustomRule(input: CustomRuleInput, id: string): CustomLevyRule {
  const name = String(input.name ?? "").trim().slice(0, 80);
  if (!name) throw new Error("Gi avgiften et navn.");
  if (!KINDS.includes(input.kind)) throw new Error("Ukjent type avgift.");
  const value = Number(input.value);
  if (!Number.isFinite(value) || value <= 0) throw new Error("Satsen må være større enn 0.");
  if (input.kind === "percent" && value > 25) throw new Error("Prosentsatsen kan ikke være over 25 %.");
  if (input.kind !== "percent" && value > 10_000) throw new Error("Beløpet per natt er for høyt.");
  if (!ISO.test(input.validFrom)) throw new Error("Fra-dato mangler.");
  const validTo = input.validTo && ISO.test(input.validTo) ? input.validTo : null;
  if (validTo && validTo < input.validFrom) throw new Error("Til-dato kan ikke være før fra-dato.");
  const code = String(input.municipalityCode ?? "").trim();
  if (code && !/^[0-9A-Za-zÆØÅæøå -]{1,12}$/.test(code)) throw new Error("Kommunenummeret er ugyldig.");
  const propertyIds = [...new Set((input.propertyIds ?? []).map(String).filter(Boolean))].slice(0, 500);
  if (!code && !propertyIds.length) throw new Error("Velg kommunenummer eller minst én eiendom.");
  const maxNights = input.maxNights ? Math.round(Number(input.maxNights)) : null;
  if (maxNights !== null && (!Number.isFinite(maxNights) || maxNights < 2 || maxNights > 366)) throw new Error("Grensen for lange opphold må være mellom 2 og 366 netter.");
  return {
    id,
    name,
    municipalityCode: code || null,
    propertyIds,
    kind: input.kind,
    value: input.kind === "percent" ? Math.round(value * 100) / 100 : Math.round(value * 100),
    validFrom: input.validFrom,
    validTo,
    maxNights,
  };
}

export function cleanChannelCollects(input: unknown): ChannelCollects {
  const out: ChannelCollects = {};
  if (input && typeof input === "object") for (const c of CHANNELS) if (typeof (input as Record<string, unknown>)[c] === "boolean") out[c] = (input as Record<string, boolean>)[c];
  return out;
}

export function cleanDayLimit(n: unknown): number {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 && v <= 366 ? v : 0;
}
