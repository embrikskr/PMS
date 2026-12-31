/**
 * Felles datalag for Northguest. Alle sider og tråder henter og endrer data via
 * getRepo() (innlogget, respekterer RLS) eller getPublicRepo() (offentlige sider
 * som direktebooking og guidebok, uten innlogging).
 *
 * To implementasjoner:
 *  - SupabaseRepo når Supabase er satt opp (NEXT_PUBLIC_SUPABASE_URL + ANON_KEY)
 *  - DemoRepo ellers: muterbare demodata i minnet (nullstilles ved omstart)
 *
 * Datoer: Date-objekter (midnatt lokal tid for dagsdatoer). ISO-dager ("2026-12-24")
 * brukes som nøkler i kalenderen.
 */
import type {
  Booking,
  BookingStatus,
  ChannelId,
  Conversation,
  Expense,
  Guest,
  Invitation,
  Message,
  OrgRoleId,
  Property,
  Review,
  Task,
  TaskStatus,
  TaskType,
  TeamMember,
} from "@/lib/app/types";

export type { Booking, BookingStatus, ChannelId, Conversation, Expense, Guest, Invitation, Message, OrgRoleId, Property, Review, Task, TaskStatus, TaskType, TeamMember };

export type DataMode = "demo" | "live";

export interface OrgInfo {
  id: string;
  name: string;
  slug: string;
  currency: string;
  /** Innstillinger fra organizations.settings (f.eks. ai_autopilot, auto_cleaning_tasks). */
  settings: Record<string, unknown>;
  email?: string | null;
  phone?: string | null;
  orgNumber?: string | null;
  address?: string | null;
  postalCode?: string | null;
  city?: string | null;
  /** ISO-landkode: NO, SE, DK, FI. */
  country?: string;
  timezone?: string;
  /** Standardspråk for organisasjonen (nb, sv, da, fi, en). */
  locale?: string;
}

/** Felt på organisasjonen som kan endres fra Innstillinger. */
export interface OrgPatch {
  name?: string;
  email?: string | null;
  phone?: string | null;
  orgNumber?: string | null;
  address?: string | null;
  postalCode?: string | null;
  city?: string | null;
  country?: string;
  currency?: string;
  timezone?: string;
  locale?: string;
  /** Standard inn-/utsjekk for nye eiendommer ("15:00"). Lagres i settings. */
  defaultCheckInTime?: string;
  defaultCheckOutTime?: string;
}

export const ORG_CURRENCIES = ["NOK", "SEK", "DKK", "EUR"] as const;
export const ORG_COUNTRIES = ["NO", "SE", "DK", "FI"] as const;
export const ORG_ROLES: OrgRoleId[] = ["owner", "admin", "manager", "staff", "cleaner"];

/** Overstyring for én natt i kalenderen (unit_calendar). */
export interface CalendarDay {
  price?: number;
  minStay?: number;
  closed?: boolean;
  note?: string;
}

/** Én rad i en masseoppdatering av kalenderen. */
export interface CalendarBulkChange {
  propertyId: string;
  dates: string[];
  patch: CalendarDay | null;
}

/** propertyId → ISO-dag → overstyring */
export type CalendarMap = Record<string, Record<string, CalendarDay>>;

/** Alt dashboardet trenger for å tegne seg, hentet én gang per forespørsel i layouten. */
export interface Snapshot {
  mode: DataMode;
  org: OrgInfo;
  user: { id: string; name: string; email: string | null; role: string };
  properties: Property[];
  guests: Guest[];
  bookings: Booking[];
  conversations: Conversation[];
  tasks: Task[];
  reviews: Review[];
  expenses: Expense[];
  team: TeamMember[];
  calendar: CalendarMap;
}

export interface Quote {
  propertyId: string;
  checkIn: Date;
  checkOut: Date;
  nights: number;
  nightly: { date: string; price: number }[];
  accommodation: number;
  cleaningFee: number;
  extraGuestFee: number;
  taxes: number;
  total: number;
  currency: string;
  available: boolean;
  /** Hvorfor ikke tilgjengelig / ikke gyldig, på norsk. */
  reason?: string;
  minStay: number;
}

export interface GuestInput {
  name: string;
  email?: string;
  phone?: string;
  country?: string;
  language?: string;
}

