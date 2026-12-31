/**
 * Alt som går inn og ut av API-et. Brukes både til validering og til dokumentasjonen
 * (openapi.ts), så de to alltid stemmer overens.
 */
import { z } from "zod";

// ---------- Byggeklosser ----------
const isRealDate = (v: string) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.").refine(isRealDate, "Not a real date.").describe("YYYY-MM-DD");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM.").describe("HH:MM");
const dateTime = z.iso.datetime({ offset: true }).describe("ISO 8601 with time zone");
const uuid = z.uuid();
const money = z.number().min(0).max(10_000_000);
const text = (max: number) => z.string().trim().max(max);
const externalId = z.string().trim().min(1).max(200).nullable().describe("The ID in your own system. Unique per type.");
const page = {
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(300).optional().describe("next_cursor from the previous page."),
  updated_since: dateTime.optional().describe("Only records changed at or after this time."),
  external_id: z.string().max(200).optional().describe("Find the record with your own ID."),
};

export const PROPERTY_TYPES = ["cabin", "apartment", "house", "room", "villa", "studio", "other"] as const;
export const BOOKING_STATUSES = ["inquiry", "pending", "confirmed", "checked_in", "checked_out", "cancelled", "no_show"] as const;
export const CHANNELS = ["airbnb", "booking", "vrbo", "expedia", "google", "direct", "other"] as const;
export const TASK_TYPES = ["cleaning", "maintenance", "inspection", "check_in", "check_out", "laundry", "restock", "other"] as const;
export const TASK_STATUSES = ["todo", "in_progress", "done", "cancelled"] as const;
export const TASK_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export const EVENT_TYPES = [
  "booking.created", "booking.updated", "booking.cancelled", "booking.deleted",
  "property.created", "property.updated", "property.deleted",
  "calendar.updated",
  "guest.created", "guest.updated", "guest.deleted",
  "task.created", "task.updated", "task.completed", "task.deleted",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

// ---------- Eiendommer ----------
const addressIn = z.strictObject({
  line1: text(160).nullable().optional(),
  postal_code: text(12).nullable().optional(),
  city: text(80).nullable().optional(),
  region: text(80).nullable().optional(),
  country: z.enum(["NO", "SE", "DK", "FI"]).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  municipality_code: z.string().regex(/^\d{4}$/).nullable().optional(),
});
const propertyFields = {
  external_id: externalId.optional(),
  name: text(120).min(2),
  internal_name: text(60).nullable().optional(),
  type: z.enum(PROPERTY_TYPES).optional(),
  status: z.enum(["draft", "active", "inactive"]).optional(),
  description: text(6000).nullable().optional(),
  address: addressIn.optional(),
  max_guests: z.number().int().min(1).max(100).optional(),
  bedrooms: z.number().int().min(0).max(50).optional(),
  beds: z.number().int().min(0).max(100).optional(),
  bathrooms: z.number().min(0).max(50).multipleOf(0.5).optional(),
  check_in_time: time.optional(),
  check_out_time: time.optional(),
  min_nights: z.number().int().min(1).max(365).optional(),
  base_price: money.positive().optional().describe("Standard price per night."),
  weekend_price: money.nullable().optional().describe("Price for Friday and Saturday nights."),
  cleaning_fee: money.optional(),
  extra_guest_fee: money.optional(),
  amenities: z.array(text(60).min(1)).max(80).optional(),
  images: z.array(z.url({ protocol: /^https$/ })).max(40).optional().describe("The first image is the cover."),
};
export const PropertyCreate = z.strictObject(propertyFields);
export const PropertyUpdate = z.strictObject({ ...propertyFields, name: propertyFields.name.optional() });
export const PropertyList = z.strictObject({ ...page, status: z.enum(["draft", "active", "inactive", "archived"]).optional() });
export const PropertyOut = z.strictObject({
  id: uuid,
  external_id: z.string().nullable(),
  name: z.string(),
  internal_name: z.string().nullable(),
  type: z.enum(PROPERTY_TYPES),
  status: z.enum(["draft", "active", "inactive", "archived"]),
  description: z.string().nullable(),
  address: z.strictObject({
    line1: z.string().nullable(), postal_code: z.string().nullable(), city: z.string().nullable(), region: z.string().nullable(),
    country: z.string(), latitude: z.number().nullable(), longitude: z.number().nullable(), municipality_code: z.string().nullable(),
  }),
  max_guests: z.number(), bedrooms: z.number(), beds: z.number(), bathrooms: z.number(),
  check_in_time: z.string(), check_out_time: z.string(), min_nights: z.number(),
  currency: z.string(), base_price: z.number().nullable(), weekend_price: z.number().nullable(), cleaning_fee: z.number(), extra_guest_fee: z.number(),
  amenities: z.array(z.string()), images: z.array(z.string()),
  created_at: z.string(), updated_at: z.string(),
});

// ---------- Kalender og pris ----------
export const CalendarQuery = z.strictObject({ from: date.describe("First night."), to: date.describe("Last night, included. At most 370 nights.") });
export const CalendarUpdate = z.strictObject({
  changes: z.array(
    z.strictObject({
      from: date.describe("First night."),
      to: date.describe("Last night, included."),
      price: money.nullable().optional().describe("null goes back to the standard price."),
      min_stay: z.number().int().min(1).max(365).nullable().optional().describe("null goes back to the property's minimum."),
      closed: z.boolean().optional(),
    }).refine((c) => c.to >= c.from, "to must be the same as or after from.")
      .refine((c) => c.price !== undefined || c.min_stay !== undefined || c.closed !== undefined, "Set at least one of price, min_stay or closed."),
  ).min(1).max(100),
});
export const CalendarOut = z.strictObject({
  property_id: uuid,
  currency: z.string(),
  days: z.array(z.strictObject({
    date: z.string(), price: z.number(), min_stay: z.number(),
    available: z.boolean().describe("Not booked and not closed."), closed: z.boolean(),
    booking_id: uuid.nullable(),
  })),
});
export const QuoteQuery = z.strictObject({ check_in: date, check_out: date, guests: z.coerce.number().int().min(1).max(100).default(1) });
export const QuoteOut = z.strictObject({
  property_id: uuid, check_in: z.string(), check_out: z.string(), nights: z.number(), available: z.boolean(),
  unavailable_reason: z.enum(["invalid_dates", "dates_unavailable", "too_many_guests", "min_stay"]).nullable(),
  min_stay: z.number(), currency: z.string(), accommodation_amount: z.number(), cleaning_fee: z.number(), extra_fees: z.number(), total_amount: z.number(),
  nightly: z.array(z.strictObject({ date: z.string(), price: z.number() })),
});

// ---------- Gjester ----------
const guestFields = {
  external_id: externalId.optional(),
  first_name: text(80).nullable().optional(),
  last_name: text(80).nullable().optional(),
  email: z.email().max(254).nullable().optional(),
  phone: text(30).nullable().optional(),
  country: z.string().regex(/^[A-Z]{2}$/, "Use a two-letter country code.").nullable().optional(),
  language: z.string().regex(/^[a-z]{2}$/, "Use a two-letter language code.").nullable().optional(),
};
const guestName = "Give first_name, last_name or email.";
export const GuestCreate = z.strictObject(guestFields).refine((g) => g.first_name || g.last_name || g.email, guestName);
export const GuestUpdate = z.strictObject(guestFields);
export const GuestList = z.strictObject({ ...page, email: z.email().optional() });
export const GuestOut = z.strictObject({
  id: uuid, external_id: z.string().nullable(), first_name: z.string().nullable(), last_name: z.string().nullable(),
  email: z.string().nullable(), phone: z.string().nullable(), country: z.string().nullable(), language: z.string().nullable(),
  anonymized: z.boolean().describe("true when the guest's personal data has been erased. Erase it on your side too."),
  created_at: z.string(), updated_at: z.string(),
});

// ---------- Bookinger ----------
export const BookingCreate = z.strictObject({
  external_id: externalId.optional(),
  property_id: uuid,
  kind: z.enum(["reservation", "block", "owner_stay"]).default("reservation").describe("block closes the dates without a guest."),
  status: z.enum(["confirmed", "pending"]).default("confirmed").describe("Both hold the dates."),
  channel: z.enum(CHANNELS).exclude(["other"]).default("direct").describe("Where the booking came from."),
  check_in: date,
  check_out: date,
  adults: z.number().int().min(1).max(100).default(1),
  children: z.number().int().min(0).max(100).default(0),
  guest_id: uuid.optional().describe("An existing guest. Use either guest_id or guest."),
  guest: z.strictObject({
    first_name: text(80).min(1), last_name: text(80).optional(), email: z.email().max(254).optional(), phone: text(30).optional(),
    country: z.string().regex(/^[A-Z]{2}$/).optional(), language: z.string().regex(/^[a-z]{2}$/).optional(),
  }).optional().describe("Creates the guest, or updates the guest with the same email."),
  total_amount: money.optional().describe("Leave out to use the price from the calendar."),
  paid_amount: money.optional(),
  internal_note: text(4000).optional(),
  ignore_restrictions: z.boolean().default(false).describe("Skip minimum stay and maximum guests, for example when you import old bookings. Double bookings are always refused."),
}).refine((b) => b.check_out > b.check_in, { message: "check_out must be after check_in.", path: ["check_out"] })
  .refine((b) => !(b.guest && b.guest_id), { message: "Use either guest_id or guest, not both.", path: ["guest_id"] })
  .refine((b) => b.kind !== "reservation" || b.guest || b.guest_id, { message: "A reservation needs guest or guest_id.", path: ["guest"] });
export const BookingUpdate = z.strictObject({
  external_id: externalId.optional(),
  status: z.enum(["confirmed", "checked_in", "checked_out"]).optional().describe("Use the cancel call to cancel."),
  check_in: date.optional(),
  check_out: date.optional(),
  adults: z.number().int().min(1).max(100).optional(),
  children: z.number().int().min(0).max(100).optional(),
  total_amount: money.optional().describe("If you change dates without this, the price is worked out again from the calendar."),
  paid_amount: money.optional(),
  internal_note: text(4000).nullable().optional(),
});
export const BookingCancel = z.strictObject({ reason: text(500).optional() });
export const BookingList = z.strictObject({
  ...page,
  property_id: uuid.optional(),
  status: z.enum(BOOKING_STATUSES).optional(),
  from: date.optional().describe("Stays that end after this date."),
  to: date.optional().describe("Stays that start before this date."),
});
export const BookingOut = z.strictObject({
  id: uuid, external_id: z.string().nullable(), confirmation_code: z.string(),
  property_id: uuid, guest_id: uuid.nullable(),
  guest: GuestOut.nullable().optional().describe("Only with the guests:read permission."),
  kind: z.enum(["reservation", "block", "owner_stay"]), status: z.enum(BOOKING_STATUSES), channel: z.enum(CHANNELS),
  channel_reference: z.string().nullable(),
  editable: z.boolean().describe("false when the booking belongs to a channel such as Airbnb. Dates, guests and price are then changed there."),
  check_in: z.string(), check_out: z.string(), nights: z.number(),
  adults: z.number(), children: z.number(), infants: z.number(), pets: z.number(),
  currency: z.string(), accommodation_amount: z.number(), cleaning_fee: z.number(), extra_fees: z.number(), discount_amount: z.number(),
  tax_amount: z.number(), total_amount: z.number(), paid_amount: z.number(), channel_commission: z.number(),
  guest_note: z.string().nullable().optional(), internal_note: z.string().nullable().optional(),
  booked_at: z.string(), cancelled_at: z.string().nullable(), cancellation_reason: z.string().nullable(),
  created_at: z.string(), updated_at: z.string(),
});

// ---------- Oppgaver ----------
const taskFields = {
  external_id: externalId.optional(),
  title: text(200).min(1),
  type: z.enum(TASK_TYPES).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  description: text(4000).nullable().optional(),
  due_at: dateTime.optional(),
  assignee_name: text(120).nullable().optional(),
  checklist: z.array(z.strictObject({ label: text(200).min(1), done: z.boolean().default(false) })).max(100).optional(),
  cost: money.nullable().optional(),
};
export const TaskCreate = z.strictObject({ ...taskFields, property_id: uuid, booking_id: uuid.optional(), due_at: dateTime });
export const TaskUpdate = z.strictObject({ ...taskFields, title: taskFields.title.optional() });
export const TaskList = z.strictObject({ ...page, property_id: uuid.optional(), booking_id: uuid.optional(), status: z.enum(TASK_STATUSES).optional(), type: z.enum(TASK_TYPES).optional() });
export const TaskOut = z.strictObject({
  id: uuid, external_id: z.string().nullable(), property_id: uuid.nullable(), booking_id: uuid.nullable(),
  type: z.enum(TASK_TYPES), title: z.string(), description: z.string().nullable(), status: z.enum(TASK_STATUSES), priority: z.enum(TASK_PRIORITIES),
  due_at: z.string().nullable(), assignee_name: z.string().nullable(),
  checklist: z.array(z.strictObject({ label: z.string(), done: z.boolean() })),
  cost: z.number().nullable(), currency: z.string(), completed_at: z.string().nullable(), created_at: z.string(), updated_at: z.string(),
});

// ---------- Hendelser og konto ----------
export const EventList = z.strictObject({
  after: z.string().regex(/^\d{1,18}$/).optional().describe("next_after from the previous call."),
  limit: page.limit,
  type: z.enum(EVENT_TYPES).optional(),
});
export const EventOut = z.strictObject({
  id: uuid, type: z.enum(EVENT_TYPES), created_at: z.string(),
  entity: z.strictObject({ type: z.enum(["booking", "property", "guest", "task", "calendar"]), id: uuid }).describe("For calendar, id is the property."),
  data: z.record(z.string(), z.unknown()).describe("For calendar.updated: from and to, the first and last night that changed."),
});
export const MeOut = z.strictObject({
  organization: z.strictObject({ id: uuid, name: z.string(), currency: z.string(), timezone: z.string(), country: z.string() }),
  key: z.strictObject({ name: z.string(), permissions: z.array(z.string()), requests_per_minute: z.number() }),
});
