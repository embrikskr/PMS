/** Selve kallene i API-et. Hver handler får en ferdig sjekket nøkkel og ferdig validert innhold. */
import "server-only";

import type { z } from "zod";
import { getServiceRepo, type CalendarBulkChange, type CreateBookingInput, type Quote, type Repo } from "@/lib/data";
import { eachNight, iso, toDay } from "@/lib/data/dates";
import { busyNightsFrom, NOT_AVAILABLE, priceFor } from "@/lib/data/pricing";
import { reportError } from "@/lib/observability";
import { addDays, differenceInCalendarDays } from "date-fns";
import { assertExternalIdFree, check, findRow, insertRow, listRows, updateRow, type LooseDb } from "./db";
import { ApiError, conflict, invalid, notFound } from "./errors";
import { hasScope, type Resource } from "./keys";
import type * as S from "./schemas";
import { BOOKING_COLUMNS, GUEST_COLUMNS, isEditable, PROPERTY_COLUMNS, propertyImages, TASK_COLUMNS, toBooking, toGuest, toProperty, toTask, type Row } from "./serialize";

export interface Ctx {
  db: LooseDb;
  org: string;
  scopes: readonly string[];
  key: { id: string; name: string; limit: number };
}
const repoFor = (ctx: Ctx): Repo => getServiceRepo(ctx.org);
type Out<T extends z.ZodType> = z.output<T>;

/** Setter bare feltene som faktisk ble sendt inn. */
function pick(input: Row, map: Record<string, string>): Row {
  const row: Row = {};
  for (const [from, to] of Object.entries(map)) if (input[from] !== undefined) row[to] = input[from];
  return row;
}

// ---------- Konto ----------
export async function me(ctx: Ctx) {
  const { data, error } = await ctx.db.from("organizations").select("id, name, currency, timezone, country").eq("id", ctx.org).single();
  check(error, "organizations");
  return { organization: data as Row, key: { name: ctx.key.name, permissions: [...ctx.scopes], requests_per_minute: ctx.key.limit } };
}

// ---------- Eiendommer ----------
export async function listProperties(ctx: Ctx, q: Out<typeof S.PropertyList>) {
  const { rows, next_cursor } = await listRows(ctx.db, ctx.org, "properties", PROPERTY_COLUMNS, q, { status: q.status });
  return { data: rows.map(toProperty), next_cursor };
}
export const getProperty = async (ctx: Ctx, id: string) => toProperty(await findRow(ctx.db, ctx.org, "properties", id, PROPERTY_COLUMNS));

function propertyRow(b: Out<typeof S.PropertyUpdate>): Row {
  return {
    ...pick(b, {
      external_id: "external_id", name: "name", internal_name: "internal_name", type: "type", status: "status", description: "description",
      max_guests: "max_guests", bedrooms: "bedrooms", beds: "beds", bathrooms: "bathrooms", check_in_time: "check_in_time", check_out_time: "check_out_time",
      min_nights: "min_nights", base_price: "base_price", weekend_price: "weekend_price", cleaning_fee: "cleaning_fee", extra_guest_fee: "extra_guest_fee", amenities: "amenities",
    }),
    ...pick(b.address ?? {}, {
      line1: "address_line1", postal_code: "postal_code", city: "city", region: "region", country: "country",
      latitude: "latitude", longitude: "longitude", municipality_code: "municipality_code",
    }),
  };
}

/** Første bilde er forsidebilde, resten ligger i guidebook.images (samme som i dashbordet). */
const imagesRow = (images: string[], guidebook: unknown): Row => ({
  cover_image_url: images[0] ?? null,
  guidebook: { ...(guidebook && typeof guidebook === "object" && !Array.isArray(guidebook) ? guidebook : {}), images: images.slice(1) },
});

