import type { ISODate } from "./types";

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(value: string): boolean {
  if (!ISO_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function compareDates(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Halvåpne intervaller [aIn, aOut) og [bIn, bOut) overlapper. */
export function staysOverlap(
  aIn: ISODate,
  aOut: ISODate,
  bIn: ISODate,
  bOut: ISODate,
): boolean {
  return aIn < bOut && bIn < aOut;
}

export function toICalDate(date: ISODate): string {
  return date.replaceAll("-", "");
}

export function fromICalDate(value: string): ISODate | null {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(value);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}`;
  return isISODate(iso) ? iso : null;
}

export function todayISO(now: Date = new Date()): ISODate {
  return now.toISOString().slice(0, 10);
}
