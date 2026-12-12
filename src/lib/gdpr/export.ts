/**
 * Rene funksjoner for innsyn (eksport) og anonymisering av gjestedata. Ingen I/O her:
 * se index.ts for henting, lagring og tilgangskontroll.
 */
import type { Booking, Conversation, Guest, Property, Review } from "@/lib/app/types";
import type { Payment } from "@/lib/payments/types";

export const ANON_NAME = "Anonymisert gjest";
export const ERASED_MESSAGE = "[Slettet]";

export type GdprRequestKind = "guest_export" | "guest_erase" | "org_export";

export interface GdprRequest {
  id: string;
  organizationId: string;
  kind: GdprRequestKind;
  guestId: string | null;
  requestedBy: string | null;
  requestedByEmail: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface GuestExportInput {
  guest: Guest;
  /** Felt fra databasen som ikke er med i Guest (notater, by, samtykke osv.). */
  extra?: Record<string, unknown> | null;
  bookings: Booking[];
  conversations: Conversation[];
  payments: Payment[];
  reviews: Review[];
  properties: Pick<Property, "id" | "name">[];
  organization: { id: string; name: string };
  exportedAt: Date;
}

const iso = (d: Date | string | null | undefined) => (d == null ? null : d instanceof Date ? d.toISOString() : d);
const day = (d: Date | string) => (d instanceof Date ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : d.slice(0, 10));

/** Er gjesten allerede anonymisert? */
export function isAnonymized(guest: Pick<Guest, "name" | "email"> & { anonymizedAt?: Date | string | null }): boolean {
  return Boolean(guest.anonymizedAt) || (guest.name === ANON_NAME && !guest.email);
}

/** Pågående eller kommende opphold som ikke er avbestilt: da kan gjesten ikke anonymiseres ennå. */
export function activeStays(bookings: Booking[], guestId: string, today: Date): Booking[] {
  const t = day(today);
  return bookings.filter((b) => b.guestId === guestId && b.status !== "avbestilt" && day(b.checkOut) >= t);
}

/** Betalinger som hører til gjesten: via booking, ellers via e-post. */
export function paymentsForGuest(payments: Payment[], guest: Pick<Guest, "email">, bookingIds: string[]): Payment[] {
  const ids = new Set(bookingIds);
  const email = guest.email?.trim().toLowerCase();
  return payments.filter((p) => (p.bookingId && ids.has(p.bookingId)) || (!!email && p.guest.email?.trim().toLowerCase() === email));
}

/** Alt vi har lagret om én gjest, i et format som kan gis til gjesten (GDPR art. 15 og 20). */
export function buildGuestExport(input: GuestExportInput) {
  const { guest } = input;
  const propertyName = (id: string | null | undefined) => input.properties.find((p) => p.id === id)?.name ?? null;
  const bookings = input.bookings.filter((b) => b.guestId === guest.id);
  const bookingIds = bookings.map((b) => b.id);
  const conversations = input.conversations.filter((c) => c.guestId === guest.id || (c.bookingId && bookingIds.includes(c.bookingId)));
  const payments = paymentsForGuest(input.payments, guest, bookingIds);
  return {
    format: "gjesteeksport-v1",
    exportedAt: input.exportedAt.toISOString(),
    organization: input.organization,
    guest: {
      id: guest.id,
      name: guest.name,
      email: guest.email || null,
      phone: guest.phone || null,
      country: guest.country || null,
      language: guest.language || null,
      tags: guest.tags,
      hostRating: guest.rating ?? null,
      ...(input.extra ?? {}),
    },
    bookings: bookings.map((b) => ({
      id: b.id,
      code: b.code,
      property: propertyName(b.propertyId),
      channel: b.channel,
      status: b.status,
      checkIn: day(b.checkIn),
      checkOut: day(b.checkOut),
      nights: b.nights,
      adults: b.adults,
      children: b.children,
      currency: b.currency ?? "NOK",
      accommodation: b.accommodation,
      cleaningFee: b.cleaningFee,
      taxes: b.taxes,
      total: b.total,
      paid: b.paid,
      notes: b.notes ?? null,
      createdAt: iso(b.createdAt),
    })),
    conversations: conversations.map((c) => ({
      id: c.id,
      channel: c.channel,
      bookingId: c.bookingId || null,
      topic: c.topic || null,
      messages: c.messages.map((m) => ({ from: m.from, at: iso(m.at), text: m.text, translated: m.translated ?? null, status: m.status ?? null })),
    })),
    payments: payments.map((p) => ({
      id: p.id,
      bookingId: p.bookingId,
      status: p.status,
      provider: p.provider,
      currency: p.currency,
      // Beløp i hele kroner/euro (lagres i øre).
      amount: p.amount / 100,
      captured: p.capturedAmount / 100,
      refunded: p.refundedAmount / 100,
      description: p.description,
      payerName: p.guest.name,
      payerEmail: p.guest.email ?? null,
      payerPhone: p.guest.phone ?? null,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
    reviews: input.reviews
      .filter((r) => r.guestId === guest.id)
      .map((r) => ({ id: r.id, property: propertyName(r.propertyId), channel: r.channel, rating: r.rating, text: r.text, at: iso(r.at), response: r.response ?? null })),
  };
}

export type GuestExport = ReturnType<typeof buildGuestExport>;

/** Filnavn uten persondata. */
export function exportFilename(kind: "gjest" | "organisasjon", id: string, at: Date): string {
  const safe = id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "data";
  return `${kind}-${safe}-${day(at)}.json`;
}
