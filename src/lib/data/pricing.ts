import { differenceInCalendarDays } from "date-fns";
import type { CalendarMap, Quote } from "./types";
import type { Booking, Property } from "@/lib/app/types";
import { eachNight, iso, isWeekendNight, toDay } from "./dates";

export type BaseRateFn = (p: Property, night: Date) => number;

/** Standard grunnpris: helgepris fre/lør hvis satt, ellers grunnpris. */
export const defaultBaseRate: BaseRateFn = (p, night) =>
  isWeekendNight(night) && p.weekendRate ? p.weekendRate : p.baseRate;

/** Pris for én natt: kalenderoverstyring vinner, ellers grunnpris. */
export function priceFor(p: Property, night: Date, calendar: CalendarMap, base: BaseRateFn = defaultBaseRate) {
  const o = calendar[p.id]?.[iso(night)];
  return Math.max(0, Math.round(o?.price ?? base(p, night)));
}

/** Avbestilte og rene forespørsler holder ikke plass. En forespørsel med hold (venter på betaling) gjør det. */
const blocking = (b: Booking) => b.status !== "avbestilt" && (b.status !== "forespørsel" || !!b.hold);

export function overlaps(b: Booking, checkIn: Date, checkOut: Date) {
  return b.checkIn < checkOut && b.checkOut > checkIn;
}

/** Opptatte netter: bookinger som holder plass + stengte dager. */
export function busyNightsFrom(p: Property, bookings: Booking[], calendar: CalendarMap, from: Date, to: Date, ignoreBookingId?: string) {
  const out = new Set<string>();
  for (const b of bookings) {
    if (b.propertyId !== p.id || !blocking(b) || b.id === ignoreBookingId) continue;
    for (const n of eachNight(b.checkIn, b.checkOut)) if (n >= from && n < to) out.add(iso(n));
  }
  for (const [day, o] of Object.entries(calendar[p.id] ?? {})) {
    const d = toDay(day);
    if (o.closed && d >= from && d < to) out.add(day);
  }
  return [...out].sort();
}

/** Grunnen quote() gir når noen av nettene er opptatt eller stengt. */
export const NOT_AVAILABLE = "Datoene er ikke ledige.";

export function buildQuote(opts: {
  property: Property;
  checkIn: Date | string;
  checkOut: Date | string;
  guests?: number;
  bookings: Booking[];
  calendar: CalendarMap;
  base?: BaseRateFn;
  ignoreBookingId?: string;
}): Quote {
  const p = opts.property;
  const checkIn = toDay(opts.checkIn);
  const checkOut = toDay(opts.checkOut);
  const nights = differenceInCalendarDays(checkOut, checkIn);
  const nightly = eachNight(checkIn, checkOut).map((n) => ({ date: iso(n), price: priceFor(p, n, opts.calendar, opts.base) }));
  const accommodation = nightly.reduce((s, n) => s + n.price, 0);
  const guests = opts.guests ?? 1;
  const extraGuestFee = p.extraGuestFee && guests > Math.max(2, Math.ceil(p.maxGuests / 2)) ? p.extraGuestFee * nights * (guests - Math.max(2, Math.ceil(p.maxGuests / 2))) : 0;
  const minStay = Math.max(p.minNights ?? 1, opts.calendar[p.id]?.[iso(checkIn)]?.minStay ?? 0);
  let reason: string | undefined;
  if (nights <= 0) reason = "Utsjekk må være etter innsjekk.";
  else if (busyNightsFrom(p, opts.bookings, opts.calendar, checkIn, checkOut, opts.ignoreBookingId).length) reason = NOT_AVAILABLE;
  else if (guests > p.maxGuests) reason = `Maks ${p.maxGuests} gjester.`;
  else if (nights < minStay) reason = `Minimum ${minStay} netter for disse datoene.`;
  const cleaningFee = p.cleaningFee;
  const taxes = 0;
  return {
    propertyId: p.id,
    checkIn,
    checkOut,
    nights: Math.max(0, nights),
    nightly,
    accommodation,
    cleaningFee,
    extraGuestFee,
    taxes,
    total: accommodation + cleaningFee + extraGuestFee + taxes,
    currency: p.currency ?? "NOK",
    available: !reason,
    reason,
    minStay,
  };
}
