/**
 * Flervalg i kalenderen: regner ut hvilke netter en massehandling treffer.
 * Ren funksjon, brukt både på klienten (optimistisk oppdatering) og i server action (fasit).
 */
import { addDays, differenceInCalendarDays } from "date-fns";
import { eachNight, iso, toDay } from "@/lib/data/dates";
import { priceFor } from "@/lib/data/pricing";
import type { CalendarBulkChange, CalendarDay, CalendarMap } from "@/lib/data/types";
import type { Booking, Property } from "@/lib/app/types";

export type BulkAction =
  | { type: "block" }
  | { type: "open" }
  | { type: "price"; price: number }
  | { type: "adjust"; percent: number }
  | { type: "minStay"; nights: number }
  /** Fjerner overstyringer (pris, minimum netter, sperring) så standardprisen gjelder igjen. */
  | { type: "reset" };

/** Valgt område: eiendommer (rader) og et datointervall der begge dager er med. */
export interface BulkSelection {
  propertyIds: string[];
  from: string;
  to: string;
}

export interface BulkCell {
  propertyId: string;
  date: string;
  patch: CalendarDay | null;
}

export interface BulkPlan {
  cells: BulkCell[];
  changes: CalendarBulkChange[];
  /** Netter som endres. */
  applied: number;
  /** Bookede netter i utvalget som ble hoppet over. */
  skippedBooked: number;
}

export const BULK_MAX_NIGHTS = 366;
export const BULK_MAX_PROPERTIES = 200;
export const BULK_MAX_PRICE = 1_000_000;

/** Samme regel som datalaget: avbestilte og rene forespørsler holder ikke plass. */
const holdsNight = (b: Booking) => b.status !== "avbestilt" && (b.status !== "forespørsel" || !!b.hold);

/** Netter (ISO) per eiendom som er opptatt av en booking, blokkering eller eieropphold. */
export function bookedNights(bookings: Booking[], from: Date, toExclusive: Date): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const b of bookings) {
    if (!holdsNight(b) || b.checkOut <= from || b.checkIn >= toExclusive) continue;
    let set = out.get(b.propertyId);
    if (!set) out.set(b.propertyId, (set = new Set()));
    for (const n of eachNight(b.checkIn, b.checkOut)) if (n >= from && n < toExclusive) set.add(iso(n));
  }
  return out;
}

/** Gir feilmelding på norsk hvis handlingen eller utvalget er ugyldig. */
export function validateBulk(selection: BulkSelection, action: BulkAction): string | null {
  if (!selection.propertyIds.length) return "Velg minst én eiendom.";
  if (selection.propertyIds.length > BULK_MAX_PROPERTIES) return `Maks ${BULK_MAX_PROPERTIES} eiendommer om gangen.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selection.from) || !/^\d{4}-\d{2}-\d{2}$/.test(selection.to)) return "Ugyldig dato.";
  const nights = differenceInCalendarDays(toDay(selection.to), toDay(selection.from)) + 1;
  if (!Number.isFinite(nights) || nights < 1) return "Sluttdato må være etter startdato.";
  if (nights > BULK_MAX_NIGHTS) return `Maks ${BULK_MAX_NIGHTS} netter om gangen.`;
  if (action.type === "price" && !(Number.isFinite(action.price) && action.price > 0 && action.price <= BULK_MAX_PRICE)) return "Skriv inn en pris over 0.";
  if (action.type === "adjust" && !(Number.isFinite(action.percent) && action.percent !== 0 && action.percent >= -90 && action.percent <= 500)) return "Justeringen må være mellom −90 % og +500 %.";
  if (action.type === "minStay" && !(Number.isInteger(action.nights) && action.nights >= 1 && action.nights <= 60)) return "Minimum netter må være mellom 1 og 60.";
  return null;
}

export function planBulk(opts: {
  selection: BulkSelection;
  action: BulkAction;
  properties: Property[];
  bookings: Booking[];
  calendar: CalendarMap;
}): BulkPlan {
  const { selection, action } = opts;
  const from = toDay(selection.from);
  const toExclusive = addDays(toDay(selection.to), 1);
  const booked = bookedNights(opts.bookings, from, toExclusive);
  const byId = new Map(opts.properties.map((p) => [p.id, p]));
  const cells: BulkCell[] = [];
  let skippedBooked = 0;

  for (const pid of [...new Set(selection.propertyIds)]) {
    const p = byId.get(pid);
    if (!p) continue;
    for (const night of eachNight(from, toExclusive)) {
      const date = iso(night);
      if (booked.get(pid)?.has(date)) {
        skippedBooked++;
        continue;
      }
      let patch: CalendarDay | null;
      switch (action.type) {
        case "block":
          patch = { closed: true };
          break;
        case "open":
          patch = { closed: false };
          break;
        case "price":
          patch = { price: Math.round(action.price) };
          break;
        case "adjust":
          // Rundes til nærmeste tier, aldri under 10 kr.
          patch = { price: Math.max(10, Math.round((priceFor(p, night, opts.calendar) * (1 + action.percent / 100)) / 10) * 10) };
          break;
        case "minStay":
          patch = { minStay: action.nights };
          break;
        case "reset":
          patch = null;
          break;
      }
      cells.push({ propertyId: pid, date, patch });
    }
  }

  // Slå sammen netter med lik endring per eiendom, så lagringen blir få rader.
  const groups = new Map<string, CalendarBulkChange>();
  for (const c of cells) {
    const k = `${c.propertyId}|${JSON.stringify(c.patch)}`;
    const g = groups.get(k);
    if (g) g.dates.push(c.date);
    else groups.set(k, { propertyId: c.propertyId, dates: [c.date], patch: c.patch });
  }
  return { cells, changes: [...groups.values()], applied: cells.length, skippedBooked };
}

/** «12 netter oppdatert. 3 bookede netter ble hoppet over.» */
export function bulkResultText(applied: number, skippedBooked: number): string {
  const n = (x: number, one: string, many: string) => `${x} ${x === 1 ? one : many}`;
  const parts = [applied ? `${n(applied, "natt", "netter")} oppdatert.` : "Ingen netter ble endret."];
  if (skippedBooked) parts.push(`${n(skippedBooked, "booket natt", "bookede netter")} ble hoppet over.`);
  return parts.join(" ");
}
