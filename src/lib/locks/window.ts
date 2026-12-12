import type { Booking } from "@/lib/app/types";
import { isoDay, zonedTime } from "@/lib/ops/time";
import type { LockSettings } from "./types";

export interface CodeWindow {
  startsAt: Date;
  endsAt: Date;
}

interface PropertyTimes {
  checkInTime: string;
  checkOutTime: string;
  timezone: string;
}

/** Gjestens kode virker fra innsjekk (minus tidlig ankomst) til utsjekk (pluss slakk). */
export function guestWindow(b: Pick<Booking, "checkIn" | "checkOut">, p: PropertyTimes, s: Pick<LockSettings, "earlyMinutes" | "lateMinutes">): CodeWindow {
  const start = zonedTime(isoDay(b.checkIn), p.checkInTime, p.timezone);
  const end = zonedTime(isoDay(b.checkOut), p.checkOutTime, p.timezone);
  return {
    startsAt: new Date(start.getTime() - s.earlyMinutes * 60000),
    endsAt: new Date(end.getTime() + s.lateMinutes * 60000),
  };
}

/**
 * Renholderens kode: fra utsjekk til neste innsjekk samme dag, ellers til kl. 20 på utsjekksdagen.
 * Renholder slipper å vite gjestens kode, og gjesten ser aldri renholderens.
 */
export function cleanerWindow(checkOut: Date, nextCheckIn: Date | null, p: PropertyTimes): CodeWindow {
  const day = isoDay(checkOut);
  const startsAt = zonedTime(day, p.checkOutTime, p.timezone);
  const sameDay = nextCheckIn && isoDay(nextCheckIn) === day;
  const endsAt = sameDay ? zonedTime(day, p.checkInTime, p.timezone) : zonedTime(day, "20:00", p.timezone);
  return { startsAt, endsAt };
}