export async function createProperty(ctx: Ctx, b: Out<typeof S.PropertyCreate>) {
  await assertExternalIdFree(ctx.db, ctx.org, "properties", b.external_id);
  const { data: org, error } = await ctx.db.from("organizations").select("currency, country").eq("id", ctx.org).single();
  check(error, "organizations");
  const row = { status: "draft", currency: org!.currency, country: org!.country, ...propertyRow(b), ...(b.images ? imagesRow(b.images, null) : {}) };
  return toProperty(await insertRow(ctx.db, ctx.org, "properties", row, PROPERTY_COLUMNS));
}

export async function updateProperty(ctx: Ctx, id: string, b: Out<typeof S.PropertyUpdate>) {
  const current = await findRow(ctx.db, ctx.org, "properties", id, PROPERTY_COLUMNS);
  if (current.status === "archived") throw conflict("property_archived", "The property is archived and cannot be changed.");
  await assertExternalIdFree(ctx.db, ctx.org, "properties", b.external_id, id);
  const row = { ...propertyRow(b), ...(b.images && JSON.stringify(b.images) !== JSON.stringify(propertyImages(current)) ? imagesRow(b.images, current.guidebook) : {}) };
  const saved = await updateRow(ctx.db, ctx.org, "properties", id, row, PROPERTY_COLUMNS);
  if (b.base_price !== undefined || b.weekend_price !== undefined || b.min_nights !== undefined) await pushToChannels(ctx, id);
  return toProperty(saved);
}

/** Sender ny pris til kanalene. Feiler det, er endringen likevel lagret, og kanalsynken tar den igjen. */
async function pushToChannels(ctx: Ctx, propertyId: string) {
  try {
    const { data } = await ctx.db.from("units").select("id").eq("organization_id", ctx.org).eq("property_id", propertyId);
    const { createChannelService, pushAvailabilityForUnit } = await import("@/lib/channels/service");
    for (const u of data ?? []) await pushAvailabilityForUnit(createChannelService(), u.id);
  } catch (err) {
    await reportError(err, { area: "channels", step: "api-push" });
  }
}

// ---------- Kalender og pris ----------
const MAX_NIGHTS = 370;

/** Arkiverte eiendommer og andre kunders eiendommer finnes ikke. */
async function propertyOr404(repo: Repo, id: string) {
  const p = await repo.getProperty(id);
  if (!p) throw notFound("Property");
  return p;
}

export async function getCalendar(ctx: Ctx, id: string, q: Out<typeof S.CalendarQuery>) {
  const from = toDay(q.from);
  const end = addDays(toDay(q.to), 1);
  const nights = differenceInCalendarDays(end, from);
  if (nights < 1) throw invalid("to must be the same as or after from.");
  if (nights > MAX_NIGHTS) throw invalid(`Ask for at most ${MAX_NIGHTS} nights at a time.`);
  const repo = repoFor(ctx);
  const [property, bookings, calendar] = await Promise.all([propertyOr404(repo, id), repo.listBookings({ propertyId: id, from, to: end }), repo.getCalendar(from, end, id)]);
  const busy = new Set(busyNightsFrom(property, bookings, calendar, from, end));
  const bookingOn = new Map<string, string>();
  for (const b of bookings) {
    if (!busyNightsFrom(property, [b], {}, from, end).length) continue; // avbestilt e.l. holder ikke plass
    for (const night of eachNight(b.checkIn, b.checkOut)) if (!bookingOn.has(iso(night))) bookingOn.set(iso(night), b.id);
  }
  return {
    property_id: id,
    currency: property.currency ?? "NOK",
    days: eachNight(from, end).map((night) => {
      const day = iso(night);
      const o = calendar[id]?.[day];
      return {
        date: day, price: priceFor(property, night, calendar), min_stay: o?.minStay ?? property.minNights ?? 1,
        available: !busy.has(day), closed: !!o?.closed, booking_id: bookingOn.get(day) ?? null,
      };
    }),
  };
}

