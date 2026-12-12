"use client";
/**
 * Klientside-tilgang til dataene layouten hentet (Snapshot). Sidene bruker
 * useData() i stedet for å importere demodata direkte.
 */
import { createContext, useContext, useMemo } from "react";
import { differenceInCalendarDays, format, startOfDay } from "date-fns";
import type { Snapshot } from "@/lib/data/types";
import type { Booking, Conversation, Guest, Property } from "./types";
import { createStats } from "./stats";
import { monthlyRevenue as demoMonthly } from "./data";

const UNKNOWN_GUEST: Guest = { id: "", name: "Ukjent gjest", email: "", phone: "", country: "", flag: "🏳️", language: "nb", avatar: "#8a94a6", stays: 0, totalSpent: 0, tags: [] };
const BLOCK_GUEST: Guest = { ...UNKNOWN_GUEST, name: "Blokkert" };

function build(s: Snapshot) {
  const today = startOfDay(new Date());
  const activeBookings = s.bookings.filter((b) => b.status !== "avbestilt");
  const propById = new Map(s.properties.map((p) => [p.id, p]));
  const guestById = new Map(s.guests.map((g) => [g.id, g]));
  const bookingById = new Map(s.bookings.map((b) => [b.id, b]));
  const fallbackProperty: Property = s.properties[0] ?? ({ id: "", name: "Ukjent eiendom", nickname: "Ukjent", images: [], channels: [] } as unknown as Property);
  const stats = createStats({ properties: s.properties, activeBookings, today, monthlyRevenue: s.mode === "demo" ? demoMonthly : undefined });

  const getProperty = (id: string) => propById.get(id) ?? fallbackProperty;
  const getGuest = (id: string) => guestById.get(id) ?? UNKNOWN_GUEST;
  const guestFor = (b: Booking) => (b.kind && b.kind !== "reservation" && !b.guestId ? { ...BLOCK_GUEST, name: b.kind === "owner_stay" ? "Eieropphold" : "Blokkert" } : getGuest(b.guestId));

  const stubBooking = (propertyId?: string): Booking => ({
    id: "",
    code: "",
    propertyId: propertyId ?? fallbackProperty.id,
    guestId: "",
    channel: "direct",
    checkIn: today,
    checkOut: today,
    nights: 0,
    adults: 0,
    children: 0,
    status: "forespørsel",
    accommodation: 0,
    cleaningFee: 0,
    channelFee: 0,
    taxes: 0,
    total: 0,
    paid: 0,
    createdAt: today,
  });
  /** Bookingen til en samtale, eller en tom forespørsel hvis samtalen ikke har booking ennå. */
  const conversationBooking = (c: Conversation) => bookingById.get(c.bookingId) ?? stubBooking(c.propertyId);

  /** Pris for natten fra kalenderen (inkl. overstyringer), ellers grunnpris. */
  const nightlyRate = (p: Property, d: Date) => {
    const o = s.calendar[p.id]?.[format(d, "yyyy-MM-dd")];
    if (o?.price !== undefined) return o.price;
    return (d.getDay() === 5 || d.getDay() === 6) && p.weekendRate ? p.weekendRate : p.baseRate;
  };
  const calendarDay = (propertyId: string, d: Date) => s.calendar[propertyId]?.[format(d, "yyyy-MM-dd")];

  return {
    ...s,
    today,
    activeBookings,
    getProperty,
    getGuest,
    guestFor,
    getBooking: (id: string) => bookingById.get(id),
    conversationBooking,
    arrivalsOn: (d: Date) => activeBookings.filter((b) => differenceInCalendarDays(b.checkIn, d) === 0),
    departuresOn: (d: Date) => activeBookings.filter((b) => differenceInCalendarDays(b.checkOut, d) === 0),
    nightlyRate,
    calendarDay,
    ...stats,
  };
}

export type DataContext = ReturnType<typeof build>;

const Ctx = createContext<DataContext | null>(null);

export function DataProvider({ snapshot, children }: { snapshot: Snapshot; children: React.ReactNode }) {
  const value = useMemo(() => build(snapshot), [snapshot]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData() må brukes inne i DataProvider");
  return v;
}
