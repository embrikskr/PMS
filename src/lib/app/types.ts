export type ChannelId = "airbnb" | "booking" | "vrbo" | "expedia" | "google" | "direct";

export type PropertyType = "Hytte" | "Leilighet" | "Rorbu" | "Lodge" | "Hus";

export interface Property {
  id: string;
  name: string;
  nickname: string;
  type: PropertyType;
  city: string;
  region: string;
  country: "Norge" | "Sverige" | "Danmark" | "Finland";
  bedrooms: number;
  beds: number;
  bathrooms: number;
  maxGuests: number;
  baseRate: number;
  minRate: number;
  cleaningFee: number;
  images: string[];
  channels: ChannelId[];
  rating: number;
  reviewCount: number;
  status: "aktiv" | "pause" | "utkast";
  owner: string;
  cleaner: string;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  /** Type lås slik verten har oppgitt den. Tom = ukjent (skjules i UI). */
  lockType: string;
  description: string;
  /** Standardenhet (units.id) i databasen. Demo: samme som id. */
  unitId?: string;
  ownerId?: string | null;
  weekendRate?: number | null;
  minNights?: number;
  extraGuestFee?: number;
  wifiName?: string | null;
  wifiPassword?: string | null;
  accessInstructions?: string | null;
  houseRules?: string | null;
  currency?: string;
  /** Gateadresse og postnummer. */
  address?: string | null;
  postalCode?: string | null;
  /** Kommunenavn og kommunenummer (4 siffer). Kommunenummeret avgjør besøksbidrag. */
  municipality?: string | null;
  municipalityCode?: string | null;
  /** Registreringsnummer for korttidsutleie der kommunen/landet krever det. */
  registrationNumber?: string | null;
}

export type BookingStatus = "bekreftet" | "forespørsel" | "avbestilt" | "innsjekket" | "fullført";

export interface Booking {
  id: string;
  code: string;
  propertyId: string;
  guestId: string;
  channel: ChannelId;
  checkIn: Date;
  checkOut: Date;
  nights: number;
  adults: number;
  children: number;
  status: BookingStatus;
  accommodation: number;
  cleaningFee: number;
  channelFee: number;
  taxes: number;
  total: number;
  paid: number;
  createdAt: Date;
  notes?: string;
  unitId?: string;
  kind?: "reservation" | "block" | "owner_stay";
  source?: "manual" | "ical" | "channex" | "api" | "website";
  currency?: string;
  /** Forespørsel som holder datoene (venter på betaling). DB: status pending. */
  hold?: boolean;
  /** Hvorfor bookingen ble avbestilt (bookings.cancellation_reason). */
  cancelReason?: string;
}

export interface Guest {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  flag: string;
  language: "nb" | "en" | "de" | "sv" | "da" | "fr" | "nl";
  avatar: string;
  stays: number;
  totalSpent: number;
  tags: string[];
  rating?: number;
  /** Satt når gjesten er anonymisert (GDPR-sletting). */
  anonymizedAt?: Date | null;
}

export interface Message {
  id: string;
  from: "guest" | "host" | "system" | "ai";
  text: string;
  at: Date;
  translated?: string;
  status?: "draft" | "scheduled" | "queued" | "sent" | "delivered" | "read" | "failed";
  error?: string;
}

export interface Conversation {
  id: string;
  bookingId: string;
  guestId: string;
  channel: ChannelId;
  unread: boolean;
  priority: "høy" | "normal" | "lav";
  topic: string;
  messages: Message[];
  propertyId?: string;
  autopilot?: boolean;
}

export type TaskStatus = "todo" | "doing" | "done";
export type TaskType = "Vask" | "Vedlikehold" | "Inspeksjon" | "Brøyting" | "Påfyll" | "Innsjekk" | "Annet";

/**
 * Ett punkt på sjekklisten. `room` grupperer punktene per rom (fra en sjekklistemal), `photo` betyr at
 * vaskeren må ta bilde av punktet før det kan krysses av, og `photoIds` er bildene som hører til punktet.
 */
export interface ChecklistItem {
  label: string;
  done: boolean;
  room?: string;
  photo?: boolean;
  photoIds?: string[];
}

export interface Task {
  id: string;
  title: string;
  type: TaskType;
  propertyId: string;
  bookingId?: string;
  assignee: string;
  due: Date;
  status: TaskStatus;
  priority: "høy" | "normal" | "lav";
  checklist: ChecklistItem[];
  autoCreated?: boolean;
  cost?: number;
}

export interface Review {
  id: string;
  bookingId: string;
  propertyId: string;
  guestId: string;
  channel: ChannelId;
  rating: number;
  text: string;
  at: Date;
  response?: string;
  categories: { label: string; score: number }[];
}

export type OrgRoleId = "owner" | "admin" | "manager" | "staff" | "cleaner";

export interface TeamMember {
  id: string;
  name: string;
  /** Visningsnavn for rollen. */
  role: string;
  avatar: string;
  phone: string;
  /** Rollen i databasen (org_role). */
  roleId?: OrgRoleId;
  email?: string;
}

/** Ventende invitasjon til teamet. */
export interface Invitation {
  id: string;
  email: string;
  roleId: OrgRoleId;
  token: string;
  createdAt: Date;
  expiresAt: Date;
  expired: boolean;
}

export interface Expense {
  id: string;
  date: Date;
  propertyId: string;
  category: string;
  /** DB-kategori (cleaning, maintenance, …) når dataene kommer fra Supabase. */
  categoryId?: string;
  description: string;
  amount: number;
  vatAmount?: number;
  billableToOwner?: boolean;
  bookingId?: string;
  vendor?: string;
}
