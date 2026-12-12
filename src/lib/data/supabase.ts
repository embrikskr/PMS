/**
 * Supabase-repo: mapper databaserader til domenetypene dashboardet bruker.
 * Innlogget bruk går via RLS-klienten; offentlige sider bruker admin-klienten
 * og filtrerer alltid eksplisitt på organization_id.
 */
import "server-only";

import { addDays, differenceInCalendarDays } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Enums, Json, Tables } from "@/types/database";
import type {
  Booking,
  BookingPatch,
  BookingStatus,
  CalendarDay,
  CalendarMap,
  ChannelId,
  Conversation,
  CreateBookingInput,
  Expense,
  Guest,
  GuestInput,
  Message,
  OrgInfo,
  Property,
  PropertyInput,
  PublicListing,
  PublicRepo,
  Repo,
  Review,
  SendMessageOptions,
  Snapshot,
  Task,
  TaskInput,
  TaskType,
  TeamMember,
} from "./types";
import { buildQuote, busyNightsFrom, NOT_AVAILABLE, priceFor } from "./pricing";
import { eachNight, iso, toDay } from "./dates";

type DB = SupabaseClient<Database>;
type Row<T extends keyof Database["public"]["Tables"]> = Tables<T>;

// ---------- Mapping ----------

const PROPERTY_TYPE: Record<Enums<"property_type">, Property["type"]> = {
  cabin: "Hytte",
  apartment: "Leilighet",
  house: "Hus",
  villa: "Lodge",
  room: "Leilighet",
  studio: "Leilighet",
  other: "Hus",
};
const PROPERTY_TYPE_DB: Record<Property["type"], Enums<"property_type">> = {
  Hytte: "cabin",
  Leilighet: "apartment",
  Hus: "house",
  Lodge: "villa",
  Rorbu: "cabin",
};
const PROPERTY_STATUS: Record<Enums<"property_status">, Property["status"]> = {
  active: "aktiv",
  inactive: "pause",
  archived: "pause",
  draft: "utkast",
};
const PROPERTY_STATUS_DB: Record<Property["status"], Enums<"property_status">> = {
  aktiv: "active",
  pause: "inactive",
  utkast: "draft",
};
const COUNTRY: Record<string, Property["country"]> = { NO: "Norge", SE: "Sverige", DK: "Danmark" };
const COUNTRY_DB: Record<Property["country"], string> = { Norge: "NO", Sverige: "SE", Danmark: "DK" };

const channelOf = (c: Enums<"channel_id">): ChannelId => (c === "other" ? "direct" : c);

const BOOKING_STATUS_DB: Record<BookingStatus, Enums<"booking_status">> = {
  bekreftet: "confirmed",
  forespørsel: "pending",
  avbestilt: "cancelled",
  innsjekket: "checked_in",
  fullført: "checked_out",
};

function bookingStatus(r: Row<"bookings">, today: Date): BookingStatus {
  switch (r.status) {
    case "inquiry":
    case "pending":
      return "forespørsel";
    case "cancelled":
    case "no_show":
      return "avbestilt";
    case "checked_in":
      return "innsjekket";
    case "checked_out":
      return "fullført";
    default: {
      const ci = toDay(r.check_in);
      const co = toDay(r.check_out);
      if (co <= today) return "fullført";
      if (ci <= today) return "innsjekket";
      return "bekreftet";
    }
  }
}

const TASK_TYPE: Record<Enums<"task_type">, TaskType> = {
  cleaning: "Vask",
  laundry: "Vask",
  maintenance: "Vedlikehold",
  inspection: "Inspeksjon",
  check_in: "Innsjekk",
  check_out: "Innsjekk",
  restock: "Påfyll",
  other: "Annet",
};
const TASK_TYPE_DB: Record<TaskType, Enums<"task_type">> = {
  Vask: "cleaning",
  Vedlikehold: "maintenance",
  Inspeksjon: "inspection",
  Brøyting: "maintenance",
  Påfyll: "restock",
  Innsjekk: "check_in",
  Annet: "other",
};
const TASK_STATUS: Record<Enums<"task_status">, Task["status"]> = { todo: "todo", in_progress: "doing", done: "done", cancelled: "done" };
const TASK_STATUS_DB: Record<Task["status"], Enums<"task_status">> = { todo: "todo", doing: "in_progress", done: "done" };
const PRIORITY: Record<Enums<"task_priority">, Task["priority"]> = { low: "lav", normal: "normal", high: "høy", urgent: "høy" };
const PRIORITY_DB: Record<Task["priority"], Enums<"task_priority">> = { lav: "low", normal: "normal", høy: "high" };

const EXPENSE_CATEGORY: Record<Enums<"expense_category">, string> = {
  cleaning: "Vask",
  maintenance: "Vedlikehold",
  supplies: "Forbruksvarer",
  utilities: "Strøm og nett",
  commission: "Provisjon",
  tax: "Skatt",
  insurance: "Forsikring",
  software: "Programvare",
  other: "Annet",
};

const FLAGS: Record<string, string> = { NO: "🇳🇴", SE: "🇸🇪", DK: "🇩🇰", DE: "🇩🇪", GB: "🇬🇧", US: "🇺🇸", NL: "🇳🇱", FR: "🇫🇷", ES: "🇪🇸", IT: "🇮🇹", PL: "🇵🇱", FI: "🇫🇮" };
const COUNTRY_NAMES: Record<string, string> = { NO: "Norge", SE: "Sverige", DK: "Danmark", DE: "Tyskland", GB: "Storbritannia", US: "USA", NL: "Nederland", FR: "Frankrike", ES: "Spania", IT: "Italia", PL: "Polen", FI: "Finland" };
const LANGS: Guest["language"][] = ["nb", "en", "de", "sv", "da", "fr", "nl"];
const AVATAR_COLORS = ["#3f8f89", "#c58b2b", "#5b6abf", "#b5525c", "#4b8b4f", "#8a5cb8", "#2f6f9f"];
const colorFor = (s: string) => AVATAR_COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

