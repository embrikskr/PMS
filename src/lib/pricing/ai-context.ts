/**
 * Det prismotoren sender til AI-en. Ren modul (ingen nettverk) så innholdet kan testes:
 * bare egne data og faste datoer, aldri markedstall eller arrangementer vi ikke kjenner.
 */
import { weekday } from "./dates";
import type { HostEvent, PricedNight } from "./engine";
import { publicHolidayOn, schoolHolidayOn } from "./holidays";

const WEEKDAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];

export type AiPricingContext = {
  propertyName: string;
  propertyType?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  maxGuests?: number | null;
  bedrooms?: number | null;
  amenities?: string[];
  currency: string;
  /** Eget belegg i vinduet prisreglene bruker. */
  occupancyPct: number;
  minPrice?: number | null;
  maxPrice?: number | null;
  /** Bookingtakt fra egne bookinger: antall nye bookinger siste 30 dager og de 30 før. */
  bookingPace?: { last30: number; previous30: number } | null;
  /** Arrangementer verten selv har lagt inn. Eneste kilde til arrangementer. */
  hostEvents?: HostEvent[];
};

/** Det AI-en får vite om hver natt. Alt er beregnet fra egne data og faste datoer. */
export function nightTable(nights: PricedNight[]): string {
  return nights
    .map((n) => {
      const marks = [publicHolidayOn(n.date), schoolHolidayOn(n.date)].filter(Boolean).join(", ");
      return `${n.date} ${WEEKDAYS[weekday(n.date)]} regel=${n.price} nå=${n.currentPrice}${marks ? ` [${marks}]` : ""} (${n.reasons.join("; ")})`;
    })
    .join("\n");
}

export const AI_PRICING_TASK = `Oppgave: du er revenue manager for nordisk korttidsutleie. En regelmotor har satt nattpriser for ledige netter. Se over listen og juster bare datoer der dataene du har fått gir en konkret grunn.
Du har bare dette grunnlaget: enhetens eget belegg og bookingtakt, hull mellom bookinger, ukedag, sesong, norske helligdager og skoleferier (merket i listen) og arrangementer verten selv har lagt inn (hostEvents).
Du har ikke markedsdata, konkurrentpriser eller noen arrangementskalender. Ikke anta, gjett eller nevn arrangementer, konkurrenter, markedssnitt eller etterspørsel utenfor dataene. Oppgi ingen tall som ikke står i dataene.
Ikke juster bare for å justere. Tom liste er riktig svar når regelprisene ser fornuftige ut.`;

