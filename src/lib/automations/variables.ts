import { features } from "@/lib/features";
/**
 * Variabler i meldingsmaler: {{guest.first_name}}, {{property.wifi_password}} osv.
 * Ukjente variabler blir stående synlige ({{…}}) slik at feil oppdages i forhåndsvisning.
 */
import { daysBetween } from "./schedule";
import type { AutoBooking, AutoGuest, AutoProperty } from "./types";

export interface VariableDef {
  key: string;
  label: string;
  group: "Gjest" | "Booking" | "Eiendom" | "Vert";
  example: string;
}

export const VARIABLES: VariableDef[] = [
  { key: "guest.first_name", label: "Fornavn", group: "Gjest", example: "Ingrid" },
  { key: "guest.full_name", label: "Fullt navn", group: "Gjest", example: "Ingrid Solberg" },
  { key: "guest.email", label: "E-post", group: "Gjest", example: "ingrid@example.com" },
  { key: "guest.phone", label: "Telefon", group: "Gjest", example: "+47 912 34 567" },
  { key: "booking.code", label: "Bookingkode", group: "Booking", example: "FJ7K2QX" },
  { key: "booking.check_in", label: "Innsjekkdato", group: "Booking", example: "fredag 18. desember" },
  { key: "booking.check_out", label: "Utsjekkdato", group: "Booking", example: "søndag 20. desember" },
  { key: "booking.check_in_time", label: "Innsjekktid", group: "Booking", example: "16:00" },
  { key: "booking.check_out_time", label: "Utsjekktid", group: "Booking", example: "11:00" },
  { key: "booking.nights", label: "Antall netter", group: "Booking", example: "2" },
  { key: "booking.guests", label: "Antall gjester", group: "Booking", example: "4" },
  { key: "booking.total", label: "Totalbeløp", group: "Booking", example: "8 400 kr" },
  { key: "booking.balance_due", label: "Restbeløp", group: "Booking", example: "2 400 kr" },
  { key: "booking.channel", label: "Kanal", group: "Booking", example: "Airbnb" },
  { key: "booking.days_until_check_in", label: "Dager til innsjekk", group: "Booking", example: "3" },
  { key: "property.name", label: "Eiendom", group: "Eiendom", example: "Fjord View Cabin" },
  { key: "property.address", label: "Adresse", group: "Eiendom", example: "Fjordvegen 12, Balestrand" },
  { key: "property.wifi_name", label: "Wi-Fi-navn", group: "Eiendom", example: "Fjord Cabin" },
  { key: "property.wifi_password", label: "Wi-Fi-passord", group: "Eiendom", example: "sogn2026" },
  { key: "property.door_code", label: "Dørkode", group: "Eiendom", example: "Inngangsdør: 472190 (gyldig 18.12 16:00–20.12 11:00)" },
  { key: "property.access_instructions", label: "Innsjekkinstruks", group: "Eiendom", example: "Nøkkelboks til venstre for døra." },
  { key: "property.parking", label: "Parkering", group: "Eiendom", example: "Gratis parkering ved hytta." },
  { key: "property.guidebook_url", label: "Lenke til gjesteguide", group: "Eiendom", example: "https://northguest.com/guide/abc123" },
  { key: "booking.addon_url", label: "Lenke til tilleggsbutikk", group: "Booking", example: "https://northguest.com/tillegg/abc123" },
  { key: "guest.checkin_url", label: "Lenke til innsjekk (ID og leiekontrakt)", group: "Gjest", example: "https://northguest.com/innsjekk/abc123" },
  ...(features.idCheck ? ([{ key: "guest.verification_url", label: "Lenke til ID-sjekk (BankID)", group: "Gjest", example: "https://northguest.com/id/abc123" }] as VariableDef[]) : []),
  { key: "host.name", label: "Vertens navn", group: "Vert", example: "Embrik" },
  { key: "host.company", label: "Firmanavn", group: "Vert", example: "Northguest Utleie" },
];

const CHANNEL_NAMES: Record<string, string> = {
  airbnb: "Airbnb",
  booking: "Booking.com",
  vrbo: "Vrbo",
  expedia: "Expedia",
  google: "Google",
  direct: "direktebooking",
  other: "annen kanal",
};

const CURRENCY_SYMBOL: Record<string, string> = { NOK: "kr", SEK: "kr", DKK: "kr.", EUR: "€" };

export function formatMoney(n: number, currency = "NOK") {
  const v = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(Math.round(n));
  // Gjestene ser symbolet slik det skrives i landet (kr, kr., €), ikke valutakoden.
  return `${v} ${CURRENCY_SYMBOL[currency.toUpperCase()] ?? currency}`;
}

const LOCALES: Record<string, string> = { nb: "nb-NO", no: "nb-NO", nn: "nn-NO", sv: "sv-SE", da: "da-DK", fi: "fi-FI", en: "en-GB", de: "de-DE", fr: "fr-FR", nl: "nl-NL" };

