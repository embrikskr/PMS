import { addDays, format } from "date-fns";
import { describe, expect, it } from "vitest";
import { DemoRepo } from "./demo";
import { buildQuote, NOT_AVAILABLE } from "./pricing";
import type { Booking, Property } from "./types";

const day = (n: number) => format(addDays(new Date(), n), "yyyy-MM-dd");

const prop = {
  id: "x",
  name: "Testhytta",
  baseRate: 1000,
  weekendRate: 1500,
  cleaningFee: 500,
  maxGuests: 4,
  minNights: 2,
} as Property;

describe("buildQuote", () => {
  it("summerer netter, helgepris, kalenderoverstyring og vask", () => {
    const fri = (() => {
      let d = addDays(new Date(), 30);
      while (d.getDay() !== 5) d = addDays(d, 1);
      return d;
    })();
    const sun = format(addDays(fri, 2), "yyyy-MM-dd");
    const q = buildQuote({ property: prop, checkIn: fri, checkOut: sun, bookings: [], calendar: {} });
    expect(q.nights).toBe(2);
    expect(q.accommodation).toBe(3000);
    expect(q.total).toBe(3500);
    expect(q.available).toBe(true);

    const q2 = buildQuote({ property: prop, checkIn: fri, checkOut: sun, bookings: [], calendar: { x: { [format(fri, "yyyy-MM-dd")]: { price: 2000 } } } });
    expect(q2.accommodation).toBe(3500);
  });

  it("stopper overlappende bookinger og stengte dager, og sjekker minimum netter", () => {
    const b = { id: "b1", propertyId: "x", checkIn: addDays(new Date(new Date().setHours(0, 0, 0, 0)), 10), checkOut: addDays(new Date(new Date().setHours(0, 0, 0, 0)), 13), status: "bekreftet" } as Booking;
    expect(buildQuote({ property: prop, checkIn: day(12), checkOut: day(15), bookings: [b], calendar: {} }).reason).toBe(NOT_AVAILABLE);
    expect(buildQuote({ property: prop, checkIn: day(13), checkOut: day(15), bookings: [b], calendar: {} }).available).toBe(true);
    expect(buildQuote({ property: prop, checkIn: day(20), checkOut: day(22), bookings: [], calendar: { x: { [day(21)]: { closed: true } } } }).reason).toBe(NOT_AVAILABLE);
    expect(buildQuote({ property: prop, checkIn: day(20), checkOut: day(21), bookings: [], calendar: {} }).reason).toMatch(/Minimum 2/);
    expect(buildQuote({ property: prop, checkIn: day(20), checkOut: day(22), guests: 6, bookings: [], calendar: {} }).reason).toMatch(/Maks 4/);
  });
});

describe("DemoRepo", () => {
  it("lager booking, vask og samtale, og stopper dobbeltbooking", async () => {
    const repo = new DemoRepo();
    const [p] = await repo.listProperties();
    // Finn første ledige uke
    let start = 200;
    while (!(await repo.quote(p.id, day(start), day(start + 4), 2)).available) start += 5;
    const { id, booking } = await repo.createBooking({ propertyId: p.id, checkIn: day(start), checkOut: day(start + 4), adults: 2, guest: { name: "Kari Test", email: "kari@test.no" } });
    expect(booking.nights).toBe(4);
    expect(booking.total).toBeGreaterThan(0);
    expect((await repo.listTasks()).some((t) => t.bookingId === id && t.type === "Vask")).toBe(true);
    expect((await repo.listConversations()).some((c) => c.bookingId === id)).toBe(true);
    await expect(repo.createBooking({ propertyId: p.id, checkIn: day(start + 1), checkOut: day(start + 3), adults: 2, guest: { name: "Ola" } })).rejects.toThrow(NOT_AVAILABLE);

    await repo.cancelBooking(id);
    expect((await repo.quote(p.id, day(start), day(start + 4), 2)).available).toBe(true);
    expect((await repo.listTasks()).some((t) => t.bookingId === id)).toBe(false);
  });

  it("lagrer kalenderpriser og stengte dager", async () => {
    const repo = new DemoRepo();
    const [p] = await repo.listProperties();
    await repo.setCalendar(p.id, [day(300)], { price: 4321, closed: true });
    const cal = await repo.getCalendar(addDays(new Date(), 299), addDays(new Date(), 302), p.id);
    expect(cal[p.id][day(300)]).toMatchObject({ price: 4321, closed: true });
    expect(await repo.busyNights(p.id, addDays(new Date(), 299), addDays(new Date(), 302))).toContain(day(300));
    await repo.setCalendar(p.id, [day(300)], null);
    expect(await repo.busyNights(p.id, addDays(new Date(), 299), addDays(new Date(), 302))).not.toContain(day(300));
  });
});

describe("forespørsel med hold", () => {
  it("holder datoene mens gjesten betaler, og slipper dem ved avbestilling", async () => {
    const repo = new DemoRepo();
    const [, p] = await repo.listProperties();
    let start = 260;
    while (!(await repo.quote(p.id, day(start), day(start + 4), 2)).available) start += 5;
    const { id } = await repo.createBooking({ propertyId: p.id, checkIn: day(start), checkOut: day(start + 4), adults: 2, status: "forespørsel", source: "website", guest: { name: "Betaler" } });
    expect((await repo.quote(p.id, day(start), day(start + 4), 2)).reason).toBe(NOT_AVAILABLE);
    await repo.cancelBooking(id);
    expect((await repo.quote(p.id, day(start), day(start + 4), 2)).available).toBe(true);
  });

  it("en ren forespørsel uten hold blokkerer ikke", () => {
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    const b = { id: "i", propertyId: "x", checkIn: addDays(today, 40), checkOut: addDays(today, 43), status: "forespørsel" } as Booking;
    expect(buildQuote({ property: prop, checkIn: day(40), checkOut: day(43), bookings: [b], calendar: {} }).available).toBe(true);
    expect(buildQuote({ property: prop, checkIn: day(40), checkOut: day(43), bookings: [{ ...b, hold: true }], calendar: {} }).reason).toBe(NOT_AVAILABLE);
  });
});
