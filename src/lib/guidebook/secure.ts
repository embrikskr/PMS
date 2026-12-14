/**
 * Hva gjesten får se av dørkode og Wi-Fi-passord (rene funksjoner, testet).
 * Som Touch Stay: sensitive opplysninger vises bare på gjestens personlige lenke, og først fra innsjekkdagen.
 */
import type { GuideFacts } from "./types";

export type StayPhase = "before" | "during" | "after";

/** Kalenderdag (YYYY-MM-DD) for et tidspunkt i en gitt tidssone. */
export function localDay(at: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

/** Før innsjekkdagen, fra innsjekkdagen til og med utsjekkdagen, eller etter. */
export function stayPhase(checkInDay: string, checkOutDay: string, today: string): StayPhase {
  if (today < checkInDay) return "before";
  if (today > checkOutDay) return "after";
  return "during";
}

/** Hele dager til innsjekk (0 på innsjekkdagen). */
export function daysUntil(day: string, today: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/**
 * Faktaene slik de kan sendes til nettleseren. Den faste dørkoden går aldri med her (den vises i
 * tilgangskortet). Wi-Fi-passordet går med når verten har valgt «alltid», eller når gjesten er låst opp.
 */
export function publicFacts(facts: GuideFacts, unlocked: boolean): GuideFacts {
  const { doorCode: _door, ...rest } = facts;
  void _door;
  if (unlocked || facts.wifiVisibility === "always") return rest;
  const { wifiPassword: _pw, ...withoutPassword } = rest;
  void _pw;
  return withoutPassword;
}

/** Skjuler verten Wi-Fi-passordet bak innsjekkdagen? */
export function wifiIsGated(facts: GuideFacts): boolean {
  return Boolean(facts.wifiPassword) && facts.wifiVisibility !== "always";
}
