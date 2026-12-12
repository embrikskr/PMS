/** Smartlås: låser koblet til eiendommer, og tidsbegrensede koder per booking. */

/** Hvem vi snakker med. Seam dekker Yale, igloohome, Nuki, August, Schlage m.fl. i ett API. */
export type LockProviderId = "seam" | "nuki" | "demo";

export type LockBrand = "nuki" | "yale" | "igloohome" | "glue" | "danalock" | "august" | "schlage" | "ttlock" | "other";

export interface CodeRules {
  /** Antall sifre. */
  length: number;
  /** Lov med 0? (Nuki Keypad har ikke 0-tast.) */
  allowZero: boolean;
  /** Koder som ikke kan starte slik (Nuki: "12"). */
  forbiddenPrefixes: string[];
}

export interface SmartLock {
  id: string;
  organizationId: string;
  propertyId: string | null;
  provider: LockProviderId;
  brand: LockBrand;
  name: string;
  /** Låsens id hos leverandøren (Seam device_id, Nuki smartlockId). */
  externalId: string;
  online: boolean;
  /** 0–1, null hvis ukjent. */
  battery: number | null;
  /** Offline-låser (igloohome algoPIN) lager koden selv; vi kan ikke velge sifrene. */
  offlineCodes: boolean;
  rules: CodeRules;
  createdAt: string;
}

export type CodeKind = "guest" | "cleaner" | "manual";

export type CodeStatus =
  | "pending" // planlagt, ikke sendt til låsen ennå
  | "setting" // sendt, venter på at låsen bekrefter
  | "active" // ligger i låsen
  | "removing"
  | "removed"
  | "expired"
  | "failed";

export interface AccessCode {
  id: string;
  organizationId: string;
  lockId: string;
  bookingId: string | null;
  taskId: string | null;
  kind: CodeKind;
  name: string;
  code: string;
  startsAt: string; // ISO
  endsAt: string; // ISO
  status: CodeStatus;
  externalId: string | null;
  error: string | null;
  /** Når koden ble sendt til gjesten (meldingsmalen {dørkode}). */
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LockSettings {
  organizationId: string;
  /** Lag koder automatisk for bekreftede bookinger. */
  autoCodes: boolean;
  /** Hvor mange dager før innsjekk koden legges inn i låsen. */
  horizonDays: number;
  /** Minutter før innsjekk koden virker (tidlig ankomst). */
  earlyMinutes: number;
  /** Minutter etter utsjekk koden fortsatt virker. */
  lateMinutes: number;
  /** Gi renholder en egen kode i vinduet mellom utsjekk og neste innsjekk. */
  cleanerCodes: boolean;
}

export const DEFAULT_LOCK_SETTINGS: Omit<LockSettings, "organizationId"> = {
  autoCodes: true,
  horizonDays: 14,
  earlyMinutes: 0,
  lateMinutes: 30,
  cleanerCodes: true,
};

export const BRAND_LABEL: Record<LockBrand, string> = {
  nuki: "Nuki",
  yale: "Yale Doorman",
  igloohome: "igloohome",
  glue: "Glue",
  danalock: "Danalock",
  august: "August",
  schlage: "Schlage",
  ttlock: "TTLock",
  other: "Annen lås",
};

export const PROVIDER_LABEL: Record<LockProviderId, string> = {
  seam: "Seam (Yale, igloohome, Nuki m.fl.)",
  nuki: "Nuki Web API",
  demo: "Demo",
};
