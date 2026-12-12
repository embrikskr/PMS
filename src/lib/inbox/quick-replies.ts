/**
 * Hurtigsvar: korte svarmaler verten redigerer selv, med variabler som fylles
 * ut for samtalen ({{gjest.fornavn}}, {{dørkode}} …).
 *
 * Viktig: en variabel uten ekte verdi blir aldri gjettet. Den settes inn som en
 * tydelig markør («[FYLL INN: dørkode]»), og meldinger med markør eller
 * gjenstående {{…}} kan ikke sendes.
 */
import { formatDay } from "@/lib/automations/variables";

export interface QuickReply {
  id: string;
  title: string;
  body: string;
  language: string | null;
  position: number;
}

export interface QuickReplyInput {
  title: string;
  body: string;
  language?: string | null;
}

export interface QuickReplyVariable {
  key: string;
  label: string;
}

export const QUICK_REPLY_VARIABLES: QuickReplyVariable[] = [
  { key: "gjest.fornavn", label: "Gjestens fornavn" },
  { key: "innsjekk", label: "Innsjekkdato" },
  { key: "utsjekk", label: "Utsjekkdato" },
  { key: "innsjekktid", label: "Innsjekktid" },
  { key: "utsjekktid", label: "Utsjekktid" },
  { key: "eiendom.navn", label: "Eiendommens navn" },
  { key: "adresse", label: "Adresse" },
  { key: "dørkode", label: "Dørkode" },
  { key: "wifi", label: "Wifi (navn og passord)" },
  { key: "guide_lenke", label: "Lenke til gjesteguide" },
];

const LABEL = new Map(QUICK_REPLY_VARIABLES.map((v) => [v.key, v.label.toLowerCase()]));

/** Standardsett for nye organisasjoner. Ingen koder eller andre fakta, bare variabler. */
export const DEFAULT_QUICK_REPLIES: QuickReplyInput[] = [
  {
    title: "Innsjekk og dørkode",
    body: "Hei {{gjest.fornavn}}!\n\nInnsjekk er {{innsjekk}} fra kl. {{innsjekktid}}. Adressen er {{adresse}}.\nDørkoden er {{dørkode}}.\n\nVelkommen!",
    language: "nb",
  },
  { title: "Wifi", body: "Hei {{gjest.fornavn}}! Wifi: {{wifi}}", language: "nb" },
  { title: "Gjesteguide", body: "Hei {{gjest.fornavn}}! Veibeskrivelse, parkering og husregler finner du i gjesteguiden: {{guide_lenke}}", language: "nb" },
  { title: "Utsjekk", body: "Hei {{gjest.fornavn}}! En liten påminnelse: utsjekk er {{utsjekk}} innen kl. {{utsjekktid}}. God tur videre!", language: "nb" },
  { title: "Takk for oppholdet", body: "Tusen takk for besøket, {{gjest.fornavn}}! Vi håper dere hadde det fint i {{eiendom.navn}}. Velkommen tilbake.", language: "nb" },
];

/** Det vi faktisk vet om samtalen. Alt er valgfritt: mangler det, blir det en markør. */
export interface QuickReplyContext {
  guestFirstName?: string | null;
  /** ISO-dato (YYYY-MM-DD). */
  checkIn?: string | null;
  checkOut?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  propertyName?: string | null;
  address?: string | null;
  /** Kode fra smartlås-laget for denne bookingen. Aldri en standardverdi. */
  doorCode?: string | null;
  wifiName?: string | null;
  wifiPassword?: string | null;
  guideUrl?: string | null;
  language?: string | null;
}

const clean = (v?: string | null) => (v && v.trim() ? v.trim() : undefined);