export async function updateCalendar(ctx: Ctx, id: string, b: Out<typeof S.CalendarUpdate>) {
  const repo = repoFor(ctx);
  await propertyOr404(repo, id);
  let total = 0;
  const changes = b.changes.map((c): CalendarBulkChange => {
    const from = toDay(c.from);
    const to = addDays(toDay(c.to), 1);
    total += differenceInCalendarDays(to, from);
    if (total > MAX_NIGHTS) throw invalid(`Change at most ${MAX_NIGHTS} nights at a time.`);
    // null betyr «tilbake til standard». Datalaget lagrer null når feltet er med.
    const patch = { ...(c.price !== undefined && { price: c.price }), ...(c.min_stay !== undefined && { minStay: c.min_stay }), ...(c.closed !== undefined && { closed: c.closed }) };
    return { propertyId: id, dates: eachNight(from, to).map(iso), patch: patch as CalendarBulkChange["patch"] };
  });
  await repo.setCalendarBulk(changes);
  return { property_id: id, nights_updated: new Set(changes.flatMap((c) => c.dates)).size };
}

/** quote() gir årsaken som norsk tekst til verten. Her blir den en fast kode. */
function quoteReason(q: Quote): "invalid_dates" | "dates_unavailable" | "too_many_guests" | "min_stay" | null {
  if (q.available) return null;
  if (q.nights <= 0) return "invalid_dates";
  if (q.reason === NOT_AVAILABLE) return "dates_unavailable";
  return q.nights < q.minStay && q.reason?.startsWith("Minimum") ? "min_stay" : "too_many_guests";
}

export async function getQuote(ctx: Ctx, id: string, q: Out<typeof S.QuoteQuery>) {
  if (q.check_out <= q.check_in) throw invalid("check_out must be after check_in.");
  if (differenceInCalendarDays(toDay(q.check_out), toDay(q.check_in)) > MAX_NIGHTS) throw invalid(`Ask for at most ${MAX_NIGHTS} nights at a time.`);
  const repo = repoFor(ctx);
  await propertyOr404(repo, id);
  const r = await repo.quote(id, q.check_in, q.check_out, q.guests);
  return {
    property_id: id, check_in: q.check_in, check_out: q.check_out, nights: r.nights, available: r.available, unavailable_reason: quoteReason(r),
    min_stay: r.minStay, currency: r.currency, accommodation_amount: r.accommodation, cleaning_fee: r.cleaningFee, extra_fees: r.extraGuestFee, total_amount: r.total, nightly: r.nightly,
  };
}

// ---------- Gjester ----------
const GUEST_MAP = { external_id: "external_id", first_name: "first_name", last_name: "last_name", email: "email", phone: "phone", country: "country", language: "language" };

export async function listGuests(ctx: Ctx, q: Out<typeof S.GuestList>) {
  const { rows, next_cursor } = await listRows(ctx.db, ctx.org, "guests", GUEST_COLUMNS, q, { email: q.email });
  return { data: rows.map(toGuest), next_cursor };
}
export const getGuest = async (ctx: Ctx, id: string) => toGuest(await findRow(ctx.db, ctx.org, "guests", id, GUEST_COLUMNS));
export async function createGuest(ctx: Ctx, b: Out<typeof S.GuestCreate>) {
  await assertExternalIdFree(ctx.db, ctx.org, "guests", b.external_id);
  return toGuest(await insertRow(ctx.db, ctx.org, "guests", pick(b, GUEST_MAP), GUEST_COLUMNS));
}
export async function updateGuest(ctx: Ctx, id: string, b: Out<typeof S.GuestUpdate>) {
  const current = await findRow(ctx.db, ctx.org, "guests", id, GUEST_COLUMNS);
  if (current.anonymized_at) throw conflict("guest_anonymized", "This guest's personal data has been erased and cannot be added again.");
  await assertExternalIdFree(ctx.db, ctx.org, "guests", b.external_id, id);
  return toGuest(await updateRow(ctx.db, ctx.org, "guests", id, pick(b, GUEST_MAP), GUEST_COLUMNS));
}

