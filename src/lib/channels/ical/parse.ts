import { addDays, fromICalDate } from "../dates";
import type { BookingKind } from "../types";
import type { SnapshotEvent } from "../provider";

/**
 * Leser en iCal-kalender (RFC 5545) slik Airbnb, Booking.com, Vrbo,
 * Expedia og Google eksporterer den. Vi trenger bare VEVENT med
 * UID, DTSTART, DTEND, SUMMARY, DESCRIPTION og STATUS.
 */

export interface ParsedICalEvent {
  uid: string;
  start: string;
  end: string | null;
  duration: string | null;
  summary: string | null;
  description: string | null;
  status: string | null;
}

export class ICalParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ICalParseError";
  }
}

/** Slår sammen foldede linjer (linjer som starter med mellomrom/tab). */
export function unfoldLines(text: string): string[] {
  const raw = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && out.length > 0) {
      out[out.length - 1] += line.slice(1);
    } else if (line.length > 0) {
      out.push(line);
    }
  }
  return out;
}

export function unescapeText(value: string): string {
  return value.replace(/\\([\;,nN])/g, (_, c: string) =>
    c === "n" || c === "N" ? "\n" : c,
  );
}

interface ContentLine {
  name: string;
  params: Record<string, string>;
  value: string;
}

function parseContentLine(line: string): ContentLine | null {
  // Navn og parametere står før første kolon som ikke er inne i anførselstegn.
  let inQuotes = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (c === ":" && !inQuotes) {
      colon = i;
      break;
    }
  }
  if (colon === -1) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const [name, ...paramParts] = head.split(";");
  const params: Record<string, string> = {};
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    if (eq > 0) {
      params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
    }
  }
  return { name: name.toUpperCase(), params, value };
}

export function parseICal(text: string): ParsedICalEvent[] {
  if (!/BEGIN:VCALENDAR/i.test(text)) {
    throw new ICalParseError("Mangler BEGIN:VCALENDAR – er dette en iCal-lenke?");
  }
  const events: ParsedICalEvent[] = [];
  let current: Partial<ParsedICalEvent> | null = null;
  let depth = 0; // nøstede komponenter (VALARM) inne i VEVENT

  for (const line of unfoldLines(text)) {
    const cl = parseContentLine(line);
    if (!cl) continue;
    if (cl.name === "BEGIN") {
      if (cl.value.toUpperCase() === "VEVENT" && !current) {
        current = {};
        depth = 0;
      } else if (current) {
        depth++;
      }
      continue;
    }
    if (cl.name === "END") {
      if (current && depth > 0) {
        depth--;
      } else if (current && cl.value.toUpperCase() === "VEVENT") {
        if (current.start) {
          events.push({
            uid: current.uid ?? "",
            start: current.start,
            end: current.end ?? null,
            duration: current.duration ?? null,
            summary: current.summary ?? null,
            description: current.description ?? null,
            status: current.status ?? null,
          });
        }
        current = null;
      }
      continue;
    }
    if (!current || depth > 0) continue;
    switch (cl.name) {
      case "UID":
        current.uid = cl.value.trim();
        break;
      case "DTSTART":
        current.start = cl.value.trim();
        break;
      case "DTEND":
        current.end = cl.value.trim();
        break;
      case "DURATION":
        current.duration = cl.value.trim();
        break;
      case "SUMMARY":
        current.summary = unescapeText(cl.value).trim();
        break;
      case "DESCRIPTION":
        current.description = unescapeText(cl.value).trim();
        break;
      case "STATUS":
        current.status = cl.value.trim().toUpperCase();
        break;
    }
  }
  return events;
}

/** Antall hele dager i en ISO 8601-varighet som P3D eller P1W (timer rundes opp til en dag). */
function durationDays(duration: string): number | null {
  const m = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(duration);
  if (!m) return null;
  const days = Number(m[1] ?? 0) * 7 + Number(m[2] ?? 0);
  const hasTime = Number(m[3] ?? 0) + Number(m[4] ?? 0) + Number(m[5] ?? 0) > 0;
  return days + (hasTime ? 1 : 0);
}

