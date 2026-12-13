/**
 * Validering av skjema fra nettsiden (kontakt, demo, tilbud, partner). Ren funksjon uten sideeffekter.
 * Feltnavnene er de norske navnene skjemaene bruker (navn, epost, telefon ...).
 */
export const LEAD_KINDS = ["kontakt", "demo", "tilbud", "partner", "tilgang"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

export interface LeadInput {
  kind: LeadKind;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  units: number | null;
  topic: string | null;
  message: string | null;
  /** Øvrige felt: land, system, pakke, type. */
  meta: Record<string, string>;
}

export type ParseResult =
  | { ok: true; lead: LeadInput }
  /** Honeypot-feltet var fylt ut: late som alt gikk bra, men ikke lagre eller sende noe. */
  | { ok: true; lead: null; spam: true }
  | { ok: false; error: string; field?: string };

/** Skjult felt som mennesker ikke ser. Roboter fyller det gjerne ut. */
export const HONEYPOT_FIELD = "nettside";

const MAX = { name: 120, email: 254, phone: 40, company: 160, topic: 120, message: 4000, meta: 200 };
const META_KEYS = ["land", "system", "pakke", "type"] as const;
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

function str(v: unknown): string {
  // Fjerner kontrolltegn (bl.a. linjeskift i enkeltlinjefelt hindrer e-posthode-injeksjon).
  return typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim() : typeof v === "number" ? String(v) : "";
}
const oneLine = (v: unknown) => str(v).replace(/\s+/g, " ");

export function parseLead(body: unknown): ParseResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Ugyldig skjema." };
  const b = body as Record<string, unknown>;

  if (str(b[HONEYPOT_FIELD])) return { ok: true, lead: null, spam: true };

  const kind = str(b.kind) as LeadKind;
  if (!LEAD_KINDS.includes(kind)) return { ok: false, error: "Ugyldig skjema." };

  const name = oneLine(b.navn);
  const email = oneLine(b.epost).toLowerCase();
  const phone = oneLine(b.telefon);
  const company = oneLine(b.firma);
  const topic = oneLine(b.emne);
  const message = str(b.melding);

  if (!name) return { ok: false, error: "Skriv inn navnet ditt.", field: "navn" };
  if (name.length > MAX.name) return { ok: false, error: "Navnet er for langt.", field: "navn" };
  if (!email || email.length > MAX.email || !EMAIL_RE.test(email)) return { ok: false, error: "Skriv inn en gyldig e-postadresse.", field: "epost" };
  if (phone.length > MAX.phone || (phone && !/^[+()\d\s-]{5,}$/.test(phone))) return { ok: false, error: "Telefonnummeret ser ikke riktig ut.", field: "telefon" };
  if (company.length > MAX.company) return { ok: false, error: "Firmanavnet er for langt.", field: "firma" };
  if (topic.length > MAX.topic) return { ok: false, error: "Emnet er for langt.", field: "emne" };
  if (message.length > MAX.message) return { ok: false, error: `Meldingen er for lang (maks ${MAX.message} tegn).`, field: "melding" };

  let units: number | null = null;
  const rawUnits = oneLine(b.enheter);
  if (rawUnits) {
    units = Number(rawUnits);
    if (!Number.isInteger(units) || units < 1 || units > 10_000) return { ok: false, error: "Antall enheter må være et helt tall.", field: "enheter" };
  }

  if (kind === "kontakt" && !message) return { ok: false, error: "Skriv en melding.", field: "melding" };
  if ((kind === "demo" || kind === "tilbud" || kind === "tilgang") && units === null) return { ok: false, error: "Fyll inn antall enheter.", field: "enheter" };
  if (kind === "partner" && !company) return { ok: false, error: "Skriv inn firmanavnet.", field: "firma" };

  const meta: Record<string, string> = {};
  for (const k of META_KEYS) {
    const v = oneLine(b[k]).slice(0, MAX.meta);
    if (v) meta[k] = v;
  }

  return {
    ok: true,
    lead: { kind, name, email, phone: phone || null, company: company || null, units, topic: topic || null, message: message || null, meta },
  };
}