// ---------- Bookinger ----------
const seesGuests = (ctx: Ctx) => hasScope(ctx.scopes, "guests:read");
const bookingColumns = (ctx: Ctx) => (seesGuests(ctx) ? `${BOOKING_COLUMNS}, guest:guests(${GUEST_COLUMNS})` : BOOKING_COLUMNS);
const bookingOut = (ctx: Ctx, r: Row) => toBooking(r, { guest: seesGuests(ctx) });

export async function listBookings(ctx: Ctx, q: Out<typeof S.BookingList>) {
  const { rows, next_cursor } = await listRows(ctx.db, ctx.org, "bookings", bookingColumns(ctx), q, { property_id: q.property_id, status: q.status }, (x) => {
    if (q.from) x = x.gt("check_out", q.from);
    if (q.to) x = x.lt("check_in", q.to);
    return x;
  });
  return { data: rows.map((r) => bookingOut(ctx, r)), next_cursor };
}
export const getBooking = async (ctx: Ctx, id: string) => bookingOut(ctx, await findRow(ctx.db, ctx.org, "bookings", id, bookingColumns(ctx)));

/** Feil fra datalaget når datoene ble tatt i mellomtiden. */
function rethrowBooking(err: unknown): never {
  const m = err instanceof Error ? err.message : "";
  if (m === NOT_AVAILABLE || m.includes("overlap")) throw conflict("dates_unavailable", "The dates are not available.");
  if (m.includes("external_id")) throw conflict("external_id_taken", "Another record already uses this external_id.");
  throw err;
}

/** Samme e-post = samme gjest, som ellers i Northguest. */
async function guestForBooking(ctx: Ctx, g: NonNullable<Out<typeof S.BookingCreate>["guest"]>): Promise<string> {
  const row = pick(g, GUEST_MAP);
  if (g.email) {
    const { data, error } = await ctx.db.from("guests").select("id").eq("organization_id", ctx.org).eq("email", g.email).order("created_at").limit(1);
    check(error, "guests");
    if (data?.length) return (await updateRow(ctx.db, ctx.org, "guests", data[0].id, row, "id")).id;
  }
  return (await insertRow(ctx.db, ctx.org, "guests", row, "id")).id;
}

export async function createBooking(ctx: Ctx, b: Out<typeof S.BookingCreate>) {
  if (differenceInCalendarDays(toDay(b.check_out), toDay(b.check_in)) > MAX_NIGHTS) throw invalid(`A booking can be at most ${MAX_NIGHTS} nights.`);
  // Å legge inn eller endre en gjest er skriving av persondata, også når det skjer via en booking.
  if (b.guest && !hasScope(ctx.scopes, "guests:write")) throw new ApiError(403, "missing_permission", "This key needs the guests:write permission to send guest. Use guest_id instead, or change the key.");
  const repo = repoFor(ctx);
  await propertyOr404(repo, b.property_id);
  await assertExternalIdFree(ctx.db, ctx.org, "bookings", b.external_id);
  if (b.guest_id) await findRow(ctx.db, ctx.org, "guests", b.guest_id, "id");

  const q = await repo.quote(b.property_id, b.check_in, b.check_out, b.adults + b.children);
  const reason = quoteReason(q);
  if (reason === "dates_unavailable") throw conflict(reason, "The dates are not available.");
  if (reason && b.kind === "reservation" && !b.ignore_restrictions) {
    throw new ApiError(422, reason, reason === "min_stay" ? `Minimum stay is ${q.minStay} nights for these dates.` : "Too many guests for this property.");
  }

  const guestId = b.guest_id ?? (b.guest ? await guestForBooking(ctx, b.guest) : undefined);
  const input: CreateBookingInput = {
    propertyId: b.property_id, checkIn: b.check_in, checkOut: b.check_out, guest: { id: guestId, name: "" }, adults: b.adults, children: b.children,
    channel: b.channel, source: "api", status: b.status === "pending" ? "forespørsel" : "bekreftet", kind: b.kind, notes: b.internal_note,
    externalId: b.external_id ?? undefined, ignoreRestrictions: b.ignore_restrictions,
    amounts: {
      paid: b.paid_amount,
      // Egen totalpris: resten etter vask og tillegg er selve overnattingen, så delene alltid summerer til totalen.
      ...(b.total_amount !== undefined && splitTotal(b.total_amount, b.kind === "reservation" ? q.cleaningFee : 0, b.kind === "reservation" ? q.extraGuestFee : 0)),
    },
  };
  const created = await repo.createBooking(input).catch(rethrowBooking);
  // Blokkeringer lagres uten gjest i datalaget når navnet er tomt: koble på gjesten hvis kunden sendte en.
  if (guestId && b.kind !== "reservation") await updateRow(ctx.db, ctx.org, "bookings", created.id, { guest_id: guestId }, "id");
  return getBooking(ctx, created.id);
}

