import { addDays, format, startOfDay } from "date-fns";
import { describe, expect, it } from "vitest";
import { DemoRepo } from "@/lib/data/demo";
import type { Booking, Property } from "@/lib/app/types";
import { bulkResultText, planBulk, validateBulk } from "./bulk";

const today = startOfDay(new Date());
const day = (n: number) => format(addDays(today, n), "yyyy-MM-dd");

const prop = (id: string, baseRate = 1000) => ({ id, name: id, baseRate, weekendRate: null, minRate: 500, cleaningFee: 0, maxGuests: 4 }) as unknown as Property;
const booking = (propertyId: string, from: number, to: number, over: Partial<Booking> = {}) =>
  ({ id: `${propertyId}-${from}`, propertyId, checkIn: addDays(today, from), checkOut: addDays(today, to), status: "bekreftet", ...over }) as Booking;

describe("planBulk", () => {
  const properties = [prop("a"), prop("b", 2000)];

  it("sperrer alle ledige netter på tvers av eiendommer og hopper over bookede", () => {
    const plan = planBulk({
      selection: { propertyIds: ["a", "b"], from: day(10), to: day(16) },
      action: { type: "block" },
      properties,
      bookings: [booking("a", 12, 14)],
      calendar: {},
    });
    expect(plan.applied).toBe(12);
    expect(plan.skippedBooked).toBe(2);
    expect(plan.cells.some((c) => c.propertyId === "a" && c.date === day(12))).toBe(false);
    expect(plan.cells.some((c) => c.propertyId === "a" && c.date === day(14))).toBe(true); // utsjekksdagen er ledig
    expect(plan.changes).toHaveLength(2);
    expect(plan.changes.every((c) => c.patch?.closed === true)).toBe(true);
  });

  it("avbestilte og rene forespørsler sperrer ikke, forespørsel med hold gjør det", () => {
    const sel = { propertyIds: ["a"], from: day(1), to: day(3) };
    const run = (b: Booking) => planBulk({ selection: sel, action: { type: "price", price: 1500 }, properties, bookings: [b], calendar: {} }).skippedBooked;
    expect(run(booking("a", 1, 4, { status: "avbestilt" }))).toBe(0);
    expect(run(booking("a", 1, 4, { status: "forespørsel" }))).toBe(0);
    expect(run(booking("a", 1, 4, { status: "forespørsel", hold: true }))).toBe(3);
  });

  it("justerer pris i prosent fra gjeldende pris (overstyring eller grunnpris)", () => {
    const plan = planBulk({
      selection: { propertyIds: ["a"], from: day(20), to: day(21) },
      action: { type: "adjust", percent: 15 },
      properties,
      bookings: [],
      calendar: { a: { [day(21)]: { price: 2004 } } },
    });
    expect(plan.cells.map((c) => c.patch?.price)).toEqual([1150, 2300]);
    expect(plan.changes).toHaveLength(2);
  });

  it("setter minimum netter og nullstiller", () => {
    const sel = { propertyIds: ["b"], from: day(5), to: day(5) };
    expect(planBulk({ selection: sel, action: { type: "minStay", nights: 3 }, properties, bookings: [], calendar: {} }).changes).toEqual([{ propertyId: "b", dates: [day(5)], patch: { minStay: 3 } }]);
    expect(planBulk({ selection: sel, action: { type: "reset" }, properties, bookings: [], calendar: {} }).changes[0].patch).toBeNull();
  });

  it("validerer utvalg og verdier", () => {
    const sel = { propertyIds: ["a"], from: day(5), to: day(6) };
    expect(validateBulk(sel, { type: "block" })).toBeNull();
    expect(validateBulk({ ...sel, to: day(4) }, { type: "block" })).toMatch(/Sluttdato/);
    expect(validateBulk({ ...sel, propertyIds: [] }, { type: "block" })).toMatch(/eiendom/);
    expect(validateBulk(sel, { type: "price", price: 0 })).toMatch(/pris/);
    expect(validateBulk(sel, { type: "adjust", percent: -95 })).toMatch(/Justeringen/);
    expect(validateBulk(sel, { type: "minStay", nights: 0 })).toMatch(/Minimum/);
    expect(validateBulk({ ...sel, to: day(500) }, { type: "block" })).toMatch(/Maks/);
  });

  it("lager lesbar kvittering", () => {
    expect(bulkResultText(12, 3)).toBe("12 netter oppdatert. 3 bookede netter ble hoppet over.");
    expect(bulkResultText(1, 0)).toBe("1 natt oppdatert.");
    expect(bulkResultText(0, 1)).toBe("Ingen netter ble endret. 1 booket natt ble hoppet over.");
    // Andre språk: samme tall, egen tekst.
    expect(bulkResultText(12, 3, "en")).toBe("12 nights updated. 3 booked nights were skipped.");
    expect(bulkResultText(1, 1, "sv")).toBe("1 natt uppdaterad. 1 bokad natt hoppades över.");
    expect(validateBulk({ propertyIds: [], from: "2026-01-01", to: "2026-01-02" }, { type: "block" }, "fi")).toBe("Valitse vähintään yksi kohde.");
  });
});

describe("setCalendarBulk (demo-repo)", () => {
  it("lagrer sperring, pris og minimum netter for flere eiendommer i ett kall, og slår ut på tilgjengelighet og pris", async () => {
    const repo = new DemoRepo();
    const [p1, p2] = await repo.listProperties();
    // Finn en ledig uke langt frem for begge.
    let start = 300;
    while (!((await repo.quote(p1.id, day(start), day(start + 5), 2)).available && (await repo.quote(p2.id, day(start), day(start + 5), 2)).available)) start += 7;

    await repo.setCalendarBulk([
      { propertyId: p1.id, dates: [day(start), day(start + 1)], patch: { closed: true } },
      { propertyId: p2.id, dates: [day(start), day(start + 1), day(start + 2)], patch: { price: 4321, minStay: 3 } },
    ]);

    expect(await repo.busyNights(p1.id, addDays(today, start), addDays(today, start + 3))).toEqual([day(start), day(start + 1)]);
    expect((await repo.quote(p1.id, day(start), day(start + 3), 2)).available).toBe(false);
    const q = await repo.quote(p2.id, day(start), day(start + 3), 2);
    expect(q.accommodation).toBe(4321 * 3);
    expect(q.minStay).toBeGreaterThanOrEqual(3);
    expect((await repo.quote(p2.id, day(start), day(start + 2), 2)).reason).toMatch(/Minimum 3/);
    expect((await repo.snapshot()).calendar[p1.id][day(start)].closed).toBe(true);

    // Åpne igjen og nullstill.
    await repo.setCalendarBulk([
      { propertyId: p1.id, dates: [day(start), day(start + 1)], patch: { closed: false } },
      { propertyId: p2.id, dates: [day(start), day(start + 1), day(start + 2)], patch: null },
    ]);
    expect(await repo.busyNights(p1.id, addDays(today, start), addDays(today, start + 3))).toEqual([]);
    expect((await repo.quote(p2.id, day(start), day(start + 3), 2)).accommodation).not.toBe(4321 * 3);
  });
});
