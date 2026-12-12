/** Tidsberegning for automasjoner. Alle «lokale» tider er i eiendommens tidssone. */
import type { AutoBooking, AutoProperty, Trigger } from "./types";

const DEFAULT_TZ = "Europe/Oslo";

/** Forskjellen mellom lokal tid i tz og UTC (ms) på et gitt tidspunkt. */
export function tzOffsetMs(at: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p = Object.fromEntries(dtf.formatToParts(at).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** «YYYY-MM-DD» + «HH:MM» i tz → Date (UTC). */
export function zonedTime(date: string, time: string, timeZone = DEFAULT_TZ): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  let t = guess - tzOffsetMs(new Date(guess), timeZone);
  // Én korrigering til for overgang sommertid/vintertid.
  t = guess - tzOffsetMs(new Date(t), timeZone);
  return new Date(t);
}

/** Lokal kalenderdato «YYYY-MM-DD» for et tidspunkt i tz. */
export function localDate(at: Date, timeZone = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

export function addDaysIso(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function isValidTime(s: string | null | undefined): s is string {
  return !!s && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

/** Når en tidsbasert trigger fyrer for en booking. */
export function timeTriggerDueAt(trigger: Trigger, booking: AutoBooking, property?: AutoProperty): Date {
  const tz = property?.timezone || DEFAULT_TZ;
  const anchor = trigger.type === "check_out" ? booking.checkOut : booking.checkIn;
  const defaultTime = trigger.type === "check_out" ? property?.checkOutTime || "11:00" : property?.checkInTime || "15:00";
  const time = isValidTime(trigger.at) ? trigger.at : defaultTime;
  return zonedTime(addDaysIso(anchor, trigger.offsetDays ?? 0), time, tz);
}

/** Menneskelig beskrivelse av en trigger, f.eks. «3 dager før innsjekk kl. 12:00». */
export function describeTrigger(t: Trigger): string {
  switch (t.type) {
    case "booking_created":
      return withDelay("Ny booking", t.delayMinutes);
    case "booking_cancelled":
      return withDelay("Booking avbestilt", t.delayMinutes);
    case "inquiry_received":
      return withDelay("Ny forespørsel", t.delayMinutes);
    case "message_received":
      return withDelay("Gjest sender melding", t.delayMinutes);
    case "task_completed":
      return withDelay("Oppgave fullført", t.delayMinutes);
    case "check_in":
    case "check_out": {
      const what = t.type === "check_in" ? "innsjekk" : "utsjekk";
      const n = t.offsetDays ?? 0;
      const day =
        n === 0
          ? `${what === "innsjekk" ? "Innsjekkdag" : "Utsjekkdag"}`
          : `${Math.abs(n)} ${Math.abs(n) === 1 ? "dag" : "dager"} ${n < 0 ? "før" : "etter"} ${what}`;
      return isValidTime(t.at) ? `${day} kl. ${t.at}` : `${day} (${what}stid)`;
    }
  }
}

function withDelay(label: string, minutes?: number) {
  if (!minutes) return label;
  if (minutes % 1440 === 0) return `${label} + ${minutes / 1440} d`;
  if (minutes % 60 === 0) return `${label} + ${minutes / 60} t`;
  return `${label} + ${minutes} min`;
}
