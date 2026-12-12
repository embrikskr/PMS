import { describe, expect, it } from "vitest";
import { addDaysISO, easterSunday, isoWeek } from "./dates";
import { findGaps, priceNights } from "./engine";
import { holidaysOn } from "./holidays";
import { PricingRules, isSmallChange } from "./settings";

const rules = (over: Record<string, unknown> = {}) => PricingRules.parse(over);

describe("datoer og høytider", () => {
  it("regner ut påskedag", () => {
    expect(easterSunday(2026)).toBe("2026-04-05");
    expect(easterSunday(2027)).toBe("2027-03-28");
  });
  it("ISO-uker", () => {
    expect(isoWeek("2026-01-01")).toBe(1);
    expect(isoWeek("2026-07-15")).toBe(29);
  });
  it("finner nordiske høytider", () => {
    expect(holidaysOn("2026-04-02")).toContain("easter");
    expect(holidaysOn("2026-05-16")).toContain("may17");
    expect(holidaysOn("2026-12-31")).toContain("newYear");
    expect(holidaysOn("2026-07-15")).toContain("summerHoliday");
    expect(holidaysOn("2026-03-10")).toEqual([]);
  });
});

describe("prismotor", () => {
  const base = {
    today: "2026-03-02", // mandag
    days: 14,
    basePrice: 1000,
    propertyType: "apartment",
    currentPrices: {},
    bookedNights: new Set<string>(),
  };

  it("legger på helgetillegg og hopper over opptatte netter", () => {
    const out = priceNights({
      ...base,
      rules: rules({ lastMinute: { days: 0, discountPct: 0 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 } }),
      bookedNights: new Set(["2026-03-03"]),
    });
    expect(out.find((n) => n.date === "2026-03-03")).toBeUndefined();
    expect(out.find((n) => n.date === "2026-03-02")!.price).toBe(1000);
    expect(out.find((n) => n.date === "2026-03-06")!.price).toBe(1150); // fredag +15 %
  });

  it("gir rabatt siste liten og respekterer minstepris", () => {
    const out = priceNights({
      ...base,
      minPrice: 950,
      rules: rules({ lastMinute: { days: 3, discountPct: 30 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 } }),
    });
    const monday = out.find((n) => n.date === "2026-03-02")!;
    expect(monday.price).toBe(950);
    expect(monday.reasons).toContain("Begrenset av minstepris");
  });

  it("finner hull mellom bookinger og senker minimum netter", () => {
    const booked = new Set(["2026-03-02", "2026-03-03", "2026-03-06", "2026-03-07"]);
    expect(findGaps(booked, "2026-03-02", 10)).toEqual([{ start: "2026-03-04", length: 2 }]);
    const out = priceNights({
      ...base,
      bookedNights: booked,
      defaultMinStay: 3,
      rules: rules({ lastMinute: { days: 0, discountPct: 0 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 } }),
    });
    const gap = out.find((n) => n.date === "2026-03-04")!;
    expect(gap.minStay).toBe(2);
    expect(gap.price).toBe(900);
  });

  it("høyt belegg løfter prisen", () => {
    const booked = new Set(Array.from({ length: 27 }, (_, i) => addDaysISO("2026-03-05", i)));
    const out = priceNights({
      ...base,
      bookedNights: booked,
      rules: rules({ lastMinute: { days: 0, discountPct: 0 }, orphanGaps: { enabled: false, maxGapNights: 1, discountPct: 0 } }),
    });
    expect(out.find((n) => n.date === "2026-03-02")!.price).toBeGreaterThan(1000);
  });

  it("hytte i påsken koster mer enn by", () => {
    const easter = { ...base, today: "2026-03-30", days: 3, rules: rules({ lastMinute: { days: 0, discountPct: 0 } }) };
    const cabin = priceNights({ ...easter, propertyType: "cabin" })[0];
    const city = priceNights({ ...easter, propertyType: "apartment" })[0];
    expect(cabin.price).toBeGreaterThan(city.price);
  });
});

describe("maks endring", () => {
  it("begrenser hopp fra nåpris", () => {
    const out = priceNights({
      today: "2026-03-02",
      days: 1,
      basePrice: 1000,
      currentPrices: { "2026-03-02": 2000 },
      bookedNights: new Set(),
      rules: PricingRules.parse({ lastMinute: { days: 0, discountPct: 0 }, maxChangePct: 30 }),
    });
    expect(out[0].price).toBe(1400);
    expect(out[0].reasons.join()).toContain("±30 %");
  });
});

describe("halvautomatisk prising", () => {
  it("bruker bare små endringer selv", () => {
    expect(isSmallChange(1000, 1080)).toBe(true);
    expect(isSmallChange(1000, 900)).toBe(true);
    expect(isSmallChange(1000, 1150)).toBe(false);
    expect(isSmallChange(null, 1000)).toBe(false);
  });
});
