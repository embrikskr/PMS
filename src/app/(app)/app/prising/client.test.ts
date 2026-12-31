import { addDays, startOfDay } from "date-fns";
import { describe, expect, it } from "vitest";
import type { Booking, Property } from "@/lib/app/types";
import { bookingPace, buildPreviewBody } from "./client";

const today = startOfDay(new Date(2026, 11, 12));
const p = { id: "a", name: "Hytta", type: "Hytte", city: "Trysil", baseRate: 2000, weekendRate: 2400, minRate: 1200, minNights: 2 } as unknown as Property;
const b = (over: Partial<Booking>) => ({ id: "x", propertyId: "a", status: "bekreftet", createdAt: addDays(today, -5), ...over }) as Booking;

describe("forespørselen til prismotoren", () => {
  it("sender bare egne data: ingen konkurrentsnitt, markedstall eller oppdiktede arrangementer", () => {
    const body = buildPreviewBody({
      property: p,
      today,
      days: 7,
      nightlyRate: () => 2000,
      isBooked: (_id, day) => day.getTime() === addDays(today, 2).getTime(),
      events: [
        { name: "Skirenn", from: "2026-12-14", to: "2026-12-15", adjustPct: 25, propertyId: "a" },
        { name: "Annet sted", from: "2026-12-14", to: "2026-12-15", adjustPct: 50, propertyId: "b" },
        { name: "Alle", from: "2026-12-16", to: "2026-12-16", adjustPct: 10, propertyId: null },
      ],
      bookings: [b({}), b({ id: "y", createdAt: addDays(today, -40) }), b({ id: "z", kind: "block" })],
    });
    expect(Object.keys(body).sort()).toEqual(
      ["basePrice", "bedrooms", "bookedNights", "bookingPace", "city", "country", "currency", "currentMinStays", "currentPrices", "days", "defaultMinStay", "events", "lockedNights", "maxGuests", "maxPrice", "minPrice", "propertyName", "propertyType", "rules", "useAi", "withEvents"].sort(),
    );
    expect(JSON.stringify(body).toLowerCase()).not.toMatch(/comps|konkurrent|marked/);
    expect(body.events.map((e) => e.name)).toEqual(["Skirenn", "Alle"]);
    expect(body.bookedNights).toEqual(["2026-12-14"]);
    expect(body.bookingPace).toEqual({ last30: 1, previous30: 1 });
    expect(body.rules).toEqual({ weekendUpliftPct: 20 });
  });

  it("bookingtakt teller bare ekte bookinger for eiendommen", () => {
    const list = [b({}), b({ id: "2", status: "avbestilt" }), b({ id: "3", propertyId: "b" }), b({ id: "4", createdAt: addDays(today, -90) })];
    expect(bookingPace(list, "a", today)).toEqual({ last30: 1, previous30: 0 });
  });
});