export interface CreateBookingInput {
  propertyId: string;
  checkIn: Date | string;
  checkOut: Date | string;
  guest: GuestInput & { id?: string };
  adults: number;
  children?: number;
  channel?: ChannelId;
  /** manual = lagt inn i dashboardet, website = direktebooking */
  source?: "manual" | "website" | "api";
  /** Standard "bekreftet". "forespørsel" lagres som DB-status pending og holder datoene til den bekreftes eller avbestilles. */
  status?: BookingStatus;
  /** Overstyr beløp; ellers brukes quote(). */
  amounts?: Partial<Pick<Booking, "accommodation" | "cleaningFee" | "taxes" | "total" | "paid" | "channelFee">>;
  notes?: string;
  kind?: "reservation" | "block" | "owner_stay";
  /** Kundens egen ID (åpent API). */
  externalId?: string;
  /** Hopp over minimum netter og maks gjester (import via API). Opptatte datoer stoppes alltid. */
  ignoreRestrictions?: boolean;
}

export interface BookingPatch {
  checkIn?: Date | string;
  checkOut?: Date | string;
  adults?: number;
  children?: number;
  status?: BookingStatus;
  paid?: number;
  total?: number;
  notes?: string;
}

export interface PropertyInput {
  name: string;
  nickname?: string;
  type?: Property["type"];
  city?: string;
  region?: string;
  country?: Property["country"];
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  maxGuests?: number;
  baseRate?: number;
  weekendRate?: number;
  minRate?: number;
  minNights?: number;
  cleaningFee?: number;
  checkInTime?: string;
  checkOutTime?: string;
  description?: string;
  amenities?: string[];
  images?: string[];
  status?: Property["status"];
  wifiName?: string;
  wifiPassword?: string;
  accessInstructions?: string;
  houseRules?: string;
  extraGuestFee?: number;
  address?: string;
  postalCode?: string;
  municipality?: string;
  municipalityCode?: string;
  registrationNumber?: string;
}

export interface TaskInput {
  title: string;
  type: TaskType;
  propertyId: string;
  bookingId?: string;
  assignee?: string;
  due: Date | string;
  priority?: Task["priority"];
  checklist?: { label: string; done: boolean }[];
  cost?: number;
  description?: string;
  /** Laget av systemet (automasjon/kanalsynk), ikke av en person. */
  autoCreated?: boolean;
}

export interface SendMessageOptions {
  aiGenerated?: boolean;
  /** Planlegg sending (automasjoner). */
  scheduledFor?: Date;
  templateId?: string;
}

/** Hvor mye som ble ryddet da en gjest ble anonymisert. */
export interface AnonymizeCounts {
  bookings: number;
  conversations: number;
  messages: number;
  /** Bare live (databasefunksjonen rydder betalinger selv). */
  payments?: number;
}

export interface Repo {
  mode: DataMode;

  /** Alt for dashboardet (layout). */
  snapshot(): Promise<Snapshot>;

  // Eiendommer
  listProperties(): Promise<Property[]>;
  getProperty(id: string): Promise<Property | null>;
  createProperty(input: PropertyInput): Promise<Property>;
  updateProperty(id: string, patch: Partial<PropertyInput>): Promise<Property>;
  /** Arkiverer eiendommen (skjules overalt, historikk beholdes). Stoppes hvis den har kommende opphold. */
  archiveProperty(id: string): Promise<void>;

  // Kalender og pris
  getCalendar(from: Date, to: Date, propertyId?: string): Promise<CalendarMap>;
  /** Sett pris, minimum netter, stengt eller notat for en eller flere netter. Pusher til kanalene. */
  setCalendar(propertyId: string, dates: string[], patch: CalendarDay | null): Promise<void>;
  /** Masseoppdatering: flere eiendommer og datoer i ett kall (flervalg i kalenderen). patch null nullstiller. */
  setCalendarBulk(changes: CalendarBulkChange[]): Promise<void>;
  /** Pris og tilgjengelighet for et opphold. */
  quote(propertyId: string, checkIn: Date | string, checkOut: Date | string, guests?: number): Promise<Quote>;
  /** Opptatte netter (ISO-dager) i perioden, inkl. stengte dager. */
  busyNights(propertyId: string, from: Date, to: Date): Promise<string[]>;

  // Bookinger
  listBookings(opts?: { from?: Date; to?: Date; propertyId?: string }): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking | null>;
  createBooking(input: CreateBookingInput): Promise<{ id: string; code: string; booking: Booking }>;
  updateBooking(id: string, patch: BookingPatch): Promise<Booking>;
  cancelBooking(id: string, reason?: string): Promise<Booking>;

