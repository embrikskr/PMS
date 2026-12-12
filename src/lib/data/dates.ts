import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";

/** "2026-12-24" for en dato (lokal tid). */
export const iso = (d: Date) => format(d, "yyyy-MM-dd");

/** Godtar Date eller "YYYY-MM-DD" og gir midnatt lokal tid. */
export const toDay = (d: Date | string) => (typeof d === "string" ? startOfDay(parseISO(d.slice(0, 10))) : startOfDay(d));

export function eachNight(checkIn: Date, checkOut: Date) {
  const n = differenceInCalendarDays(checkOut, checkIn);
  return Array.from({ length: Math.max(0, n) }, (_, i) => addDays(checkIn, i));
}

export const isWeekendNight = (d: Date) => d.getDay() === 5 || d.getDay() === 6;