const FALLBACK_IMAGE = "1522708323590-d24dbb6b0267";

function num(v: number | string | null | undefined, d = 0) {
  if (v === null || v === undefined) return d;
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isFinite(n) ? n : d;
}

function mapProperty(
  r: Row<"properties">,
  extra: { unitId?: string; channels?: ChannelId[]; rating?: number; reviewCount?: number; owner?: string; cleaner?: string; minRate?: number },
): Property {
  const base = num(r.base_price, 1500);
  const gb = (r.guidebook && typeof r.guidebook === "object" && !Array.isArray(r.guidebook) ? r.guidebook : {}) as Record<string, Json>;
  const images = Array.isArray(gb.images) ? (gb.images as string[]) : [];
  return {
    id: r.id,
    name: r.name,
    nickname: r.internal_name ?? r.name.split(" ")[0],
    type: PROPERTY_TYPE[r.type],
    city: r.city ?? "",
    region: r.region ?? "",
    country: COUNTRY[r.country] ?? "Norge",
    bedrooms: r.bedrooms,
    beds: r.beds,
    bathrooms: num(r.bathrooms, 1),
    maxGuests: r.max_guests,
    baseRate: base,
    weekendRate: r.weekend_price === null ? null : num(r.weekend_price),
    minRate: extra.minRate ?? Math.round(base * 0.6),
    cleaningFee: num(r.cleaning_fee),
    extraGuestFee: num(r.extra_guest_fee),
    minNights: r.min_nights,
    images: [r.cover_image_url, ...images].filter(Boolean).length ? ([r.cover_image_url, ...images].filter(Boolean) as string[]) : [FALLBACK_IMAGE],
    channels: extra.channels?.length ? extra.channels : ["direct"],
    rating: extra.rating ?? 0,
    reviewCount: extra.reviewCount ?? 0,
    status: PROPERTY_STATUS[r.status],
    owner: extra.owner ?? "Egen",
    ownerId: r.owner_id,
    cleaner: extra.cleaner ?? "",
    amenities: r.amenities ?? [],
    checkInTime: (r.check_in_time ?? "15:00").slice(0, 5),
    checkOutTime: (r.check_out_time ?? "11:00").slice(0, 5),
    lockType: r.access_instructions ? "Kodelås" : "Nøkkelboks",
    description: r.description ?? "",
    unitId: extra.unitId,
    wifiName: r.wifi_name,
    wifiPassword: r.wifi_password,
    accessInstructions: r.access_instructions,
    houseRules: r.house_rules,
    currency: r.currency,
  };
}

function propertyRow(input: Partial<PropertyInput>): Partial<Database["public"]["Tables"]["properties"]["Insert"]> {
  const out: Partial<Database["public"]["Tables"]["properties"]["Insert"]> = {};
  if (input.name !== undefined) out.name = input.name;
  if (input.nickname !== undefined) out.internal_name = input.nickname;
  if (input.type !== undefined) out.type = PROPERTY_TYPE_DB[input.type];
  if (input.city !== undefined) out.city = input.city;
  if (input.region !== undefined) out.region = input.region;
  if (input.country !== undefined) out.country = COUNTRY_DB[input.country];
  if (input.bedrooms !== undefined) out.bedrooms = input.bedrooms;
  if (input.beds !== undefined) out.beds = input.beds;
  if (input.bathrooms !== undefined) out.bathrooms = input.bathrooms;
  if (input.maxGuests !== undefined) out.max_guests = input.maxGuests;
  if (input.baseRate !== undefined) out.base_price = input.baseRate;
  if (input.weekendRate !== undefined) out.weekend_price = input.weekendRate;
  if (input.minNights !== undefined) out.min_nights = input.minNights;
  if (input.cleaningFee !== undefined) out.cleaning_fee = input.cleaningFee;
  if (input.checkInTime !== undefined) out.check_in_time = input.checkInTime;
  if (input.checkOutTime !== undefined) out.check_out_time = input.checkOutTime;
  if (input.description !== undefined) out.description = input.description;
  if (input.amenities !== undefined) out.amenities = input.amenities;
  if (input.images !== undefined) out.cover_image_url = input.images[0] ?? null;
  if (input.status !== undefined) out.status = PROPERTY_STATUS_DB[input.status];
  if (input.wifiName !== undefined) out.wifi_name = input.wifiName;
  if (input.wifiPassword !== undefined) out.wifi_password = input.wifiPassword;
  if (input.accessInstructions !== undefined) out.access_instructions = input.accessInstructions;
  if (input.houseRules !== undefined) out.house_rules = input.houseRules;
  return out;
}

function mapBooking(r: Row<"bookings">, today: Date): Booking {
  return {
    id: r.id,
    code: r.confirmation_code,
    propertyId: r.property_id,
    unitId: r.unit_id,
    guestId: r.guest_id ?? "",
    channel: channelOf(r.channel),
    checkIn: toDay(r.check_in),
    checkOut: toDay(r.check_out),
    nights: r.nights ?? differenceInCalendarDays(toDay(r.check_out), toDay(r.check_in)),
    adults: r.adults,
    children: r.children,
    status: bookingStatus(r, today),
    accommodation: num(r.accommodation_amount),
    cleaningFee: num(r.cleaning_fee),
    channelFee: num(r.channel_commission),
    taxes: num(r.tax_amount),
    total: num(r.total_amount),
    paid: num(r.paid_amount),
    createdAt: new Date(r.booked_at ?? r.created_at),
    notes: r.internal_note ?? r.guest_note ?? undefined,
    kind: r.kind,
    source: r.source,
    currency: r.currency,
    hold: r.status === "pending",
  };
}