  // Gjester
  listGuests(): Promise<Guest[]>;
  upsertGuest(input: GuestInput & { id?: string }): Promise<Guest>;
  /**
   * GDPR-sletting: fjerner navn, kontaktinfo, merker, notater og meldingsinnhold. Bookinger og beløp beholdes.
   * Sjekker ikke roller eller kommende opphold: bruk anonymizeGuest i @/lib/gdpr fra UI.
   */
  anonymizeGuest(id: string): Promise<AnonymizeCounts>;

  // Innboks
  listConversations(): Promise<Conversation[]>;
  /** Lagrer en utgående melding. Selve utsendingen til kanal/e-post/SMS gjøres av kanallaget. */
  sendMessage(conversationId: string, body: string, opts?: SendMessageOptions): Promise<Message>;
  /** Lagrer en innkommende melding (brukes av kanallaget). Lager samtale ved behov. */
  receiveMessage(input: { bookingId?: string; guestId?: string; propertyId?: string; channel: ChannelId; body: string; language?: string; externalThreadId?: string; externalMessageId?: string }): Promise<{ conversationId: string; message: Message }>;
  markConversationRead(conversationId: string): Promise<void>;
  setAutopilot(conversationId: string, on: boolean): Promise<void>;

  // Oppgaver
  listTasks(): Promise<Task[]>;
  createTask(input: TaskInput): Promise<Task>;
  updateTask(id: string, patch: Partial<Pick<Task, "status" | "assignee" | "due" | "priority" | "checklist" | "title" | "cost">>): Promise<Task>;

  // Anmeldelser
  listReviews(): Promise<Review[]>;
  respondToReview(id: string, response: string): Promise<Review>;

  // Utgifter (regnskapstråden bygger videre)
  listExpenses(): Promise<Expense[]>;

  // Organisasjon
  updateOrgSettings(patch: Record<string, unknown>): Promise<void>;
  /** Navn, kontaktinfo, land, valuta, språk, tidssone og standard inn-/utsjekk. */
  updateOrg(patch: OrgPatch): Promise<OrgInfo>;
  /** Innlogget brukers egen profil. */
  updateProfile(patch: { name?: string; phone?: string }): Promise<void>;

  // Team
  listTeam(): Promise<TeamMember[]>;
  /** Ventende invitasjoner (ikke godtatt). Krever eier/admin i live-modus. */
  listInvitations(): Promise<Invitation[]>;
  createInvitation(email: string, role: OrgRoleId): Promise<Invitation>;
  /** Forlenger utløpet med 7 dager og returnerer invitasjonen (for ny e-post). */
  renewInvitation(id: string): Promise<Invitation>;
  revokeInvitation(id: string): Promise<void>;
  updateMemberRole(userId: string, role: OrgRoleId): Promise<void>;
  removeMember(userId: string): Promise<void>;
}

/** Offentlig, uinnlogget tilgang for direktebooking og guidebok. Krever orgSlug. */
export interface PublicListing {
  property: Property;
  organizationId: string;
  orgName: string;
}

export interface PublicRepo {
  mode: DataMode;
  getOrg(orgSlug: string): Promise<OrgInfo | null>;
  getPublicListings(orgSlug: string): Promise<PublicListing[]>;
  getPublicListing(orgSlug: string, propertyId: string): Promise<PublicListing | null>;
  busyNights(propertyId: string, from: Date, to: Date): Promise<string[]>;
  getNightlyPrices(propertyId: string, from: Date, to: Date): Promise<{ date: string; price: number; minStay: number; closed: boolean }[]>;
  quote(propertyId: string, checkIn: Date | string, checkOut: Date | string, guests?: number): Promise<Quote>;
  /** Lager booking (source=website, channel=direct). Bruk status "forespørsel" til betaling er bekreftet. */
  createBooking(orgSlug: string, input: CreateBookingInput): Promise<{ id: string; code: string; booking: Booking }>;
  /** Etter betaling: sett status/innbetalt. */
  updateBooking(bookingId: string, patch: BookingPatch): Promise<Booking>;
  cancelBooking(bookingId: string, reason?: string): Promise<Booking>;
  getBookingByCode(code: string): Promise<Booking | null>;
}
