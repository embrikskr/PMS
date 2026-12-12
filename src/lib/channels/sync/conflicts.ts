import { staysOverlap } from "../dates";
import type { ISODate, StayRecord } from "../types";

export type ConflictSeverity = "double_booking" | "possible_echo";

export interface Overlap {
  severity: ConflictSeverity;
  a: StayRecord;
  b: StayRecord;
  overlapFrom: ISODate;
  overlapTo: ISODate;
}

/**
 * Finner alle par av opphold som overlapper på samme enhet.
 *
 * Med iCal kommer egne bookinger ofte tilbake som ekko: Airbnb-bookingen
 * eksporteres til Booking.com og dukker opp igjen i Booking.com-kalenderen.
 * - Samme datoer, ulik kanal, og den ene er en blokk: ekko, ignoreres.
 * - Samme datoer, ulik kanal, begge ser ut som reservasjoner: "possible_echo"
 *   (Booking.com merker alt som "CLOSED - Not available", så vi kan ikke vite sikkert).
 * - Alt annet som overlapper: "double_booking".
 *
 * Sperringer som er importert fra en kanal ("Airbnb (Not available)") er aldri
 * dobbeltbooking: Airbnb sperrer selv dager for forberedelse, kort varsel og
 * datoer langt frem, og ingen gjest står bak. De opptar fortsatt kalenderen.
 */
export function findOverlaps(stays: StayRecord[]): Overlap[] {
  const sorted = [...stays].sort(
    (x, y) => x.checkIn.localeCompare(y.checkIn) || x.id.localeCompare(y.id),
  );
  const out: Overlap[] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (b.checkIn >= a.checkOut) break; // sortert: ingen senere kan overlappe a
      if (a.unitId !== b.unitId) continue;
      if (!staysOverlap(a.checkIn, a.checkOut, b.checkIn, b.checkOut)) continue;
      if (isImportedBlock(a) || isImportedBlock(b)) continue;
      const sameDates = a.checkIn === b.checkIn && a.checkOut === b.checkOut;
      const crossChannel = a.channel !== b.channel;
      const oneIsBlock = a.kind !== "reservation" || b.kind !== "reservation";
      if (sameDates && crossChannel && oneIsBlock) continue;
      out.push({
        severity: sameDates && crossChannel ? "possible_echo" : "double_booking",
        a,
        b,
        overlapFrom: a.checkIn > b.checkIn ? a.checkIn : b.checkIn,
        overlapTo: a.checkOut < b.checkOut ? a.checkOut : b.checkOut,
      });
    }
  }
  return out;
}

function isImportedBlock(s: StayRecord): boolean {
  return s.kind === "block" && !!s.externalRef;
}