function mapGuest(r: Row<"guests">, stats?: { stays: number; spent: number }): Guest {
  const name = r.full_name || [r.first_name, r.last_name].filter(Boolean).join(" ") || r.email || "Gjest";
  const cc = (r.country ?? "").toUpperCase();
  const lang = (r.language ?? "nb").slice(0, 2) as Guest["language"];
  return {
    id: r.id,
    name,
    email: r.email ?? "",
    phone: r.phone ?? "",
    country: COUNTRY_NAMES[cc] ?? (r.country || "Ukjent"),
    flag: FLAGS[cc] ?? "🌍",
    language: LANGS.includes(lang) ? lang : lang === ("no" as string) || lang === ("nn" as string) ? "nb" : "en",
    avatar: colorFor(r.id),
    stays: stats?.stays ?? 0,
    totalSpent: stats?.spent ?? 0,
    tags: r.tags ?? [],
  };
}

function splitName(name: string) {
  const parts = name.trim().split(/\s+/);
  return { first_name: parts.slice(0, -1).join(" ") || parts[0] || null, last_name: parts.length > 1 ? parts[parts.length - 1] : null };
}

function countryCode(country?: string) {
  if (!country) return null;
  if (country.length === 2) return country.toUpperCase();
  return Object.entries(COUNTRY_NAMES).find(([, n]) => n.toLowerCase() === country.toLowerCase())?.[0] ?? null;
}

function mapMessage(r: Row<"messages">): Message {
  const from: Message["from"] = r.sender_type === "user" ? "host" : r.sender_type;
  return {
    id: r.id,
    from,
    text: r.body,
    at: new Date(r.sent_at ?? r.scheduled_for ?? r.created_at),
    translated: r.translated_body ?? undefined,
    status: r.status,
    error: r.error ?? undefined,
  };
}

function mapTask(r: Row<"tasks">): Task {
  const checklist = Array.isArray(r.checklist)
    ? (r.checklist as { label?: string; text?: string; done?: boolean }[]).map((c) => ({ label: c.label ?? c.text ?? "", done: !!c.done }))
    : [];
  return {
    id: r.id,
    title: r.title,
    type: TASK_TYPE[r.type],
    propertyId: r.property_id ?? "",
    bookingId: r.booking_id ?? undefined,
    assignee: r.assignee_name ?? "Ikke tildelt",
    due: toDay(r.due_at ?? r.created_at),
    status: TASK_STATUS[r.status],
    priority: PRIORITY[r.priority],
    checklist,
    autoCreated: r.auto_created,
    cost: r.cost === null ? undefined : num(r.cost),
  };
}

function mapReview(r: Row<"reviews">): Review {
  const scale = r.rating_scale || 5;
  const cats = r.category_ratings && typeof r.category_ratings === "object" && !Array.isArray(r.category_ratings) ? (r.category_ratings as Record<string, number>) : {};
  return {
    id: r.id,
    bookingId: r.booking_id ?? "",
    propertyId: r.property_id ?? "",
    guestId: r.guest_id ?? "",
    channel: channelOf(r.channel),
    rating: Math.round((num(r.rating) * 5 * 10) / scale) / 10,
    text: r.body ?? r.title ?? "",
    at: new Date(r.submitted_at),
    response: r.response ?? undefined,
    categories: Object.entries(cats).map(([label, score]) => ({ label, score: Math.round((num(score) * 5 * 10) / scale) / 10 })),
  };
}

function mapExpense(r: Row<"expenses">): Expense {
  return {
    id: r.id,
    date: toDay(r.incurred_on),
    propertyId: r.property_id ?? "",
    category: EXPENSE_CATEGORY[r.category],
    categoryId: r.category,
    description: r.description,
    amount: num(r.amount),
    vatAmount: num(r.vat_amount),
    billableToOwner: r.billable_to_owner,
    bookingId: r.booking_id ?? undefined,
    vendor: r.vendor ?? undefined,
  };
}

function mapOrg(r: Row<"organizations">): OrgInfo {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    currency: r.currency,
    settings: (r.settings && typeof r.settings === "object" && !Array.isArray(r.settings) ? r.settings : {}) as Record<string, unknown>,
  };
}

function fail(error: { message: string } | null, what: string): asserts error is null {
  if (error) throw new Error(`${what}: ${error.message}`);
}

async function pushAvailability(unitId?: string) {
  if (!unitId) return;
  try {
    const { createChannelService, pushAvailabilityForUnit } = await import("@/lib/channels/service");
    await pushAvailabilityForUnit(createChannelService(), unitId);
  } catch (err) {
    console.warn("[data] kunne ikke pushe tilgjengelighet", (err as Error).message);
  }
}

// ---------- Repo ----------

export class SupabaseRepo implements Repo {
  mode = "live" as const;

  constructor(
    private db: DB,
    private orgId: string,
    private user: { id: string; name: string; email: string | null; role: string } | null = null,
    private org: Row<"organizations"> | null = null,
  ) {}

  private get today() {
    return toDay(new Date());
  }

  // ----- eiendommer -----

