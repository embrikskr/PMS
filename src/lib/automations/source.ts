/**
 * Oversetter dashboardets datatyper (src/lib/app/types, samme typer som
 * src/lib/data sitt Repo/Snapshot bruker) til motorens kontekst.
 */
import type { Booking, Conversation, Guest, Property, Task } from "@/lib/app/types";
import type { AutoBooking, AutoBookingStatus, AutoGuest, AutomationContext, AutoProperty, TaskKind } from "./types";

const STATUS: Record<Booking["status"], AutoBookingStatus> = {
  bekreftet: "confirmed",
  forespørsel: "inquiry",
  avbestilt: "cancelled",
  innsjekket: "checked_in",
  fullført: "checked_out",
};

const TASK_TYPE: Record<Task["type"], TaskKind> = {
  Vask: "cleaning",
  Vedlikehold: "maintenance",
  Inspeksjon: "inspection",
  Brøyting: "other",
  Påfyll: "restock",
  Innsjekk: "check_in",
  Annet: "other",
};

export const TASK_KIND_TO_APP: Record<TaskKind, Task["type"]> = {
  cleaning: "Vask",
  maintenance: "Vedlikehold",
  inspection: "Inspeksjon",
  check_in: "Innsjekk",
  check_out: "Vask",
  laundry: "Vask",
  restock: "Påfyll",
  other: "Annet",
};

/** Lokal kalenderdag for en Date (dagsdatoer er midnatt lokal tid i dashboardet). */
export function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const COUNTRY_TIMEZONE: Record<string, string> = {
  Sverige: "Europe/Stockholm",
  SE: "Europe/Stockholm",
  Danmark: "Europe/Copenhagen",
  DK: "Europe/Copenhagen",
  Finland: "Europe/Helsinki",
  FI: "Europe/Helsinki",
};

/**
 * Tidssonen en eiendom følger. Står eiendommen i Sverige, Danmark eller Finland, brukes landets
 * tidssone. Ellers organisasjonens tidssone (norske eiendommer og ukjent land), og til slutt Oslo.
 */
export function propertyTimezone(country: string | null | undefined, orgTimezone?: string | null): string {
  return COUNTRY_TIMEZONE[(country ?? "").trim()] ?? (orgTimezone?.trim() || "Europe/Oslo");
}

export interface AppData {
  properties: Property[];
  guests: Guest[];
  bookings: Booking[];
  conversations?: Conversation[];
  tasks?: Task[];
}

export function contextFromApp(
  data: AppData,
  opts: {
    orgId: string;
    orgName: string;
    hostName: string;
    /** Organisasjonens tidssone og valuta (OrgInfo). Uten dem: Oslo og NOK. */
    timezone?: string | null;
    currency?: string | null;
    guidebookUrls?: Record<string, string>;
    extra?: Partial<Record<string, Partial<AutoProperty>>>;
  },
): AutomationContext {
  const properties: AutoProperty[] = data.properties.map((p) => ({
    id: p.id,
    name: p.name,
    city: p.city,
    address: p.city ? `${p.city}, ${p.region}` : null,
    timezone: propertyTimezone(p.country, opts.timezone),
    checkInTime: p.checkInTime || "15:00",
    checkOutTime: p.checkOutTime || "11:00",
    wifiName: p.wifiName ?? p.nickname ?? p.name,
    wifiPassword: p.wifiPassword ?? null,
    accessInstructions: p.accessInstructions ?? null,
    parkingInfo: null,
    doorCode: null,
    cleaner: p.cleaner || null,
    owner: p.owner || null,
    guidebookUrl: opts.guidebookUrls?.[p.id] ?? null,
    ...(opts.extra?.[p.id] ?? {}),
  }));

  const guests: AutoGuest[] = data.guests.map((g) => {
    const [firstName, ...rest] = g.name.split(" ");
    return {
      id: g.id,
      firstName,
      lastName: rest.join(" ") || undefined,
      email: g.email || null,
      phone: g.phone || null,
      language: g.language || "nb",
      country: g.country || null,
      stays: g.stays,
      tags: g.tags,
    };
  });

  const bookings: AutoBooking[] = data.bookings.map((b) => ({
    id: b.id,
    code: b.code,
    propertyId: b.propertyId,
    guestId: b.guestId,
    channel: b.channel,
    status: STATUS[b.status] ?? "confirmed",
    checkIn: isoDay(b.checkIn),
    checkOut: isoDay(b.checkOut),
    nights: b.nights,
    adults: b.adults,
    children: b.children,
    total: b.total,
    paid: b.paid,
    currency: opts.currency || "NOK",
    bookedAt: b.createdAt.toISOString(),
    cancelledAt: b.status === "avbestilt" ? b.createdAt.toISOString() : null,
  }));

  const messages = (data.conversations ?? []).flatMap((c) =>
    c.messages
      .filter((m) => m.from === "guest")
      .map((m) => ({ id: m.id, bookingId: c.bookingId, conversationId: c.id, body: m.text, receivedAt: m.at.toISOString() })),
  );

  const completedTasks = (data.tasks ?? [])
    .filter((t) => t.status === "done")
    .map((t) => ({
      id: t.id,
      bookingId: t.bookingId ?? null,
      propertyId: t.propertyId,
      type: TASK_TYPE[t.type] ?? "other",
      title: t.title,
      completedAt: t.due.toISOString(),
    }));

  return { orgId: opts.orgId, orgName: opts.orgName, hostName: opts.hostName, properties, guests, bookings, messages, completedTasks };
}
