import { describe, expect, it } from "vitest";
import { areaDemandFrom, buildProfile, demandIndexOn, type AreaData } from "./area";
import { regionFor } from "./regions";
import { parseJsonStat } from "./ssb";
import { mapEvents } from "./ticketmaster";
import { SSB_SNAPSHOT } from "./ssb-snapshot";
import { priceNights } from "../engine";
import { PricingRules } from "../settings";

describe("SSB-regioner", () => {
  it("finner regionen ut fra stedet, og valgt region vinner", () => {
    expect(regionFor({ city: "Trysil", country: "Norge" })).toBe("34105");
    expect(regionFor({ city: "Reine", country: "Norge" })).toBe("18105");
    expect(regionFor({ city: "Øyer", country: "Norge" })).toBe("34102");
    expect(regionFor({ city: "Stockholm", country: "Sverige" })).toBeNull();
    expect(regionFor({ city: "Ukjentby", country: "Norge" })).toBeNull();
    expect(regionFor({ city: "Ukjentby", country: "Norge", override: "33104" })).toBe("33104");
  });
});

describe("SSB-data", () => {
  it("leser json-stat2", () => {
    const js = {
      id: ["Region", "ContentsCode", "Tid"],
      size: [1, 2, 2],
      value: [80, 50, 2000, 1500],
      dimension: {
        Region: { category: { index: { "34105": 0 } } },
        ContentsCode: { category: { index: { KapasitetRom: 0, PrisRom: 1 } } },
        Tid: { category: { index: { "2026M02": 0, "2026M03": 1 } } },
      },
    };
    expect(parseJsonStat(js)).toEqual([
      { period: "2026M02", occupancyPct: 80, pricePerRoom: 2000 },
      { period: "2026M03", occupancyPct: 50, pricePerRoom: 1500 },
    ]);
  });

  it("lager månedsprofil med høysesong for Trysil om vinteren", () => {
    const p = buildProfile(SSB_SNAPSHOT.regions["34105"]);
    const feb = p.months[1].index!;
    const jul = p.months[6].index!;
    expect(feb).toBeGreaterThan(1.5);
    expect(jul).toBeLessThan(0.8);
    expect(p.latestPeriod).toBe("2026M10");
    expect(p.trend?.periods).toBe("2026M08–2026M10");
  });

  it("glir mellom månedene i stedet for å hoppe den 1.", () => {
    const p = buildProfile(SSB_SNAPSHOT.regions["03101"]);
    const a = demandIndexOn(p.months, "2026-05-31")!;
    const b = demandIndexOn(p.months, "2026-06-01")!;
    expect(Math.abs(a - b)).toBeLessThan(0.05);
  });
});

describe("prismotoren med områdedata", () => {
  const area = (code: string): AreaData => ({
    region: { code, name: "Test" },
    source: "snapshot",
    ...buildProfile(SSB_SNAPSHOT.regions[code]),
    events: { configured: false, items: [] },
  });
  const base = { days: 1, basePrice: 1000, currentPrices: {}, bookedNights: new Set<string>(), propertyType: "cabin" };
  const rules = PricingRules.parse({ lastMinute: { days: 0, discountPct: 0 }, farOut: { days: 540, upliftPct: 0 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 }, maxChangePct: 100, weekendUpliftPct: 0, holidays: { winterBreak: 0 } });

  it("hever prisen i høysesong og senker i lavsesong, innenfor taket", () => {
    const feb = priceNights({ ...base, today: "2027-02-10", rules, area: areaDemandFrom(area("34105")) })[0];
    const jul = priceNights({ ...base, today: "2027-07-01", rules: PricingRules.parse({ ...rules, holidays: { summerHoliday: 0 } }), area: areaDemandFrom(area("34105")) })[0];
    expect(feb.price).toBe(1250);
    expect(feb.reasons.join()).toContain("Området Test: hotellbelegg");
    expect(jul.price).toBeLessThan(1000);
    expect(jul.price).toBeGreaterThanOrEqual(750);
  });

  it("vertens egen sesong går foran områdets", () => {
    const own = PricingRules.parse({ ...rules, seasons: [{ name: "Vintersesong", from: "02-01", to: "02-28", adjustPct: 10 }] });
    const n = priceNights({ ...base, today: "2027-02-10", rules: own, area: areaDemandFrom(area("34105")) })[0];
    expect(n.price).toBe(1100);
    expect(n.reasons.join()).not.toContain("Området");
  });

  it("kan slås av", () => {
    const off = PricingRules.parse({ ...rules, area: { enabled: false, strengthPct: 50, maxAdjustPct: 25 } });
    expect(priceNights({ ...base, today: "2027-02-10", rules: off, area: areaDemandFrom(area("34105")) })[0].price).toBe(1000);
  });
});

describe("Ticketmaster", () => {
  it("tar med hvert arrangement én gang per dag og sted", () => {
    const ev = { name: "Konsert", dates: { start: { localDate: "2027-01-10" } }, _embedded: { venues: [{ name: "Arena", city: { name: "Oslo" } }] }, url: "https://www.ticketmaster.no/x" };
    const out = mapEvents({ _embedded: { events: [ev, ev, { ...ev, url: "javascript:alert(1)", dates: { start: { localDate: "2027-01-11" } } }] } });
    expect(out).toHaveLength(2);
    expect(out[1].url).toBeNull();
  });
});