  private async propertyContext() {
    const [units, channels, reviews, owners] = await Promise.all([
      this.db.from("units").select("id, property_id, position").eq("organization_id", this.orgId).eq("is_active", true).order("position"),
      (this.db as unknown as SupabaseClient).from("channel_connections").select("unit_id, property_id, channel, enabled").eq("organization_id", this.orgId),
      this.db.from("reviews").select("property_id, rating, rating_scale").eq("organization_id", this.orgId),
      this.db.from("owners").select("id, name").eq("organization_id", this.orgId),
    ]);
    const unitOf = new Map<string, string>();
    for (const u of units.data ?? []) if (!unitOf.has(u.property_id)) unitOf.set(u.property_id, u.id);
    const unitToProp = new Map((units.data ?? []).map((u) => [u.id, u.property_id]));
    const chans = new Map<string, Set<ChannelId>>();
    for (const c of (channels.data ?? []) as { unit_id: string; property_id: string | null; channel: Enums<"channel_id">; enabled: boolean }[]) {
      const pid = c.property_id ?? unitToProp.get(c.unit_id);
      if (!pid || !c.enabled) continue;
      if (!chans.has(pid)) chans.set(pid, new Set(["direct"]));
      chans.get(pid)!.add(channelOf(c.channel));
    }
    const ratings = new Map<string, number[]>();
    for (const r of reviews.data ?? []) {
      if (!r.property_id || r.rating === null) continue;
      if (!ratings.has(r.property_id)) ratings.set(r.property_id, []);
      ratings.get(r.property_id)!.push((num(r.rating) * 5) / (r.rating_scale || 5));
    }
    const ownerName = new Map((owners.data ?? []).map((o) => [o.id, o.name]));
    return (r: Row<"properties">) => {
      const rs = ratings.get(r.id) ?? [];
      return mapProperty(r, {
        unitId: unitOf.get(r.id),
        channels: chans.has(r.id) ? [...chans.get(r.id)!] : ["direct"],
        rating: rs.length ? Math.round((rs.reduce((a, b) => a + b, 0) / rs.length) * 100) / 100 : 0,
        reviewCount: rs.length,
        owner: r.owner_id ? ownerName.get(r.owner_id) : undefined,
      });
    };
  }

  async listProperties() {
    const [{ data, error }, map] = await Promise.all([
      this.db.from("properties").select("*").eq("organization_id", this.orgId).neq("status", "archived").order("created_at"),
      this.propertyContext(),
    ]);
    fail(error, "Kunne ikke hente eiendommer");
    return (data ?? []).map(map);
  }

  async getProperty(id: string) {
    const [{ data }, map] = await Promise.all([
      this.db.from("properties").select("*").eq("organization_id", this.orgId).eq("id", id).maybeSingle(),
      this.propertyContext(),
    ]);
    return data ? map(data) : null;
  }

  async createProperty(input: PropertyInput) {
    const row = propertyRow({ status: "utkast", ...input });
    const { data, error } = await this.db
      .from("properties")
      .insert({ ...row, name: input.name, organization_id: this.orgId })
      .select("id")
      .single();
    fail(error, "Kunne ikke opprette eiendom");
    return (await this.getProperty(data.id))!;
  }

  async updateProperty(id: string, patch: Partial<PropertyInput>) {
    const { error } = await this.db.from("properties").update(propertyRow(patch)).eq("organization_id", this.orgId).eq("id", id);
    fail(error, "Kunne ikke oppdatere eiendom");
    const p = await this.getProperty(id);
    if (!p) throw new Error("Fant ikke eiendommen");
    if (patch.baseRate !== undefined || patch.weekendRate !== undefined || patch.minNights !== undefined) await pushAvailability(p.unitId);
    return p;
  }

  // ----- kalender -----

  async getCalendar(from: Date, to: Date, propertyId?: string): Promise<CalendarMap> {
    let q = this.db
      .from("unit_calendar")
      .select("unit_id, date, price, min_stay, closed, note, units!inner(property_id)")
      .eq("organization_id", this.orgId)
      .gte("date", iso(from))
      .lt("date", iso(to));
    if (propertyId) q = q.eq("units.property_id", propertyId);
    const { data, error } = await q;
    fail(error, "Kunne ikke hente kalender");
    const out: CalendarMap = {};
    for (const r of (data ?? []) as unknown as { date: string; price: number | null; min_stay: number | null; closed: boolean; note: string | null; units: { property_id: string } }[]) {
      const pid = r.units.property_id;
      out[pid] ??= {};
      const day: CalendarDay = {};
      if (r.price !== null) day.price = num(r.price);
      if (r.min_stay !== null) day.minStay = r.min_stay;
      if (r.closed) day.closed = true;
      if (r.note) day.note = r.note;
      out[pid][r.date] = day;
    }
    return out;
  }

  private async unitFor(propertyId: string) {
    const { data } = await this.db
      .from("units")
      .select("id")
      .eq("organization_id", this.orgId)
      .eq("property_id", propertyId)
      .order("position")
      .limit(1)
      .maybeSingle();
    if (!data) throw new Error("Eiendommen mangler enhet");
    return data.id;
  }

  async setCalendar(propertyId: string, dates: string[], patch: CalendarDay | null) {
    if (dates.length === 0) return;
    const unitId = await this.unitFor(propertyId);
    if (patch === null) {
      const { error } = await this.db.from("unit_calendar").delete().eq("unit_id", unitId).in("date", dates);
      fail(error, "Kunne ikke nullstille kalender");
    } else {
      const { data: existing } = await this.db.from("unit_calendar").select("*").eq("unit_id", unitId).in("date", dates);
      const byDate = new Map((existing ?? []).map((r) => [r.date, r]));
      const rows = dates.map((date) => {
        const e = byDate.get(date);
        return {
          unit_id: unitId,
          organization_id: this.orgId,
          date,
          price: patch.price !== undefined ? patch.price : (e?.price ?? null),
          min_stay: patch.minStay !== undefined ? patch.minStay : (e?.min_stay ?? null),
          closed: patch.closed !== undefined ? patch.closed : (e?.closed ?? false),
          note: patch.note !== undefined ? patch.note : (e?.note ?? null),
        };
      });
      const { error } = await this.db.from("unit_calendar").upsert(rows, { onConflict: "unit_id,date" });
      fail(error, "Kunne ikke lagre kalender");
    }
    await pushAvailability(unitId);
  }

  private async stayContext(propertyId: string, from: Date, to: Date, ignore?: string) {
    const [property, bookings, calendar] = await Promise.all([
      this.getProperty(propertyId),
      this.listBookings({ propertyId, from: addDays(from, -1), to: addDays(to, 1) }),
      this.getCalendar(addDays(from, -1), addDays(to, 1), propertyId),
    ]);
    if (!property) throw new Error("Fant ikke eiendommen");
    return { property, bookings: bookings.filter((b) => b.id !== ignore), calendar };
  }

