/**
 * Demo-repo: muterbare demodata i minnet. Brukes når Supabase ikke er satt opp.
 * Endringer lever til serveren startes på nytt (og deles av alle besøkende).
 */
import { addDays, differenceInCalendarDays } from "date-fns";
import * as seed from "@/lib/app/data";
import type {
  AnonymizeCounts,
  Booking,
  BookingPatch,
  CalendarDay,
  CalendarMap,
  Conversation,
  CreateBookingInput,
  Guest,
  GuestInput,
  Invitation,
  Message,
  OrgInfo,
  OrgPatch,
  OrgRoleId,
  Property,
  PropertyInput,
  PublicRepo,
  Repo,
  Review,
  SendMessageOptions,
  Snapshot,
  Task,
  TaskInput,
  TeamMember,
} from "./types";
import { assertCanChangeRole, assertCanInvite, assertCanRemove, INVITE_DAYS, normalizeEmail, ROLE_LABEL } from "./team";
import { buildQuote, busyNightsFrom, NOT_AVAILABLE, priceFor, type BaseRateFn } from "./pricing";
import { eachNight, iso, toDay } from "./dates";

interface State {
  properties: Property[];
  guests: Guest[];
  bookings: Booking[];
  conversations: Conversation[];
  tasks: Task[];
  reviews: Review[];
  calendar: CalendarMap;
  settings: Record<string, unknown>;
  seq: number;
  team: TeamMember[];
  invitations: Invitation[];
  org: Omit<OrgInfo, "settings">;
  userName: string;
}

/** Samme tekster som databasefunksjonen gdpr_anonymize_guest setter. */
export const ANON_GUEST_NAME = "Anonymisert gjest";
export const ERASED_MESSAGE_TEXT = "[Slettet]";

/** Demo: en tidligere gjest uten kommende opphold, så sletting (anonymisering) kan prøves. */
export const DEMO_PAST_GUEST_ID = "g9001";
function pastGuestSeed(properties: Property[]): { guest: Guest; booking: Booking; conversation: Conversation } | null {
  const p = properties[0];
  if (!p) return null;
  // Før de genererte demobookingene starter (28 dager tilbake), så den aldri overlapper.
  const checkIn = addDays(seed.today, -52);
  const checkOut = addDays(seed.today, -48);
  const accommodation = p.baseRate * 4;
  const total = accommodation + p.cleaningFee;
  const guest: Guest = { id: DEMO_PAST_GUEST_ID, name: "Emma Example", email: "emma.example@example.com", phone: "+47 900 00 000", country: "Norge", flag: "🇳🇴", language: "nb", avatar: "#3f8f89", stays: 1, totalSpent: total, tags: ["Tidligere gjest"] };
  const booking: Booking = { id: "b9001", code: "FJ-EKS01", propertyId: p.id, guestId: guest.id, channel: "direct", checkIn, checkOut, nights: 4, adults: 2, children: 0, status: "fullført", accommodation, cleaningFee: p.cleaningFee, channelFee: 0, taxes: 0, total, paid: total, createdAt: addDays(checkIn, -20), notes: "Kom med tog" };
  const conversation: Conversation = { id: "c9001", bookingId: booking.id, guestId: guest.id, channel: "direct", unread: false, priority: "lav", topic: "Takk for oppholdet", messages: [{ id: "m9001", from: "guest", text: "Takk for et fint opphold!", at: addDays(checkOut, 1) }, { id: "m9002", from: "host", text: "Så hyggelig, velkommen tilbake.", at: addDays(checkOut, 1) }] };
  return { guest, booking, conversation };
}

/** Demo: innlogget bruker er første teammedlem (eier). */
export const DEMO_SELF_ID = "t1";
const DEMO_ROLES: Record<string, OrgRoleId> = { t1: "owner", t2: "cleaner", t3: "staff", t4: "staff", t5: "cleaner" };

