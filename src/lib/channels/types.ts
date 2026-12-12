/**
 * Domenetyper for kanallaget.
 *
 * Modellen er bevisst formet etter Channex sin API (ARI = Availability,
 * Rates, Inventory + booking-revisjoner), slik at iCal bare er en enklere
 * adapter mot samme kontrakt, og Channex kan slås på uten å endre resten
 * av systemet.
 *
 * Datoer er alltid "YYYY-MM-DD" (lokal kalenderdato for enheten).
 * Et opphold er halvåpent: [checkIn, checkOut) – utsjekksdagen er ledig.
 */

export type ISODate = string;

/** Hvilken integrasjon som snakker med kanalen. */
export type ProviderId = "ical" | "channex";

/** Kanalen gjesten faktisk booket på (speiler enum channel_id i databasen). */
export type ChannelId =
  | "airbnb"
  | "booking"
  | "vrbo"
  | "expedia"
  | "google"
  | "direct"
  | "other";

export type BookingKind = "reservation" | "block" | "owner_stay";

/** Kobling mellom én enhet hos oss og én kanal via én provider. */
export interface ChannelConnection {
  id: string;
  organizationId: string;
  propertyId: string | null;
  unitId: string;
  provider: ProviderId;
  channel: ChannelId;
  enabled: boolean;
  /** iCal: URL vi henter kanalens kalender fra. */
  icalImportUrl?: string | null;
  /** Channex: eksterne IDer. */
  channexPropertyId?: string | null;
  channexRoomTypeId?: string | null;
  channexRatePlanId?: string | null;
  /** HTTP-cache for iCal-henting. */
  etag?: string | null;
  lastModified?: string | null;
  lastSyncedAt?: string | null;
  lastError?: string | null;
}

/** ARI: tilgjengelighet per enhet (Channex: POST /availability). */
export interface AvailabilityUpdate {
  unitId: string;
  dateFrom: ISODate;
  /** Inklusiv, som i Channex. */
  dateTo: ISODate;
  /** 0 = stengt/booket, 1 = ledig (enheter er stort sett enkeltstående). */
  availability: number;
}

/** ARI: pris og restriksjoner per rateplan (Channex: POST /restrictions). */
export interface RestrictionUpdate {
  unitId: string;
  ratePlanId: string;
  dateFrom: ISODate;
  /** Inklusiv. */
  dateTo: ISODate;
  /** Pris i hele kroner/øre som desimalstreng, f.eks. "1450.00". */
  rate?: string;
  minStay?: number;
  maxStay?: number;
  closedToArrival?: boolean;
  closedToDeparture?: boolean;
  stopSell?: boolean;
}

export type RevisionStatus = "new" | "modified" | "cancelled";

/**
 * En endring på en booking fra en kanal. Tilsvarer Channex sin
 * booking_revision; for iCal lager synkmotoren disse ved å sammenligne
 * kalenderen med forrige import.
 */
export interface BookingRevision {
  provider: ProviderId;
  /** Unik ID for selve revisjonen (Channex revision id, eller iCal uid+hash). */
  revisionId: string;
  /** Stabil referanse for bookingen hos kanalen (OTA-kode eller iCal UID). */
  externalRef: string;
  channel: ChannelId;
  status: RevisionStatus;
  kind: BookingKind;
  checkIn: ISODate;
  checkOut: ISODate;
  /** Channex room type ID, brukes til å finne riktig enhet. */
  externalUnitRef?: string;
  guestName?: string | null;
  guestEmail?: string | null;
  guestPhone?: string | null;
  adults?: number | null;
  children?: number | null;
  amount?: string | null;
  currency?: string | null;
  notes?: string | null;
  raw?: unknown;
}

/** Hva en provider kan. Brukes til å skjule/vise funksjoner i UI. */
export interface ProviderCapabilities {
  importBookings: boolean;
  exportCalendar: boolean;
  pushAvailability: boolean;
  pushRates: boolean;
  /** Mottar bookinger som push (webhooks) i stedet for kun polling. */
  webhooks: boolean;
  /** Gjestedata (navn, e-post, telefon, beløp) følger med bookinger. */
  guestDetails: boolean;
}

/** En booking slik synk og konfliktsjekk ser den. */
export interface StayRecord {
  id: string;
  unitId: string;
  checkIn: ISODate;
  checkOut: ISODate;
  status: string;
  kind: BookingKind;
  channel: ChannelId;
  externalRef?: string | null;
  guestName?: string | null;
}
