/**
 * Validering og rydding av det dashbordet sender inn før det lagres.
 * Kaster Error med norsk melding som vises til verten.
 */
import type { OrgPatch, PropertyInput } from "./types";
import { ORG_COUNTRIES, ORG_CURRENCIES } from "./types";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TYPES = ["Hytte", "Leilighet", "Rorbu", "Lodge", "Hus"];
const COUNTRIES = ["Norge", "Sverige", "Danmark"];
const STATUSES = ["aktiv", "pause", "utkast"];
export const TIMEZONES = ["Europe/Oslo", "Europe/Stockholm", "Europe/Copenhagen", "Europe/Helsinki"];
export const ORG_LOCALES = ["nb", "sv", "da", "fi", "en"];
export const MAX_IMAGES = 40;

const text = (v: unknown, max: number, label: string) => {
  const s = String(v ?? "").trim();
  if (s.length > max) throw new Error(`${label} kan være maks ${max} tegn.`);
  return s;
};

function int(v: unknown, label: string, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n) || Math.round(n) !== n) throw new Error(`${label} må være et helt tall.`);
  if (n < min || n > max) throw new Error(`${label} må være mellom ${min} og ${max}.`);
  return n;
}

function money(v: unknown, label: string, max = 1_000_000) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} må være 0 eller mer.`);
  if (n > max) throw new Error(`${label} er for høy.`);
  return Math.round(n * 100) / 100;
}

/** Bilde: http(s)-adresse eller Unsplash-ID (demodata). */
export function isImageRef(v: string) {
  if (/^https:\/\/[^\s]+$/i.test(v)) {
    try {
      new URL(v);
      return true;
    } catch {
      return false;
    }
  }
  return /^[0-9]{10,}-[0-9a-f]{8,}$/i.test(v);
}

/** Returnerer bare feltene som var med i patchen, ryddet. `requireName` for ny eiendom. */
export function cleanPropertyInput(input: Partial<PropertyInput>, opts: { requireName?: boolean } = {}): Partial<PropertyInput> {
  const out: Partial<PropertyInput> = {};
  const has = (k: keyof PropertyInput) => input[k] !== undefined;

  if (has("name") || opts.requireName) {
    out.name = text(input.name, 120, "Navnet");
    if (out.name.length < 2) throw new Error("Gi eiendommen et navn (minst 2 tegn).");
  }
  if (has("nickname")) out.nickname = text(input.nickname, 60, "Kortnavnet");
  if (has("type")) {
    if (!TYPES.includes(input.type!)) throw new Error("Ukjent type eiendom.");
    out.type = input.type;
  }
  if (has("city")) out.city = text(input.city, 80, "Sted");
  if (has("region")) out.region = text(input.region, 80, "Region");
  if (has("country")) {
    if (!COUNTRIES.includes(input.country!)) throw new Error("Velg Norge, Sverige eller Danmark.");
    out.country = input.country;
  }
  if (has("address")) out.address = text(input.address, 160, "Adressen");
  if (has("postalCode")) {
    out.postalCode = text(input.postalCode, 12, "Postnummeret");
    if (out.postalCode && !/^[0-9A-Za-z -]{3,12}$/.test(out.postalCode)) throw new Error("Postnummeret ser ikke riktig ut.");
  }
  if (has("municipality")) out.municipality = text(input.municipality, 80, "Kommune");
  if (has("municipalityCode")) {
    out.municipalityCode = text(input.municipalityCode, 4, "Kommunenummeret");
    if (out.municipalityCode && !/^\d{4}$/.test(out.municipalityCode)) throw new Error("Kommunenummeret skal ha fire siffer, f.eks. 5501 for Tromsø.");
  }
  if (has("registrationNumber")) out.registrationNumber = text(input.registrationNumber, 60, "Registreringsnummeret");
  if (has("description")) out.description = text(input.description, 6000, "Beskrivelsen");
  if (has("houseRules")) out.houseRules = text(input.houseRules, 4000, "Husreglene");
  if (has("accessInstructions")) out.accessInstructions = text(input.accessInstructions, 2000, "Adkomstinfo");
  if (has("wifiName")) out.wifiName = text(input.wifiName, 80, "Wifi-navnet");
  if (has("wifiPassword")) out.wifiPassword = text(input.wifiPassword, 80, "Wifi-passordet");

  if (has("bedrooms")) out.bedrooms = int(input.bedrooms, "Soverom", 0, 50);
  if (has("beds")) out.beds = int(input.beds, "Senger", 0, 100);
  if (has("bathrooms")) {
    const n = Number(input.bathrooms);
    if (!Number.isFinite(n) || n < 0 || n > 50 || (n * 2) % 1 !== 0) throw new Error("Bad må være et tall i hele eller halve (f.eks. 1,5).");
    out.bathrooms = n;
  }
  if (has("maxGuests")) out.maxGuests = int(input.maxGuests, "Maks gjester", 1, 100);
  if (has("minNights")) out.minNights = int(input.minNights, "Minimum netter", 1, 365);

  if (has("baseRate")) {
    out.baseRate = money(input.baseRate, "Grunnprisen");
    if (out.baseRate <= 0) throw new Error("Sett en grunnpris per natt.");
  }
  if (has("weekendRate")) out.weekendRate = input.weekendRate === null ? (null as unknown as undefined) : money(input.weekendRate, "Helgeprisen");
  if (has("minRate")) out.minRate = money(input.minRate, "Minsteprisen");
  if (has("cleaningFee")) out.cleaningFee = money(input.cleaningFee, "Rengjøringsgebyret", 100_000);
  if (has("extraGuestFee")) out.extraGuestFee = money(input.extraGuestFee, "Tillegg per ekstra gjest", 100_000);

  for (const k of ["checkInTime", "checkOutTime"] as const) {
    if (!has(k)) continue;
    const v = String(input[k]).slice(0, 5);
    if (!TIME.test(v)) throw new Error("Klokkeslett skrives som 15:00.");
    out[k] = v;
  }

  if (has("amenities")) {
    const list = [...new Set((input.amenities ?? []).map((a) => text(a, 60, "Fasilitet")).filter(Boolean))];
    if (list.length > 80) throw new Error("Maks 80 fasiliteter.");
    out.amenities = list;
  }
  if (has("images")) {
    const list = [...new Set((input.images ?? []).map((u) => String(u).trim()).filter(Boolean))];
    if (list.length > MAX_IMAGES) throw new Error(`Maks ${MAX_IMAGES} bilder per eiendom.`);
    const bad = list.find((u) => !isImageRef(u));
    if (bad) throw new Error("Bildeadressen må starte med https://");
    out.images = list;
  }
  if (has("status")) {
    if (!STATUSES.includes(input.status!)) throw new Error("Ukjent status.");
    out.status = input.status;
  }
  return out;
}

export function cleanOrgPatch(input: OrgPatch): OrgPatch {
  const out: OrgPatch = {};
  if (input.name !== undefined) {
    out.name = text(input.name, 120, "Navnet");
    if (!out.name) throw new Error("Organisasjonen må ha et navn.");
  }
  if (input.email !== undefined) {
    out.email = text(input.email, 254, "E-postadressen");
    if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) throw new Error("Skriv inn en gyldig e-postadresse.");
  }
  if (input.phone !== undefined) {
    out.phone = text(input.phone, 30, "Telefonnummeret");
    if (out.phone && !/^\+?[0-9 ()-]{5,30}$/.test(out.phone)) throw new Error("Telefonnummeret ser ikke riktig ut.");
  }
  if (input.orgNumber !== undefined) out.orgNumber = text(input.orgNumber, 30, "Organisasjonsnummeret");
  if (input.address !== undefined) out.address = text(input.address, 160, "Adressen");
  if (input.postalCode !== undefined) out.postalCode = text(input.postalCode, 12, "Postnummeret");
  if (input.city !== undefined) out.city = text(input.city, 80, "Poststed");
  if (input.country !== undefined) {
    if (!(ORG_COUNTRIES as readonly string[]).includes(input.country)) throw new Error("Velg et land fra listen.");
    out.country = input.country;
  }
  if (input.currency !== undefined) {
    if (!(ORG_CURRENCIES as readonly string[]).includes(input.currency)) throw new Error("Velg NOK, SEK, DKK eller EUR.");
    out.currency = input.currency;
  }
  if (input.timezone !== undefined) {
    if (!TIMEZONES.includes(input.timezone)) throw new Error("Velg en tidssone fra listen.");
    out.timezone = input.timezone;
  }
  if (input.locale !== undefined) {
    if (!ORG_LOCALES.includes(input.locale)) throw new Error("Velg et språk fra listen.");
    out.locale = input.locale;
  }
  for (const k of ["defaultCheckInTime", "defaultCheckOutTime"] as const) {
    if (input[k] === undefined) continue;
    if (!TIME.test(input[k]!)) throw new Error("Klokkeslett skrives som 15:00.");
    out[k] = input[k];
  }
  return out;
}
