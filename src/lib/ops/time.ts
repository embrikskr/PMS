/**
 * Tid i eiendommens tidssone. Innsjekk "15:00" på en hytte betyr 15:00 norsk tid, også når
 * serveren går i UTC. Vi regner om med Intl uten eksterne pakker.
 */

/** Forskjellen mellom lokal tid i `tz` og UTC (i minutter) ved et gitt tidspunkt. */
export function tzOffsetMinutes(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** "2026-12-24" + "15:00" i Europe/Oslo → riktig UTC-tidspunkt (håndterer sommertid). */
export function zonedTime(isoDay: string, hhmm: string, tz = "Europe/Oslo"): Date {
  const [y, m, d] = isoDay.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  // To runder gir riktig svar også rundt overgangen til/fra sommertid.
  let t = guess - tzOffsetMinutes(new Date(guess), tz) * 60000;
  t = guess - tzOffsetMinutes(new Date(t), tz) * 60000;
  return new Date(t);
}

/** Lokal kalenderdag (YYYY-MM-DD) for en Date i demo-dataene (midnatt lokal tid). */
export function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Dato og klokkeslett på norsk, i eiendommens tidssone. */
export function formatLocal(d: Date | string, tz = "Europe/Oslo", withTime = true): string {
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(typeof d === "string" ? new Date(d) : d);
}