export function formatDay(isoDate: string, lang = "nb") {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(LOCALES[lang] ?? "nb-NO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

export interface RenderContext {
  booking?: AutoBooking;
  guest?: AutoGuest;
  property?: AutoProperty;
  hostName?: string;
  orgName?: string;
  now?: Date;
}

export function variableValues(ctx: RenderContext): Record<string, string | undefined> {
  const { booking: b, guest: g, property: p } = ctx;
  const lang = g?.language ?? "nb";
  const today = (ctx.now ?? new Date()).toISOString().slice(0, 10);
  return {
    "guest.first_name": g?.firstName,
    "guest.full_name": g ? [g.firstName, g.lastName].filter(Boolean).join(" ") : undefined,
    "guest.email": g?.email ?? undefined,
    "guest.phone": g?.phone ?? undefined,
    "booking.code": b?.code,
    "booking.check_in": b ? formatDay(b.checkIn, lang) : undefined,
    "booking.check_out": b ? formatDay(b.checkOut, lang) : undefined,
    "booking.check_in_time": p?.checkInTime,
    "booking.check_out_time": p?.checkOutTime,
    "booking.nights": b ? String(b.nights) : undefined,
    "booking.guests": b ? String(b.adults + b.children) : undefined,
    "booking.total": b ? formatMoney(b.total, b.currency) : undefined,
    "booking.balance_due": b ? formatMoney(Math.max(0, b.total - b.paid), b.currency) : undefined,
    "booking.channel": b ? CHANNEL_NAMES[b.channel] ?? b.channel : undefined,
    "booking.days_until_check_in": b ? String(Math.max(0, daysBetween(today, b.checkIn))) : undefined,
    "property.name": p?.name,
    "property.address": p?.address ?? p?.city ?? undefined,
    "property.wifi_name": p?.wifiName ?? undefined,
    "property.wifi_password": p?.wifiPassword ?? undefined,
    "property.door_code": p?.doorCode ?? undefined,
    "property.access_instructions": p?.accessInstructions ?? undefined,
    "property.parking": p?.parkingInfo ?? undefined,
    "property.guidebook_url": p?.guidebookUrl ?? undefined,
    "host.name": ctx.hostName,
    "host.company": ctx.orgName,
  };
}

const VAR_RE = /\{\{\s*([\p{L}_]+\.[\p{L}_]+)\s*\}\}/gu;

export interface RenderResult {
  text: string;
  /** Variabler som finnes men mangler verdi for denne bookingen. */
  missing: string[];
  /** Variabler som ikke finnes i det hele tatt (skrivefeil). */
  unknown: string[];
}

/** Variabler som hentes ved sending (låser, ID-sjekk, tilleggsbutikk), ikke fra konteksten. */
export const DYNAMIC_VARIABLES = new Set(["property.door_code", "booking.addon_url", "guest.verification_url", "guest.checkin_url", "property.guidebook_url"]);

/**
 * Variabler der linjen utelates når verdien uttrykkelig er tom (""), i stedet for at meldingen stoppes.
 * Brukes for dørkoden: har eiendommen ingen smartlås, finnes det ingen kode, og da skal det ikke stå noe om den.
 * Innsjekklenken: krever ikke eiendommen ID-sjekk eller kontrakt, utelates linjen.
 */
export const OPTIONAL_LINE_VARIABLES = new Set(["property.door_code", "guest.checkin_url"]);

/** Fjerner linjer som bare gir mening med en valgfri variabel, og en ren etikettlinje rett over («Dørkode:»). */
function dropOptionalLines(template: string, empty: Set<string>): string {
  if (!empty.size) return template;
  const out: string[] = [];
  for (const line of template.split("\n")) {
    const vars = [...line.matchAll(VAR_RE)].map((m) => m[1]);
    if (vars.some((k) => empty.has(k))) {
      const prev = out[out.length - 1];
      if (prev !== undefined && /:\s*$/.test(prev) && !VAR_RE.test(prev)) out.pop();
      VAR_RE.lastIndex = 0;
      continue;
    }
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

export function renderTemplate(template: string, ctx: RenderContext, extra: Record<string, string | undefined> = {}): RenderResult {
  const values: Record<string, string | undefined> = { ...variableValues(ctx), "booking.addon_url": undefined, "guest.verification_url": undefined, "guest.checkin_url": undefined };
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) values[k] = v;
  const omit = new Set(Object.entries(extra).filter(([k, v]) => v === "" && OPTIONAL_LINE_VARIABLES.has(k)).map(([k]) => k));
  const missing = new Set<string>();
  const unknown = new Set<string>();
  const text = dropOptionalLines(template, omit).replace(VAR_RE, (whole, key: string) => {
    if (!(key in values)) {
      unknown.add(key);
      return whole;
    }
    const v = values[key];
    if (v == null || v === "") {
      missing.add(key);
      return "";
    }
    return v;
  });
  return { text: text.replace(/[ \t]+\n/g, "\n").trim(), missing: [...missing], unknown: [...unknown] };
}

/** Variablene som brukes i en mal (for validering i byggeren). */
export function usedVariables(template: string): string[] {
  return [...new Set([...template.matchAll(VAR_RE)].map((m) => m[1]))];
}