/**
 * Gjetter om en hendelse er en ekte reservasjon eller bare en blokk.
 * Airbnb: "Reserved" = booking, "Airbnb (Not available)" = blokk.
 * Booking.com: "CLOSED - Not available" brukes for begge, så vi lar den være reservasjon.
 */
export function classifyEvent(summary: string | null, description: string | null): BookingKind {
  const s = (summary ?? "").toLowerCase();
  const d = (description ?? "").toLowerCase();
  if (s.includes("not available") && !s.startsWith("closed")) return "block";
  if (s.includes("blocked") || s.includes("blokkert") || s.includes("owner")) return "block";
  if (d.includes("reservation url") || s.includes("reserved") || s.includes("booked")) {
    return "reservation";
  }
  return "reservation";
}

/** Enkel, stabil hash (FNV-1a) – nok til å oppdage endringer. */
export function hashString(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Enhetene ligger i Norden; UTC-tidspunkt regnes om til denne sonen hvis ikke annet er oppgitt. */
export const DEFAULT_TIME_ZONE = "Europe/Oslo";

/**
 * Kalenderdatoen en iCal-verdi faller på der enheten ligger.
 * - Heldags (20270102) og lokal tid (20270102T150000, med eller uten TZID): datoen som står der.
 * - UTC (…Z): regnes om til enhetens tidssone, ellers havner sen innsjekk på feil dag.
 */
export function localDate(value: string, timeZone: string = DEFAULT_TIME_ZONE): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?Z$/i.exec(value.trim());
  if (!m) return fromICalDate(value.trim());
  const utc = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)));
  if (Number.isNaN(utc.getTime())) return null;
  try {
    // en-CA gir ÅÅÅÅ-MM-DD.
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(utc);
  } catch {
    return utc.toISOString().slice(0, 10);
  }
}

/**
 * Gjør parsede hendelser om til opphold (halvåpne datoperioder).
 * Hopper over avlyste hendelser og hendelser vi ikke forstår datoene til.
 * Hendelser uten UID får en stabil syntetisk UID basert på datoene.
 */
export function toSnapshotEvents(
  events: ParsedICalEvent[],
  opts: { timeZone?: string } = {},
): SnapshotEvent[] {
  const tz = opts.timeZone ?? DEFAULT_TIME_ZONE;
  const out: SnapshotEvent[] = [];
  const seen = new Set<string>();
  for (const ev of events) {
    if (ev.status === "CANCELLED") continue;
    const checkIn = localDate(ev.start, tz);
    if (!checkIn) continue;
    let checkOut: string | null = null;
    if (ev.end) {
      checkOut = localDate(ev.end, tz);
      // Tidspunkt i løpet av dagen (T…): utsjekksdagen er fortsatt utsjekksdagen.
    } else if (ev.duration) {
      const days = durationDays(ev.duration);
      checkOut = days != null ? addDays(checkIn, Math.max(days, 1)) : null;
    } else {
      // RFC 5545: en heldagshendelse uten DTEND varer én dag.
      checkOut = addDays(checkIn, 1);
    }
    if (!checkOut) continue;
    if (checkOut <= checkIn) checkOut = addDays(checkIn, 1);

    let uid = ev.uid || `nouid-${checkIn}-${checkOut}-${hashString(ev.summary ?? "")}`;
    // Noen kalendere gjentar UID; gjør dem unike så vi ikke mister opphold.
    if (seen.has(uid)) uid = `${uid}#${checkIn}`;
    seen.add(uid);

    const kind = classifyEvent(ev.summary, ev.description);
    out.push({
      uid,
      checkIn,
      checkOut,
      summary: ev.summary,
      description: ev.description,
      kind,
      hash: hashString([checkIn, checkOut, ev.summary ?? "", ev.description ?? "", kind].join("|")),
    });
  }
  return out;
}