function splitTotal(total: number, cleaning: number, extra: number) {
  const cleaningFee = Math.min(cleaning, Math.max(0, total - extra));
  return { total, cleaningFee, accommodation: Math.max(0, Math.round((total - cleaningFee - extra) * 100) / 100) };
}

const NEXT_STATUS: Record<string, string[]> = { pending: ["confirmed"], confirmed: ["checked_in", "checked_out"], checked_in: ["checked_out"] };
const STATUS_NB = { confirmed: "bekreftet", checked_in: "innsjekket", checked_out: "fullført" } as const;

export async function updateBooking(ctx: Ctx, id: string, b: Out<typeof S.BookingUpdate>) {
  const current = await findRow(ctx.db, ctx.org, "bookings", id, BOOKING_COLUMNS);
  const changes = (k: keyof typeof b, column: string = k) => b[k] !== undefined && b[k] !== current[column];
  const newDates = changes("check_in") || changes("check_out");
  const newContent = newDates || changes("adults") || changes("children") || (b.total_amount !== undefined && b.total_amount !== Number(current.total_amount)) || (b.paid_amount !== undefined && b.paid_amount !== Number(current.paid_amount));
  const newStatus = b.status !== undefined && b.status !== current.status ? b.status : undefined;

  if (newContent || newStatus) {
    if (["cancelled", "no_show"].includes(current.status)) throw conflict("booking_cancelled", "The booking is cancelled and cannot be changed.");
    if (newContent && !isEditable(current)) throw conflict("managed_by_channel", `This booking belongs to ${current.channel}. Change it there, and the change comes here by itself.`);
  }
  const today = iso(new Date());
  if (newDates) {
    if (current.status === "checked_out" || current.check_out < today) throw conflict("stay_finished", "The stay is over, so the dates cannot be changed.");
    const checkIn = b.check_in ?? current.check_in;
    const checkOut = b.check_out ?? current.check_out;
    if (checkOut <= checkIn) throw invalid("check_out must be after check_in.");
    if (differenceInCalendarDays(toDay(checkOut), toDay(checkIn)) > MAX_NIGHTS) throw invalid(`A booking can be at most ${MAX_NIGHTS} nights.`);
  }
  if (newStatus) {
    if (!NEXT_STATUS[current.status]?.includes(newStatus)) throw conflict("invalid_status", `A booking cannot go from ${current.status} to ${newStatus}.`);
    if (current.status === "pending" && current.source === "website") throw conflict("awaiting_payment", "The guest is paying for this booking. It is confirmed by itself when the payment is done.");
  }
  await assertExternalIdFree(ctx.db, ctx.org, "bookings", b.external_id, id);

  if (newContent || newStatus) {
    const repo = repoFor(ctx);
    await repo.updateBooking(id, {
      ...(newDates && { checkIn: b.check_in ?? current.check_in, checkOut: b.check_out ?? current.check_out }),
      adults: b.adults, children: b.children, total: b.total_amount, paid: b.paid_amount,
      ...(newStatus && { status: STATUS_NB[newStatus] }),
    }).catch(rethrowBooking);
  }
  await updateRow(ctx.db, ctx.org, "bookings", id, pick(b, { external_id: "external_id", internal_note: "internal_note" }), "id");
  return getBooking(ctx, id);
}