export function quickReplyValues(ctx: QuickReplyContext): Record<string, string | undefined> {
  const lang = ctx.language ?? "nb";
  const day = (iso?: string | null) => {
    const v = clean(iso);
    if (!v || !/^\d{4}-\d{2}-\d{2}/.test(v)) return undefined;
    return formatDay(v.slice(0, 10), lang);
  };
  const wifiName = clean(ctx.wifiName);
  const wifiPassword = clean(ctx.wifiPassword);
  return {
    "gjest.fornavn": clean(ctx.guestFirstName),
    innsjekk: day(ctx.checkIn),
    utsjekk: day(ctx.checkOut),
    innsjekktid: clean(ctx.checkInTime),
    utsjekktid: clean(ctx.checkOutTime),
    "eiendom.navn": clean(ctx.propertyName),
    adresse: clean(ctx.address),
    dørkode: clean(ctx.doorCode),
    // Wifi uten passord er ikke nyttig for gjesten: da mangler den.
    wifi: wifiName && wifiPassword ? `${wifiName}, passord: ${wifiPassword}` : undefined,
    guide_lenke: clean(ctx.guideUrl),
  };
}

const VAR_RE = /\{\{\s*([^{}]*?)\s*\}\}/g;
const MARKER_RE = /\[FYLL INN: [^\]]*\]/;

export function missingMarker(key: string): string {
  return `[FYLL INN: ${LABEL.get(key) ?? key}]`;
}

export interface FilledQuickReply {
  text: string;
  /** Variabler uten verdi for denne samtalen (satt inn som markør). */
  missing: string[];
  /** Variabler som ikke finnes (skrivefeil i malen), også satt inn som markør. */
  unknown: string[];
}

/** Fyller ut variablene. Ingenting gjettes: det som mangler blir en synlig markør. */
export function fillQuickReply(template: string, ctx: QuickReplyContext): FilledQuickReply {
  const values = quickReplyValues(ctx);
  const missing = new Set<string>();
  const unknown = new Set<string>();
  const text = template.replace(VAR_RE, (_whole, raw: string) => {
    const key = raw.trim().toLowerCase();
    if (!Object.hasOwn(values, key)) {
      unknown.add(raw.trim());
      return missingMarker(raw.trim());
    }
    const v = values[key];
    if (!v) {
      missing.add(key);
      return missingMarker(key);
    }
    return v;
  });
  return { text, missing: [...missing], unknown: [...unknown] };
}

/** Sann hvis teksten har en markør eller en variabel som ikke er fylt ut. Slike sendes aldri. */
export function hasUnfilled(text: string): boolean {
  return MARKER_RE.test(text) || /\{\{[^{}]*\}\}/.test(text);
}

/** Variablene som brukes i en mal, og hvilke av dem som er ukjente. */
export function quickReplyVariablesUsed(template: string): { used: string[]; unknown: string[] } {
  const used = [...new Set([...template.matchAll(VAR_RE)].map((m) => m[1].trim().toLowerCase()))];
  return { used, unknown: used.filter((k) => !LABEL.has(k)) };
}

export function validateQuickReply(input: unknown): { ok: true; value: QuickReplyInput } | { ok: false; error: string } {
  const i = (input ?? {}) as Record<string, unknown>;
  const title = typeof i.title === "string" ? i.title.trim() : "";
  const body = typeof i.body === "string" ? i.body.trim() : "";
  const language = typeof i.language === "string" && /^[a-z]{2}$/.test(i.language) ? i.language : null;
  if (!title) return { ok: false, error: "Hurtigsvaret må ha en tittel." };
  if (title.length > 80) return { ok: false, error: "Tittelen kan være maks 80 tegn." };
  if (!body) return { ok: false, error: "Hurtigsvaret må ha en tekst." };
  if (body.length > 4000) return { ok: false, error: "Teksten kan være maks 4000 tegn." };
  const { unknown } = quickReplyVariablesUsed(body);
  if (unknown.length) return { ok: false, error: `Ukjent variabel: {{${unknown[0]}}}. Velg fra listen.` };
  return { ok: true, value: { title, body, language } };
}
