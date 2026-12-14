import { toICalDate } from "../dates";
import type { StayRecord } from "../types";

/**
 * Lager en iCal-kalender som kanalene (Airbnb, Booking.com, Vrbo …) kan
 * importere. Vi eksporterer bare "opptatt"-perioder uten gjestedata,
 * fordi lenken i praksis er offentlig for den som har den.
 */

export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Bretter linjer til maks 75 oktetter (RFC 5545 §3.1), uten å kutte UTF-8-tegn. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (currentBytes + b > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
      limit = 74; // fortsettelseslinjer starter med ett mellomrom
    }
    current += ch;
    currentBytes += b;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function formatStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export interface ExportOptions {
  calendarName: string;
  /** Domenet som brukes i UID-er, f.eks. "northguest.com". */
  uidDomain: string;
  now?: Date;
}

export function generateICal(stays: StayRecord[], opts: ExportOptions): string {
  const stamp = formatStamp(opts.now ?? new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Northguest//Kanalsynk//NO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(opts.calendarName)}`,
  ];
  const sorted = [...stays].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  for (const s of sorted) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${s.id}@${opts.uidDomain}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${toICalDate(s.checkIn)}`,
      `DTEND;VALUE=DATE:${toICalDate(s.checkOut)}`,
      `SUMMARY:${s.kind === "reservation" ? "Reserved" : "Not available"}`,
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