function ensure(s: State): State {
  // Eldre demo-tilstand i minnet (hot reload) kan mangle nye felt.
  s.team ??= clone(seed.team).map((m) => ({ ...m, roleId: DEMO_ROLES[m.id] ?? "staff" }));
  s.invitations ??= [];
  s.org ??= { id: "demo", name: "Nordic Hosts AS", slug: "nordichosts", currency: "NOK", country: "NO", timezone: "Europe/Oslo", locale: "nb", email: null, phone: null, orgNumber: null, address: null, postalCode: null, city: null };
  s.userName ??= "Embrik";
  return s;
}

const g = globalThis as unknown as { __fjordlyDemo?: State };

function clone<T>(v: T): T {
  return structuredClone(v);
}

function state(): State {
  if (!g.__fjordlyDemo) {
    g.__fjordlyDemo = {
      properties: clone(seed.properties).map((p) => ({ ...p, unitId: p.id, minNights: p.type === "Leilighet" ? 2 : 3, currency: "NOK", extraGuestFee: 0, wifiName: "Northyhost-Gjest", wifiPassword: "fjord2026", ownerId: null })),
      guests: clone(seed.guests),
      bookings: clone(seed.bookings).map((b) => ({ ...b, unitId: b.propertyId, kind: "reservation" as const, source: b.channel === "direct" ? ("website" as const) : ("channex" as const) })),
      conversations: clone(seed.conversations).map((c) => ({ ...c, propertyId: seed.getBooking(c.bookingId)?.propertyId, autopilot: false })),
      tasks: clone(seed.tasks),
      reviews: clone(seed.reviews),
      calendar: {},
      settings: { ai_autopilot: false, auto_cleaning_tasks: true },
      seq: 1000,
    } as unknown as State;
    const past = pastGuestSeed(seed.properties);
    if (past) {
      const s = g.__fjordlyDemo;
      s.guests.push(past.guest);
      s.bookings.unshift({ ...past.booking, unitId: past.booking.propertyId, kind: "reservation", source: "website" });
      s.conversations.push({ ...past.conversation, propertyId: past.booking.propertyId, autopilot: false });
    }
  }
  return ensure(g.__fjordlyDemo);
}

export const HAS_UPCOMING = "Eiendommen har kommende opphold. Flytt eller avbestill dem før du arkiverer.";

const id = (prefix: string) => `${prefix}${++state().seq}`;

/** Demo bruker sesongpris som grunnpris. */
const demoBase: BaseRateFn = (p, night) => (seed.properties.some((x) => x.id === p.id) ? seed.nightlyRate(p, night) : night.getDay() >= 5 && p.weekendRate ? p.weekendRate : p.baseRate);

function liveStatus(b: Booking): Booking["status"] {
  if (b.status === "avbestilt" || b.status === "forespørsel") return b.status;
  const t = seed.today;
  if (b.checkOut <= t) return "fullført";
  if (b.checkIn <= t) return "innsjekket";
  return "bekreftet";
}

function findOrCreateGuest(input: GuestInput & { id?: string }): Guest {
  const s = state();
  if (input.id) {
    const found = s.guests.find((x) => x.id === input.id);
    if (found) return found;
  }
  const byEmail = input.email ? s.guests.find((x) => x.email.toLowerCase() === input.email!.toLowerCase()) : undefined;
  if (byEmail) return byEmail;
  const guest: Guest = {
    id: id("g"),
    name: input.name || "Gjest",
    email: input.email ?? "",
    phone: input.phone ?? "",
    country: input.country ?? "Norge",
    flag: input.country && input.country !== "Norge" ? "🌍" : "🇳🇴",
    language: (input.language as Guest["language"]) ?? "nb",
    avatar: "#3f8f89",
    stays: 0,
    totalSpent: 0,
    tags: [],
  };
  s.guests.push(guest);
  return guest;
}

