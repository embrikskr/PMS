/** Fra databaserad til API-svar. Bare feltene som er listet her forlater systemet. */
import type { z } from "zod";
import type { BookingOut, GuestOut, PropertyOut, TaskOut } from "./schemas";

// Radene kommer fra select-listene under, ikke fra de genererte typene.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const nn = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const s = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));
const hhmm = (v: unknown) => String(v ?? "").slice(0, 5);

export const PROPERTY_COLUMNS =
  "id, external_id, name, internal_name, type, status, description, address_line1, postal_code, city, region, country, latitude, longitude, municipality_code, max_guests, bedrooms, beds, bathrooms, check_in_time, check_out_time, min_nights, currency, base_price, weekend_price, cleaning_fee, extra_guest_fee, amenities, cover_image_url, guidebook, created_at, updated_at";
export const GUEST_COLUMNS = "id, external_id, first_name, last_name, email, phone, country, language, anonymized_at, created_at, updated_at";
export const BOOKING_COLUMNS =
  "id, external_id, confirmation_code, property_id, unit_id, guest_id, kind, status, channel, source, external_ref, check_in, check_out, nights, adults, children, infants, pets, currency, accommodation_amount, cleaning_fee, extra_fees, discount_amount, tax_amount, total_amount, paid_amount, channel_commission, guest_note, internal_note, booked_at, cancelled_at, cancellation_reason, created_at, updated_at";
export const TASK_COLUMNS =
  "id, external_id, property_id, booking_id, type, title, description, status, priority, due_at, assignee_name, checklist, cost, currency, completed_at, created_at, updated_at";

export function propertyImages(r: Row): string[] {
  const more = r.guidebook && typeof r.guidebook === "object" && Array.isArray(r.guidebook.images) ? r.guidebook.images : [];
  return [r.cover_image_url, ...more].filter((x): x is string => typeof x === "string" && x.startsWith("https://"));
}

export function toProperty(r: Row): z.infer<typeof PropertyOut> {
  return {
    id: r.id, external_id: s(r.external_id), name: r.name, internal_name: s(r.internal_name), type: r.type, status: r.status, description: s(r.description),
    address: {
      line1: s(r.address_line1), postal_code: s(r.postal_code), city: s(r.city), region: s(r.region), country: r.country,
      latitude: nn(r.latitude), longitude: nn(r.longitude), municipality_code: s(r.municipality_code),
    },
    max_guests: r.max_guests, bedrooms: r.bedrooms, beds: r.beds, bathrooms: n(r.bathrooms),
    check_in_time: hhmm(r.check_in_time), check_out_time: hhmm(r.check_out_time), min_nights: r.min_nights,
    currency: r.currency, base_price: nn(r.base_price), weekend_price: nn(r.weekend_price), cleaning_fee: n(r.cleaning_fee), extra_guest_fee: n(r.extra_guest_fee),
    amenities: r.amenities ?? [], images: propertyImages(r), created_at: r.created_at, updated_at: r.updated_at,
  };
}

export function toGuest(r: Row): z.infer<typeof GuestOut> {
  return {
    id: r.id, external_id: s(r.external_id), first_name: s(r.first_name), last_name: s(r.last_name), email: s(r.email), phone: s(r.phone),
    country: s(r.country), language: s(r.language), anonymized: !!r.anonymized_at, created_at: r.created_at, updated_at: r.updated_at,
  };
}

/** Bookinger fra Airbnb, Booking.com osv. eies av kanalen og endres der. Det kunden selv la inn via API-et, kan endres her. */
export const isEditable = (r: Row) => r.source !== "ical" && r.source !== "channex" && (r.channel === "direct" || r.source === "api");

/** `personal: false` brukes i webhooks: da følger verken gjest eller notater med. */
export function toBooking(r: Row, opts: { guest: boolean; personal?: boolean }): z.infer<typeof BookingOut> {
  return {
    id: r.id, external_id: s(r.external_id), confirmation_code: r.confirmation_code, property_id: r.property_id, guest_id: r.guest_id ?? null,
    ...(opts.guest && opts.personal !== false ? { guest: r.guest ? toGuest(r.guest) : null } : {}),
    kind: r.kind, status: r.status, channel: r.channel, channel_reference: s(r.external_ref), editable: isEditable(r),
    check_in: r.check_in, check_out: r.check_out, nights: r.nights, adults: r.adults, children: r.children, infants: r.infants, pets: r.pets,
    currency: r.currency, accommodation_amount: n(r.accommodation_amount), cleaning_fee: n(r.cleaning_fee), extra_fees: n(r.extra_fees),
    discount_amount: n(r.discount_amount), tax_amount: n(r.tax_amount), total_amount: n(r.total_amount), paid_amount: n(r.paid_amount),
    channel_commission: n(r.channel_commission),
    ...(opts.personal === false ? {} : { guest_note: s(r.guest_note), internal_note: s(r.internal_note) }),
    booked_at: r.booked_at, cancelled_at: s(r.cancelled_at), cancellation_reason: opts.personal === false ? null : s(r.cancellation_reason),
    created_at: r.created_at, updated_at: r.updated_at,
  };
}

export function toTask(r: Row): z.infer<typeof TaskOut> {
  const list: Row[] = Array.isArray(r.checklist) ? r.checklist : [];
  return {
    id: r.id, external_id: s(r.external_id), property_id: r.property_id ?? null, booking_id: r.booking_id ?? null, type: r.type, title: r.title,
    description: s(r.description), status: r.status, priority: r.priority, due_at: s(r.due_at), assignee_name: s(r.assignee_name),
    checklist: list.map((c) => ({ label: String(c.label ?? c.text ?? ""), done: !!c.done })),
    cost: nn(r.cost), currency: r.currency, completed_at: s(r.completed_at), created_at: r.created_at, updated_at: r.updated_at,
  };
}