  async quote(propertyId: string, checkIn: Date | string, checkOut: Date | string, guests?: number) {
    const ctx = await this.stayContext(propertyId, toDay(checkIn), toDay(checkOut));
    return buildQuote({ ...ctx, checkIn, checkOut, guests });
  }

  async busyNights(propertyId: string, from: Date, to: Date) {
    const ctx = await this.stayContext(propertyId, from, to);
    return busyNightsFrom(ctx.property, ctx.bookings, ctx.calendar, from, to);
  }

  // ----- bookinger -----

  async listBookings(opts: { from?: Date; to?: Date; propertyId?: string } = {}) {
    let q = this.db.from("bookings").select("*").eq("organization_id", this.orgId).order("check_in");
    if (opts.propertyId) q = q.eq("property_id", opts.propertyId);
    if (opts.from) q = q.gt("check_out", iso(opts.from));
    if (opts.to) q = q.lt("check_in", iso(opts.to));
    const { data, error } = await q.limit(5000);
    fail(error, "Kunne ikke hente bookinger");
    const today = this.today;
    return (data ?? []).map((r) => mapBooking(r, today));
  }

  async getBooking(id: string) {
    const { data } = await this.db.from("bookings").select("*").eq("organization_id", this.orgId).eq("id", id).maybeSingle();
    return data ? mapBooking(data, this.today) : null;
  }

  async createBooking(input: CreateBookingInput) {
    const kind = input.kind ?? "reservation";
    const checkIn = toDay(input.checkIn);
    const checkOut = toDay(input.checkOut);
    const ctx = await this.stayContext(input.propertyId, checkIn, checkOut);
    const q = buildQuote({ ...ctx, checkIn, checkOut, guests: input.adults + (input.children ?? 0) });
    if (q.nights <= 0) throw new Error(q.reason ?? "Ugyldige datoer");
    if (!q.available && (kind === "reservation" || q.reason === NOT_AVAILABLE)) throw new Error(q.reason ?? "Ikke tilgjengelig");
    if (!ctx.property.unitId) throw new Error("Eiendommen mangler enhet");

    const guest = kind === "reservation" || input.guest.name ? await this.upsertGuest(input.guest) : null;
    const amounts = input.amounts ?? {};
    const reservation = kind === "reservation";
    const status = BOOKING_STATUS_DB[input.status ?? "bekreftet"];
    const { data, error } = await this.db
      .from("bookings")
      .insert({
        organization_id: this.orgId,
        property_id: input.propertyId,
        unit_id: ctx.property.unitId,
        guest_id: guest?.id ?? null,
        kind,
        status,
        channel: input.channel ?? "direct",
        source: input.source ?? "manual",
        check_in: iso(checkIn),
        check_out: iso(checkOut),
        adults: input.adults,
        children: input.children ?? 0,
        currency: q.currency,
        accommodation_amount: amounts.accommodation ?? (reservation ? q.accommodation : 0),
        cleaning_fee: amounts.cleaningFee ?? (reservation ? q.cleaningFee : 0),
        extra_fees: reservation ? q.extraGuestFee : 0,
        tax_amount: amounts.taxes ?? (reservation ? q.taxes : 0),
        total_amount: amounts.total ?? (reservation ? q.total : 0),
        channel_commission: amounts.channelFee ?? 0,
        paid_amount: amounts.paid ?? 0,
        internal_note: input.notes ?? null,
        confirmed_at: status === "confirmed" ? new Date().toISOString() : null,
        created_by: this.user?.id ?? null,
      })
      .select("*")
      .single();
    if (error?.message.includes("overlap") || error?.code === "23P01") throw new Error(NOT_AVAILABLE);
    fail(error, "Kunne ikke opprette booking");

    if (reservation && guest) {
      const { data: conv } = await this.db
        .from("conversations")
        .insert({
          organization_id: this.orgId,
          booking_id: data.id,
          guest_id: guest.id,
          property_id: input.propertyId,
          channel: input.channel ?? "direct",
          subject: `Booking ${data.confirmation_code}`,
        })
        .select("id")
        .single();
      if (conv) {
        await this.db.from("messages").insert({
          organization_id: this.orgId,
          conversation_id: conv.id,
          direction: "outbound",
          sender_type: "system",
          medium: "internal",
          status: "sent",
          body: `Booking ${data.confirmation_code} opprettet · ${q.nights} netter på ${ctx.property.name}`,
          sent_at: new Date().toISOString(),
        });
      }
    }
    await pushAvailability(ctx.property.unitId);
    const booking = mapBooking(data, this.today);
    return { id: booking.id, code: booking.code, booking };
  }

  async updateBooking(id: string, patch: BookingPatch) {
    const current = await this.getBooking(id);
    if (!current) throw new Error("Fant ikke bookingen");
    const row: Database["public"]["Tables"]["bookings"]["Update"] = {};
    if (patch.checkIn || patch.checkOut) {
      const checkIn = patch.checkIn ? toDay(patch.checkIn) : current.checkIn;
      const checkOut = patch.checkOut ? toDay(patch.checkOut) : current.checkOut;
      const ctx = await this.stayContext(current.propertyId, checkIn, checkOut, id);
      const q = buildQuote({ ...ctx, checkIn, checkOut, guests: (patch.adults ?? current.adults) + (patch.children ?? current.children) });
      if (q.nights <= 0 || q.reason === NOT_AVAILABLE) throw new Error(q.reason ?? "Ugyldige datoer");
      row.check_in = iso(checkIn);
      row.check_out = iso(checkOut);
      if (patch.total === undefined && current.kind === "reservation") {
        row.accommodation_amount = q.accommodation;
        row.total_amount = q.accommodation + current.cleaningFee + current.taxes;
      }
    }
    if (patch.adults !== undefined) row.adults = patch.adults;
    if (patch.children !== undefined) row.children = patch.children;
    if (patch.total !== undefined) row.total_amount = patch.total;
    if (patch.paid !== undefined) row.paid_amount = patch.paid;
    if (patch.notes !== undefined) row.internal_note = patch.notes;
    if (patch.status) {
      row.status = BOOKING_STATUS_DB[patch.status];
      if (patch.status === "bekreftet") row.confirmed_at = new Date().toISOString();
      if (patch.status === "avbestilt") row.cancelled_at = new Date().toISOString();
    }
    const { data, error } = await this.db.from("bookings").update(row).eq("organization_id", this.orgId).eq("id", id).select("*").single();
    fail(error, "Kunne ikke oppdatere booking");
    if (patch.checkIn || patch.checkOut || patch.status) await pushAvailability(data.unit_id);
    return mapBooking(data, this.today);
  }