function cleaningTaskFor(b: Booking) {
  const s = state();
  if (s.settings.auto_cleaning_tasks === false || b.kind !== "reservation") return;
  if (s.tasks.some((t) => t.bookingId === b.id && t.type === "Vask")) return;
  const p = s.properties.find((x) => x.id === b.propertyId)!;
  const guest = s.guests.find((x) => x.id === b.guestId);
  s.tasks.push({
    id: id("t"),
    title: `Utvask etter ${guest?.name.split(" ")[0] ?? "gjest"}`,
    type: "Vask",
    propertyId: p.id,
    bookingId: b.id,
    assignee: p.cleaner || "Ikke tildelt",
    due: b.checkOut,
    status: "todo",
    priority: s.bookings.some((x) => x.propertyId === p.id && x.status !== "avbestilt" && differenceInCalendarDays(x.checkIn, b.checkOut) === 0) ? "høy" : "normal",
    checklist: [
      { label: "Skift sengetøy og håndklær", done: false },
      { label: "Vask bad og kjøkken", done: false },
      { label: "Støvsug og vask gulv", done: false },
      { label: "Fyll på forbruksvarer", done: false },
      { label: "Ta bilder til rapport", done: false },
    ],
    autoCreated: true,
    cost: Math.round(p.cleaningFee * 0.75),
  });
}