export async function cancelBooking(ctx: Ctx, id: string, b: Out<typeof S.BookingCancel>) {
  const current = await findRow(ctx.db, ctx.org, "bookings", id, BOOKING_COLUMNS);
  if (current.status === "cancelled") return getBooking(ctx, id); // trygt å kalle to ganger
  if (!isEditable(current)) throw conflict("managed_by_channel", `This booking belongs to ${current.channel}. Cancel it there, and the change comes here by itself.`);
  if (["checked_out", "no_show"].includes(current.status) || current.check_out < iso(new Date())) throw conflict("stay_finished", "The stay is over, so the booking cannot be cancelled.");
  await repoFor(ctx).cancelBooking(id, b.reason).catch(rethrowBooking);
  return getBooking(ctx, id);
}

// ---------- Oppgaver ----------
const TASK_MAP = {
  external_id: "external_id", title: "title", type: "type", status: "status", priority: "priority", description: "description", due_at: "due_at",
  assignee_name: "assignee_name", checklist: "checklist", cost: "cost", property_id: "property_id", booking_id: "booking_id",
};

export async function listTasks(ctx: Ctx, q: Out<typeof S.TaskList>) {
  const { rows, next_cursor } = await listRows(ctx.db, ctx.org, "tasks", TASK_COLUMNS, q, { property_id: q.property_id, booking_id: q.booking_id, status: q.status, type: q.type });
  return { data: rows.map(toTask), next_cursor };
}
export const getTask = async (ctx: Ctx, id: string) => toTask(await findRow(ctx.db, ctx.org, "tasks", id, TASK_COLUMNS));

export async function createTask(ctx: Ctx, b: Out<typeof S.TaskCreate>) {
  // Begge må tilhøre kunden selv: databasen sjekker ikke dette for oppgaver.
  const property = await findRow(ctx.db, ctx.org, "properties", b.property_id, "id, currency");
  if (b.booking_id) {
    const booking = await findRow(ctx.db, ctx.org, "bookings", b.booking_id, "id, property_id");
    if (booking.property_id !== property.id) throw invalid("The booking belongs to another property.");
  }
  await assertExternalIdFree(ctx.db, ctx.org, "tasks", b.external_id);
  return toTask(await insertRow(ctx.db, ctx.org, "tasks", { type: "other", currency: property.currency, ...pick(b, TASK_MAP) }, TASK_COLUMNS));
}
export async function updateTask(ctx: Ctx, id: string, b: Out<typeof S.TaskUpdate>) {
  await assertExternalIdFree(ctx.db, ctx.org, "tasks", b.external_id, id);
  return toTask(await updateRow(ctx.db, ctx.org, "tasks", id, pick(b, TASK_MAP), TASK_COLUMNS));
}

// ---------- Hendelser ----------
const ENTITY_RESOURCE: Record<string, Resource> = { booking: "bookings", property: "properties", guest: "guests", task: "tasks", calendar: "calendar" };

export async function listEvents(ctx: Ctx, q: Out<typeof S.EventList>) {
  const allowed = Object.entries(ENTITY_RESOURCE).filter(([, r]) => hasScope(ctx.scopes, `${r}:read`)).map(([e]) => e);
  // Fem sekunders etterslep: en lagring som startet først kan bli ferdig sist, og skal ikke hoppes over.
  let query = ctx.db.from("api_events").select("id, seq, type, entity_type, entity_id, data, created_at").eq("organization_id", ctx.org)
    .in("entity_type", allowed).lt("created_at", new Date(Date.now() - 5000).toISOString());
  if (q.after) query = query.gt("seq", q.after);
  if (q.type) query = query.eq("type", q.type);
  const { data, error } = await query.order("seq").limit(q.limit);
  check(error, "api_events");
  const rows = (data ?? []) as Row[];
  return {
    data: rows.map((e) => ({ id: e.id, type: e.type, created_at: e.created_at, entity: { type: e.entity_type, id: e.entity_id }, data: e.data ?? {} })),
    next_after: rows.length ? String(rows[rows.length - 1].seq) : (q.after ?? null),
  };
}