  async cancelBooking(id: string, reason?: string) {
    const { data, error } = await this.db
      .from("bookings")
      .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancellation_reason: reason ?? null })
      .eq("organization_id", this.orgId)
      .eq("id", id)
      .select("*")
      .single();
    fail(error, "Kunne ikke avbestille");
    await pushAvailability(data.unit_id);
    return mapBooking(data, this.today);
  }

  // ----- gjester -----

  async listGuests() {
    const [{ data, error }, { data: bookings }] = await Promise.all([
      this.db.from("guests").select("*").eq("organization_id", this.orgId).order("created_at", { ascending: false }).limit(5000),
      this.db.from("bookings").select("guest_id, total_amount, status").eq("organization_id", this.orgId).not("guest_id", "is", null),
    ]);
    fail(error, "Kunne ikke hente gjester");
    const stats = new Map<string, { stays: number; spent: number }>();
    for (const b of bookings ?? []) {
      if (!b.guest_id || b.status === "cancelled" || b.status === "no_show") continue;
      const s = stats.get(b.guest_id) ?? { stays: 0, spent: 0 };
      s.stays += 1;
      s.spent += num(b.total_amount);
      stats.set(b.guest_id, s);
    }
    return (data ?? []).map((g) => mapGuest(g, stats.get(g.id)));
  }

  async upsertGuest(input: GuestInput & { id?: string }) {
    let existing: Row<"guests"> | null = null;
    if (input.id) existing = (await this.db.from("guests").select("*").eq("organization_id", this.orgId).eq("id", input.id).maybeSingle()).data;
    if (!existing && input.email)
      existing = (await this.db.from("guests").select("*").eq("organization_id", this.orgId).eq("email", input.email).limit(1).maybeSingle()).data;
    const row = {
      ...(input.name ? splitName(input.name) : {}),
      ...(input.email ? { email: input.email } : {}),
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.country ? { country: countryCode(input.country) } : {}),
      ...(input.language ? { language: input.language } : {}),
    };
    if (existing) {
      const { data, error } = await this.db.from("guests").update(row).eq("id", existing.id).select("*").single();
      fail(error, "Kunne ikke oppdatere gjest");
      return mapGuest(data);
    }
    const { data, error } = await this.db
      .from("guests")
      .insert({ ...row, organization_id: this.orgId })
      .select("*")
      .single();
    fail(error, "Kunne ikke lagre gjest");
    return mapGuest(data);
  }

  // ----- innboks -----

  async listConversations(): Promise<Conversation[]> {
    const { data: convs, error } = await this.db
      .from("conversations")
      .select("*")
      .eq("organization_id", this.orgId)
      .neq("status", "closed")
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .limit(200);
    fail(error, "Kunne ikke hente samtaler");
    if (!convs?.length) return [];
    const { data: msgs } = await this.db
      .from("messages")
      .select("*")
      .in(
        "conversation_id",
        convs.map((c) => c.id),
      )
      .neq("status", "draft")
      .order("created_at")
      .limit(5000);
    const byConv = new Map<string, Message[]>();
    for (const m of msgs ?? []) {
      if (!byConv.has(m.conversation_id)) byConv.set(m.conversation_id, []);
      byConv.get(m.conversation_id)!.push(mapMessage(m));
    }
    return convs.map((c) => ({
      id: c.id,
      bookingId: c.booking_id ?? "",
      guestId: c.guest_id ?? "",
      channel: channelOf(c.channel),
      unread: c.unread_count > 0,
      priority: c.unread_count > 2 ? "høy" : "normal",
      topic: c.subject ?? c.last_message_preview?.slice(0, 40) ?? "Samtale",
      messages: byConv.get(c.id) ?? [],
      propertyId: c.property_id ?? undefined,
      autopilot: c.ai_autopilot,
    }));
  }

  async sendMessage(conversationId: string, body: string, opts: SendMessageOptions = {}) {
    const { data, error } = await this.db
      .from("messages")
      .insert({
        organization_id: this.orgId,
        conversation_id: conversationId,
        direction: "outbound",
        sender_type: opts.aiGenerated ? "ai" : "user",
        sender_user_id: opts.aiGenerated ? null : (this.user?.id ?? null),
        medium: "channel",
        status: opts.scheduledFor ? "scheduled" : "queued",
        body,
        ai_generated: !!opts.aiGenerated,
        scheduled_for: opts.scheduledFor?.toISOString() ?? null,
        template_id: opts.templateId ?? null,
      })
      .select("*")
      .single();
    fail(error, "Kunne ikke lagre melding");
    await this.markConversationRead(conversationId);
    return mapMessage(data);
  }

  async receiveMessage(input: Parameters<Repo["receiveMessage"]>[0]) {
    let convId: string | null = null;
    if (input.externalThreadId) {
      const { data } = await this.db.from("conversations").select("id").eq("organization_id", this.orgId).eq("external_thread_id", input.externalThreadId).maybeSingle();
      convId = data?.id ?? null;
    }
    if (!convId && input.bookingId) {
      const { data } = await this.db.from("conversations").select("id").eq("organization_id", this.orgId).eq("booking_id", input.bookingId).limit(1).maybeSingle();
      convId = data?.id ?? null;
    }
    if (!convId) {
      const { data, error } = await this.db
        .from("conversations")
        .insert({
          organization_id: this.orgId,
          booking_id: input.bookingId ?? null,
          guest_id: input.guestId ?? null,
          property_id: input.propertyId ?? null,
          channel: input.channel,
          external_thread_id: input.externalThreadId ?? null,
          subject: input.body.slice(0, 60),
        })
        .select("id")
        .single();
      fail(error, "Kunne ikke opprette samtale");
      convId = data.id;
    }
    const { data, error } = await this.db
      .from("messages")
      .insert({
        organization_id: this.orgId,
        conversation_id: convId,
        direction: "inbound",
        sender_type: "guest",
        medium: "channel",
        status: "delivered",
        body: input.body,
        language: input.language ?? null,
        external_message_id: input.externalMessageId ?? null,
        sent_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    fail(error, "Kunne ikke lagre melding");
    return { conversationId: convId, message: mapMessage(data) };
  }

  async markConversationRead(id: string) {
    await this.db.from("conversations").update({ unread_count: 0 }).eq("organization_id", this.orgId).eq("id", id);
  }

  async setAutopilot(id: string, on: boolean) {
    const { error } = await this.db.from("conversations").update({ ai_autopilot: on }).eq("organization_id", this.orgId).eq("id", id);
    fail(error, "Kunne ikke endre autopilot");
  }

  // ----- oppgaver -----

  async listTasks() {
    const { data, error } = await this.db
      .from("tasks")
      .select("*")
      .eq("organization_id", this.orgId)
      .neq("status", "cancelled")
      .gte("due_at", addDays(this.today, -60).toISOString())
      .order("due_at")
      .limit(2000);
    fail(error, "Kunne ikke hente oppgaver");
    return (data ?? []).map(mapTask);
  }

  async createTask(input: TaskInput) {
    const { data, error } = await this.db
      .from("tasks")
      .insert({
        organization_id: this.orgId,
        property_id: input.propertyId || null,
        booking_id: input.bookingId ?? null,
        type: TASK_TYPE_DB[input.type],
        title: input.title,
        description: input.description ?? null,
        priority: PRIORITY_DB[input.priority ?? "normal"],
        due_at: toDay(input.due).toISOString(),
        assignee_name: input.assignee ?? null,
        checklist: input.checklist ?? [],
        cost: input.cost ?? null,
        created_by: this.user?.id ?? null,
      })
      .select("*")
      .single();
    fail(error, "Kunne ikke opprette oppgave");
    return mapTask(data);
  }

  async updateTask(id: string, patch: Partial<Pick<Task, "status" | "assignee" | "due" | "priority" | "checklist" | "title" | "cost">>) {
    const row: Database["public"]["Tables"]["tasks"]["Update"] = {};
    if (patch.status) {
      row.status = TASK_STATUS_DB[patch.status];
      row.completed_at = patch.status === "done" ? new Date().toISOString() : null;
      row.completed_by = patch.status === "done" ? (this.user?.id ?? null) : null;
    }
    if (patch.assignee !== undefined) row.assignee_name = patch.assignee && patch.assignee !== "Ikke tildelt" ? patch.assignee : null;
    if (patch.due) row.due_at = toDay(patch.due).toISOString();
    if (patch.priority) row.priority = PRIORITY_DB[patch.priority];
    if (patch.checklist) row.checklist = patch.checklist;
    if (patch.title) row.title = patch.title;
    if (patch.cost !== undefined) row.cost = patch.cost;
    const { data, error } = await this.db.from("tasks").update(row).eq("organization_id", this.orgId).eq("id", id).select("*").single();
    fail(error, "Kunne ikke oppdatere oppgave");
    return mapTask(data);
  }

  // ----- anmeldelser, utgifter -----

  async listReviews() {
    const { data, error } = await this.db.from("reviews").select("*").eq("organization_id", this.orgId).order("submitted_at", { ascending: false }).limit(1000);
    fail(error, "Kunne ikke hente anmeldelser");
    return (data ?? []).map(mapReview);
  }

  async respondToReview(id: string, response: string) {
    const { data, error } = await this.db
      .from("reviews")
      .update({ response, responded_at: new Date().toISOString() })
      .eq("organization_id", this.orgId)
      .eq("id", id)
      .select("*")
      .single();
    fail(error, "Kunne ikke lagre svar");
    return mapReview(data);
  }

  async listExpenses() {
    const { data, error } = await this.db
      .from("expenses")
      .select("*")
      .eq("organization_id", this.orgId)
      .gte("incurred_on", iso(addDays(this.today, -400)))
      .order("incurred_on", { ascending: false });
    fail(error, "Kunne ikke hente utgifter");
    return (data ?? []).map(mapExpense);
  }

  // ----- organisasjon -----

  private async getOrgRow() {
    if (this.org) return this.org;
    const { data, error } = await this.db.from("organizations").select("*").eq("id", this.orgId).single();
    fail(error, "Fant ikke organisasjonen");
    this.org = data;
    return data;
  }

  async updateOrgSettings(patch: Record<string, unknown>) {
    const org = await this.getOrgRow();
    const settings = { ...mapOrg(org).settings, ...patch } as Json;
    const { error } = await this.db.from("organizations").update({ settings }).eq("id", this.orgId);
    fail(error, "Kunne ikke lagre innstillinger");
    this.org = { ...org, settings };
  }

  private async listTeam(): Promise<TeamMember[]> {
    const { data: members } = await this.db.from("organization_members").select("user_id, role").eq("organization_id", this.orgId);
    if (!members?.length) return [];
    const { data: profiles } = await this.db
      .from("profiles")
      .select("id, full_name, email, phone")
      .in(
        "id",
        members.map((m) => m.user_id),
      );
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
    const ROLE: Record<string, string> = { owner: "Eier", admin: "Administrator", manager: "Driftsansvarlig", staff: "Medarbeider", cleaner: "Renhold" };
    return members.map((m) => {
      const p = byId.get(m.user_id);
      return { id: m.user_id, name: p?.full_name || p?.email || "Teammedlem", role: ROLE[m.role] ?? m.role, avatar: colorFor(m.user_id), phone: p?.phone ?? "" };
    });
  }

  async snapshot(): Promise<Snapshot> {
    const today = this.today;
    const [org, properties, guests, bookings, conversations, tasks, reviews, expenses, team, calendar] = await Promise.all([
      this.getOrgRow(),
      this.listProperties(),
      this.listGuests(),
      this.listBookings({ from: addDays(today, -400) }),
      this.listConversations(),
      this.listTasks(),
      this.listReviews(),
      this.listExpenses(),
      this.listTeam(),
      this.getCalendar(addDays(today, -31), addDays(today, 400)),
    ]);
    // Fyll inn grunnpris i kalenderen så UI ikke trenger egen prisberegning.
    for (const p of properties) {
      calendar[p.id] ??= {};
      for (const n of eachNight(addDays(today, -31), addDays(today, 400))) {
        const k = iso(n);
        calendar[p.id][k] = { ...calendar[p.id][k], price: priceFor(p, n, calendar) };
      }
    }
    return {
      mode: "live",
      org: mapOrg(org),
      user: this.user ?? { id: "", name: "", email: null, role: "staff" },
      properties,
      guests,
      bookings,
      conversations,
      tasks,
      reviews,
      expenses,
      team,
      calendar,
    };
  }
}

// ---------- Offentlig (uten innlogging) ----------

export class SupabasePublicRepo implements PublicRepo {
  mode = "live" as const;
  constructor(private admin: DB) {}

  private async orgRow(slug: string) {
    const { data } = await this.admin.from("organizations").select("*").eq("slug", slug).maybeSingle();
    return data;
  }

  /** Repo for organisasjonen som eier eiendommen. */
  private async repoForProperty(propertyId: string) {
    const { data } = await this.admin.from("properties").select("organization_id, status").eq("id", propertyId).maybeSingle();
    if (!data || data.status !== "active") throw new Error("Eiendommen er ikke tilgjengelig for booking");
    return new SupabaseRepo(this.admin, data.organization_id);
  }

  private async repoForBooking(bookingId: string) {
    const { data } = await this.admin.from("bookings").select("organization_id").eq("id", bookingId).maybeSingle();
    if (!data) throw new Error("Fant ikke bookingen");
    return new SupabaseRepo(this.admin, data.organization_id);
  }

  async getOrg(slug: string) {
    const r = await this.orgRow(slug);
    return r ? mapOrg(r) : null;
  }

  async getOrgByDomain(host: string) {
    if (!host) return null;
    const { data } = await this.admin
      .from("organizations")
      .select("*")
      .eq("settings->website->published->>customDomain", host.toLowerCase())
      .limit(1)
      .maybeSingle();
    return data ? mapOrg(data) : null;
  }

  async getPublicListings(slug: string): Promise<PublicListing[]> {
    const org = await this.orgRow(slug);
    if (!org) return [];
    const repo = new SupabaseRepo(this.admin, org.id, null, org);
    return (await repo.listProperties()).filter((p) => p.status === "aktiv").map((property) => ({ property, organizationId: org.id, orgName: org.name }));
  }

  async getPublicListing(slug: string, propertyId: string) {
    return (await this.getPublicListings(slug)).find((l) => l.property.id === propertyId) ?? null;
  }

  async busyNights(propertyId: string, from: Date, to: Date) {
    return (await this.repoForProperty(propertyId)).busyNights(propertyId, from, to);
  }

  async getNightlyPrices(propertyId: string, from: Date, to: Date) {
    const repo = await this.repoForProperty(propertyId);
    const [p, cal] = await Promise.all([repo.getProperty(propertyId), repo.getCalendar(from, to, propertyId)]);
    if (!p) return [];
    return eachNight(from, to).map((n) => {
      const k = iso(n);
      const o = cal[propertyId]?.[k];
      return { date: k, price: priceFor(p, n, cal), minStay: o?.minStay ?? p.minNights ?? 1, closed: !!o?.closed };
    });
  }

  async quote(propertyId: string, checkIn: Date | string, checkOut: Date | string, guests?: number) {
    return (await this.repoForProperty(propertyId)).quote(propertyId, checkIn, checkOut, guests);
  }

  async createBooking(slug: string, input: CreateBookingInput) {
    const org = await this.orgRow(slug);
    if (!org) throw new Error("Ukjent organisasjon");
    const { data: prop } = await this.admin.from("properties").select("organization_id, status").eq("id", input.propertyId).maybeSingle();
    if (!prop || prop.organization_id !== org.id || prop.status !== "active") throw new Error("Eiendommen er ikke tilgjengelig for booking");
    const repo = new SupabaseRepo(this.admin, org.id, null, org);
    return repo.createBooking({ channel: "direct", source: "website", kind: "reservation", ...input });
  }

  async updateBooking(bookingId: string, patch: BookingPatch) {
    return (await this.repoForBooking(bookingId)).updateBooking(bookingId, patch);
  }

  async cancelBooking(bookingId: string, reason?: string) {
    return (await this.repoForBooking(bookingId)).cancelBooking(bookingId, reason);
  }

  async getBookingByCode(code: string) {
    const { data } = await this.admin.from("bookings").select("*").eq("confirmation_code", code).maybeSingle();
    return data ? mapBooking(data, toDay(new Date())) : null;
  }
}