function doCreateBooking(input: CreateBookingInput) {
  const s = state();
  const p = s.properties.find((x) => x.id === input.propertyId);
  if (!p) throw new Error("Fant ikke eiendommen");
  const guests = input.adults + (input.children ?? 0);
  const q = buildQuote({ property: p, checkIn: input.checkIn, checkOut: input.checkOut, guests, bookings: s.bookings, calendar: s.calendar, base: demoBase });
  const kind = input.kind ?? "reservation";
  if (q.nights <= 0) throw new Error(q.reason ?? "Ugyldige datoer");
  // Blokkering og eieropphold trenger bare ledige datoer, ikke minimum netter eller maks gjester.
  if (!q.available && (kind === "reservation" || q.reason === NOT_AVAILABLE)) throw new Error(q.reason);
  const guest = findOrCreateGuest(input.guest);
  const total = input.amounts?.total ?? (kind === "reservation" ? q.total : 0);
  const channel = input.channel ?? "direct";
  const b: Booking = {
    id: id("b"),
    code: `FJ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    propertyId: p.id,
    unitId: p.unitId,
    guestId: guest.id,
    channel,
    checkIn: q.checkIn,
    checkOut: q.checkOut,
    nights: q.nights,
    adults: input.adults,
    children: input.children ?? 0,
    status: input.status ?? "bekreftet",
    accommodation: input.amounts?.accommodation ?? (kind === "reservation" ? q.accommodation : 0),
    cleaningFee: input.amounts?.cleaningFee ?? (kind === "reservation" ? q.cleaningFee : 0),
    channelFee: input.amounts?.channelFee ?? Math.round(q.accommodation * seed.channelFeeRate[channel]),
    taxes: input.amounts?.taxes ?? q.taxes,
    total,
    paid: input.amounts?.paid ?? 0,
    createdAt: new Date(),
    notes: input.notes,
    kind,
    source: input.source ?? "manual",
    currency: q.currency,
    hold: input.status === "forespørsel",
  };
  s.bookings.push(b);
  s.bookings.sort((a, c) => +a.checkIn - +c.checkIn);
  guest.stays += 1;
  guest.totalSpent += total;
  if (b.status === "bekreftet") cleaningTaskFor(b);
  if (kind === "reservation") {
    s.conversations.unshift({
      id: id("c"),
      bookingId: b.id,
      guestId: guest.id,
      channel,
      unread: false,
      priority: "normal",
      topic: "Ny booking",
      propertyId: p.id,
      autopilot: false,
      messages: [{ id: id("m"), from: "system", text: `Booking ${b.code} opprettet · ${b.nights} netter på ${p.name}`, at: new Date() }],
    });
  }
  return { id: b.id, code: b.code, booking: b };
}

function doUpdateBooking(bookingId: string, patch: BookingPatch): Booking {
  const s = state();
  const b = s.bookings.find((x) => x.id === bookingId);
  if (!b) throw new Error("Fant ikke bookingen");
  const p = s.properties.find((x) => x.id === b.propertyId)!;
  const checkIn = patch.checkIn ? toDay(patch.checkIn) : b.checkIn;
  const checkOut = patch.checkOut ? toDay(patch.checkOut) : b.checkOut;
  if (patch.checkIn || patch.checkOut) {
    const q = buildQuote({ property: p, checkIn, checkOut, guests: (patch.adults ?? b.adults) + (patch.children ?? b.children), bookings: s.bookings, calendar: s.calendar, base: demoBase, ignoreBookingId: b.id });
    if (q.reason === NOT_AVAILABLE || q.nights <= 0) throw new Error(q.reason ?? "Ugyldige datoer");
    b.checkIn = checkIn;
    b.checkOut = checkOut;
    b.nights = q.nights;
    if (patch.total === undefined && b.kind === "reservation") {
      b.accommodation = q.accommodation;
      b.total = q.accommodation + b.cleaningFee + b.taxes;
    }
    const t = s.tasks.find((x) => x.bookingId === b.id && x.type === "Vask" && x.status === "todo");
    if (t) t.due = checkOut;
  }
  if (patch.adults !== undefined) b.adults = patch.adults;
  if (patch.children !== undefined) b.children = patch.children;
  if (patch.total !== undefined) b.total = patch.total;
  if (patch.paid !== undefined) b.paid = patch.paid;
  if (patch.notes !== undefined) b.notes = patch.notes;
  if (patch.status) {
    b.status = patch.status;
    b.hold = patch.status === "forespørsel" ? b.hold : false;
    if (patch.status === "bekreftet") cleaningTaskFor(b);
    if (patch.status === "avbestilt") s.tasks = s.tasks.filter((t) => !(t.bookingId === b.id && t.autoCreated && t.status === "todo"));
  }
  return b;
}

function toProperty(input: PropertyInput, existing?: Property): Property {
  const base: Property = existing ?? {
    id: id("p"),
    name: input.name,
    nickname: input.nickname ?? input.name.split(" ")[0],
    type: input.type ?? "Leilighet",
    city: input.city ?? "",
    region: input.region ?? "",
    country: input.country ?? "Norge",
    bedrooms: 1,
    beds: 1,
    bathrooms: 1,
    maxGuests: 2,
    baseRate: 1500,
    minRate: 900,
    cleaningFee: 600,
    images: [],
    channels: ["direct"],
    rating: 0,
    reviewCount: 0,
    status: "aktiv",
    owner: "Egen",
    cleaner: "",
    amenities: [],
    checkInTime: (state().settings.default_check_in_time as string) || "15:00",
    checkOutTime: (state().settings.default_check_out_time as string) || "11:00",
    lockType: "Kodelås",
    description: "",
    minNights: 1,
    currency: state().org.currency || "NOK",
  };
  const out: Property = { ...base };
  for (const [k, v] of Object.entries(input)) if (v !== undefined) (out as unknown as Record<string, unknown>)[k] = v;
  out.unitId = out.unitId ?? out.id;
  return out;
}

export class DemoRepo implements Repo {
  mode = "demo" as const;

  async snapshot(): Promise<Snapshot> {
    const s = state();
    const bookings = s.bookings.map((b) => ({ ...b, status: liveStatus(b) }));
    return clone({
      mode: "demo",
      org: { ...s.org, settings: s.settings },
      user: { id: "demo", name: s.userName, email: null, role: "owner" },
      properties: s.properties,
      guests: s.guests,
      bookings,
      conversations: s.conversations,
      tasks: s.tasks,
      reviews: s.reviews,
      expenses: seed.expenses,
      team: s.team,
      calendar: this.calendarWithBase(addDays(seed.today, -31), addDays(seed.today, 400)),
    });
  }

  /** Demo: fyller kalenderen med sesongpriser så UI kan vise pris uten egen beregning. */
  private calendarWithBase(from: Date, to: Date, propertyId?: string): CalendarMap {
    const s = state();
    const out: CalendarMap = {};
    for (const p of s.properties) {
      if (propertyId && p.id !== propertyId) continue;
      out[p.id] = {};
      for (const n of eachNight(from, to)) {
        const k = iso(n);
        const o = s.calendar[p.id]?.[k];
        out[p.id][k] = { ...o, price: priceFor(p, n, s.calendar, demoBase), minStay: o?.minStay, closed: o?.closed, note: o?.note };
      }
    }
    return out;
  }

  async listProperties() {
    return clone(state().properties);
  }
  async getProperty(pid: string) {
    return clone(state().properties.find((p) => p.id === pid) ?? null);
  }
  async createProperty(input: PropertyInput) {
    const p = toProperty(input);
    state().properties.push(p);
    return clone(p);
  }
  async updateProperty(pid: string, patch: Partial<PropertyInput>) {
    const s = state();
    const i = s.properties.findIndex((p) => p.id === pid);
    if (i < 0) throw new Error("Fant ikke eiendommen");
    s.properties[i] = toProperty({ name: s.properties[i].name, ...patch }, s.properties[i]);
    return clone(s.properties[i]);
  }
  async archiveProperty(pid: string) {
    const s = state();
    if (!s.properties.some((p) => p.id === pid)) throw new Error("Fant ikke eiendommen");
    if (s.bookings.some((b) => b.propertyId === pid && b.status !== "avbestilt" && b.kind !== "block" && b.checkOut > seed.today)) throw new Error(HAS_UPCOMING);
    s.properties = s.properties.filter((p) => p.id !== pid);
    s.tasks = s.tasks.filter((t) => !(t.propertyId === pid && t.status !== "done"));
  }

  async getCalendar(from: Date, to: Date, propertyId?: string) {
    return this.calendarWithBase(from, to, propertyId);
  }
  async setCalendar(propertyId: string, dates: string[], patch: CalendarDay | null) {
    const s = state();
    s.calendar[propertyId] ??= {};
    for (const d of dates) {
      if (patch === null) delete s.calendar[propertyId][d];
      else s.calendar[propertyId][d] = { ...s.calendar[propertyId][d], ...patch };
    }
  }
  async setCalendarBulk(changes: { propertyId: string; dates: string[]; patch: CalendarDay | null }[]) {
    for (const c of changes) await this.setCalendar(c.propertyId, c.dates, c.patch);
  }
  async quote(propertyId: string, checkIn: Date | string, checkOut: Date | string, guests?: number) {
    const s = state();
    const p = s.properties.find((x) => x.id === propertyId);
    if (!p) throw new Error("Fant ikke eiendommen");
    return buildQuote({ property: p, checkIn, checkOut, guests, bookings: s.bookings, calendar: s.calendar, base: demoBase });
  }
  async busyNights(propertyId: string, from: Date, to: Date) {
    const s = state();
    const p = s.properties.find((x) => x.id === propertyId);
    return p ? busyNightsFrom(p, s.bookings, s.calendar, from, to) : [];
  }

  async listBookings(opts: { from?: Date; to?: Date; propertyId?: string } = {}) {
    return clone(
      state()
        .bookings.filter((b) => (!opts.propertyId || b.propertyId === opts.propertyId) && (!opts.from || b.checkOut > opts.from) && (!opts.to || b.checkIn < opts.to))
        .map((b) => ({ ...b, status: liveStatus(b) })),
    );
  }
  async getBooking(bid: string) {
    const b = state().bookings.find((x) => x.id === bid);
    return b ? clone({ ...b, status: liveStatus(b) }) : null;
  }
  async createBooking(input: CreateBookingInput) {
    return clone(doCreateBooking(input));
  }
  async updateBooking(bid: string, patch: BookingPatch) {
    return clone(doUpdateBooking(bid, patch));
  }
  async cancelBooking(bid: string, reason?: string) {
    // Grunnen lagres for seg (som i databasen), så gjestens notat ikke overskrives.
    const b = doUpdateBooking(bid, { status: "avbestilt" });
    if (reason) b.cancelReason = reason;
    return clone(b);
  }

  async listGuests() {
    return clone(state().guests);
  }
  async upsertGuest(input: GuestInput & { id?: string }) {
    const guest = findOrCreateGuest(input);
    Object.assign(guest, Object.fromEntries(Object.entries(input).filter(([k, v]) => v !== undefined && k !== "id")));
    return clone(guest);
  }

  async anonymizeGuest(guestId: string): Promise<AnonymizeCounts> {
    const s = state();
    const guest = s.guests.find((x) => x.id === guestId);
    if (!guest) throw new Error("Fant ikke gjesten");
    Object.assign(guest, { name: ANON_GUEST_NAME, email: "", phone: "", tags: [], anonymizedAt: guest.anonymizedAt ?? new Date() });
    delete guest.rating;
    const mine = s.bookings.filter((b) => b.guestId === guestId);
    const ids = new Set(mine.map((b) => b.id));
    for (const b of mine) delete b.notes;
    const out: AnonymizeCounts = { bookings: mine.length, conversations: 0, messages: 0 };
    for (const c of s.conversations) {
      if (c.guestId !== guestId && !(c.bookingId && ids.has(c.bookingId))) continue;
      out.conversations += 1;
      c.topic = "";
      for (const m of c.messages) {
        m.text = ERASED_MESSAGE_TEXT;
        delete m.translated;
        out.messages += 1;
      }
    }
    return out;
  }

  async listConversations() {
    return clone(state().conversations);
  }
  async sendMessage(conversationId: string, body: string, opts: SendMessageOptions = {}) {
    const c = state().conversations.find((x) => x.id === conversationId);
    if (!c) throw new Error("Fant ikke samtalen");
    const m: Message = { id: id("m"), from: opts.aiGenerated ? "ai" : "host", text: body, at: opts.scheduledFor ?? new Date(), status: opts.scheduledFor ? "scheduled" : "sent" };
    c.messages.push(m);
    c.unread = false;
    return clone(m);
  }
  async receiveMessage(input: Parameters<Repo["receiveMessage"]>[0]) {
    const s = state();
    let c = s.conversations.find((x) => (input.bookingId && x.bookingId === input.bookingId) || (input.externalThreadId && x.id === input.externalThreadId));
    if (!c) {
      c = { id: id("c"), bookingId: input.bookingId ?? "", guestId: input.guestId ?? s.guests[0].id, channel: input.channel, unread: true, priority: "normal", topic: input.body.slice(0, 40), messages: [], propertyId: input.propertyId };
      s.conversations.unshift(c);
    }
    const m: Message = { id: id("m"), from: "guest", text: input.body, at: new Date() };
    c.messages.push(m);
    c.unread = true;
    return { conversationId: c.id, message: clone(m) };
  }
  async markConversationRead(cid: string) {
    const c = state().conversations.find((x) => x.id === cid);
    if (c) c.unread = false;
  }
  async setAutopilot(cid: string, on: boolean) {
    const c = state().conversations.find((x) => x.id === cid);
    if (c) c.autopilot = on;
  }

  async listTasks() {
    return clone(state().tasks);
  }
  async createTask(input: TaskInput) {
    const t: Task = {
      id: id("t"),
      title: input.title,
      type: input.type,
      propertyId: input.propertyId,
      bookingId: input.bookingId,
      assignee: input.assignee ?? "Ikke tildelt",
      due: toDay(input.due),
      status: "todo",
      priority: input.priority ?? "normal",
      checklist: input.checklist ?? [],
      cost: input.cost,
      ...(input.autoCreated ? { autoCreated: true } : {}),
    };
    state().tasks.push(t);
    return clone(t);
  }
  async updateTask(tid: string, patch: Partial<Pick<Task, "status" | "assignee" | "due" | "priority" | "checklist" | "title" | "cost">>) {
    const t = state().tasks.find((x) => x.id === tid);
    if (!t) throw new Error("Fant ikke oppgaven");
    Object.assign(t, patch);
    return clone(t);
  }

  async listReviews() {
    return clone(state().reviews);
  }
  async respondToReview(rid: string, response: string) {
    const r = state().reviews.find((x) => x.id === rid);
    if (!r) throw new Error("Fant ikke anmeldelsen");
    r.response = response;
    return clone(r);
  }

  async listExpenses() {
    return clone(seed.expenses);
  }

  async updateOrgSettings(patch: Record<string, unknown>) {
    Object.assign(state().settings, patch);
  }
  async updateOrg(patch: OrgPatch) {
    const s = state();
    const { defaultCheckInTime, defaultCheckOutTime, ...rest } = patch;
    for (const [k, v] of Object.entries(rest)) if (v !== undefined) (s.org as unknown as Record<string, unknown>)[k] = v;
    if (defaultCheckInTime !== undefined) s.settings.default_check_in_time = defaultCheckInTime;
    if (defaultCheckOutTime !== undefined) s.settings.default_check_out_time = defaultCheckOutTime;
    return clone({ ...s.org, settings: s.settings });
  }
  async updateProfile(patch: { name?: string; phone?: string }) {
    const s = state();
    const me = s.team.find((m) => m.id === DEMO_SELF_ID);
    if (patch.name !== undefined) {
      s.userName = patch.name;
      if (me) me.name = patch.name;
    }
    if (patch.phone !== undefined && me) me.phone = patch.phone;
  }

  private actor = { id: DEMO_SELF_ID, role: "owner" };
  async listTeam() {
    return clone(state().team);
  }
  async listInvitations() {
    const now = Date.now();
    return clone(state().invitations.map((i) => ({ ...i, expired: +i.expiresAt < now })));
  }
  async createInvitation(email: string, role: OrgRoleId) {
    const s = state();
    assertCanInvite(this.actor, email, role, s.team, s.invitations);
    const inv: Invitation = { id: id("inv"), email: normalizeEmail(email), roleId: role, token: `demo-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`, createdAt: new Date(), expiresAt: addDays(new Date(), INVITE_DAYS), expired: false };
    s.invitations.push(inv);
    return clone(inv);
  }
  async renewInvitation(invId: string) {
    const inv = state().invitations.find((i) => i.id === invId);
    if (!inv) throw new Error("Fant ikke invitasjonen");
    inv.expiresAt = addDays(new Date(), INVITE_DAYS);
    inv.expired = false;
    return clone(inv);
  }
  async revokeInvitation(invId: string) {
    const s = state();
    s.invitations = s.invitations.filter((i) => i.id !== invId);
  }
  async updateMemberRole(userId: string, role: OrgRoleId) {
    const s = state();
    assertCanChangeRole(this.actor, userId, role, s.team);
    const m = s.team.find((x) => x.id === userId)!;
    m.roleId = role;
    m.role = ROLE_LABEL[role];
  }
  async removeMember(userId: string) {
    const s = state();
    assertCanRemove(this.actor, userId, s.team);
    s.team = s.team.filter((m) => m.id !== userId);
  }
}

export class DemoPublicRepo implements PublicRepo {
  mode = "demo" as const;
  private repo = new DemoRepo();
  async getOrg(slug: string) {
    return slug === "nordichosts" ? clone({ ...state().org, settings: state().settings }) : null;
  }
  async getPublicListings(slug: string) {
    if (slug !== "nordichosts") return [];
    return (await this.repo.listProperties()).filter((p) => p.status === "aktiv").map((property) => ({ property, organizationId: "demo", orgName: state().org.name }));
  }
  async getPublicListing(slug: string, propertyId: string) {
    return (await this.getPublicListings(slug)).find((l) => l.property.id === propertyId) ?? null;
  }
  busyNights(propertyId: string, from: Date, to: Date) {
    return this.repo.busyNights(propertyId, from, to);
  }
  async getNightlyPrices(propertyId: string, from: Date, to: Date) {
    const cal = (await this.repo.getCalendar(from, to, propertyId))[propertyId] ?? {};
    const p = state().properties.find((x) => x.id === propertyId);
    return Object.entries(cal).map(([date, o]) => ({ date, price: o.price ?? 0, minStay: o.minStay ?? p?.minNights ?? 1, closed: !!o.closed }));
  }
  quote(propertyId: string, checkIn: Date | string, checkOut: Date | string, guests?: number) {
    return this.repo.quote(propertyId, checkIn, checkOut, guests);
  }
  async createBooking(slug: string, input: CreateBookingInput) {
    if (slug !== "nordichosts") throw new Error("Ukjent organisasjon");
    return this.repo.createBooking({ channel: "direct", source: "website", ...input });
  }
  updateBooking(bid: string, patch: BookingPatch) {
    return this.repo.updateBooking(bid, patch);
  }
  cancelBooking(bid: string, reason?: string) {
    return this.repo.cancelBooking(bid, reason);
  }
  async getBookingByCode(code: string) {
    const b = state().bookings.find((x) => x.code === code);
    return b ? clone(b) : null;
  }
}
