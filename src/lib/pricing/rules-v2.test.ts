import { describe, expect, it } from "vitest";
import { priceNights } from "./engine";
import { PricingRules } from "./settings";
import { diffOverrides, effectiveRules, overrideKeys, parseEntry, ruleSetFrom } from "./rule-sets";
import { suggestBasePrice } from "./base-price";
import { buildProfile } from "./market/area";
import { SSB_SNAPSHOT } from "./market/ssb-snapshot";

const base = { days: 14, basePrice: 1000, currentPrices: {}, bookedNights: new Set<string>(), propertyType: "apartment", defaultMinStay: 1 };

describe("anbefalt minimum netter", () => {
  const rules = PricingRules.parse({ lastMinute: { days: 0, discountPct: 0 } });

  it("krever to netter i helgen og slipper kravet nær ankomst", () => {
    const out = priceNights({ ...base, today: "2027-03-01", rules });
    const fri = out.find((n) => n.date === "2027-03-05")!;
    expect(fri.minStay).toBe(2);
    expect(fri.reasons.at(-1)).toBe("Min. 2 netter (helg)");
    expect(out.find((n) => n.date === "2027-03-03")!.minStay).toBeUndefined();
    // Fredag om to dager: siste liten, ett døgn holder.
    const soon = priceNights({ ...base, defaultMinStay: 3, today: "2027-03-03", rules })[0];
    expect(soon.minStay).toBe(1);
  });

  const noLast = PricingRules.parse({ lastMinute: { days: 0, discountPct: 0 }, minStay: { enabled: true, highSeasonNights: 3, highSeasonIndex: 1.25, weekendNights: 2, lastMinuteDays: 0, lastMinuteNights: 1 } });

  it("høysesong krever flere netter, og foreslår ikke det som allerede står i kalenderen", () => {
    const easter = priceNights({ ...base, propertyType: "cabin", today: "2027-03-24", days: 1, rules: noLast })[0];
    expect(easter.minStay).toBe(3);
    expect(easter.reasons.at(-1)).toContain("høysesong");
    const already = priceNights({ ...base, propertyType: "cabin", today: "2027-03-24", days: 1, rules: noLast, currentMinStays: { "2027-03-24": 3 } })[0];
    expect(already.minStay).toBeUndefined();
  });

  it("hull mellom bookinger får minimum lik hullet", () => {
    const booked = new Set(["2027-03-08", "2027-03-11"]);
    const out = priceNights({ ...base, defaultMinStay: 3, today: "2027-03-08", bookedNights: booked, rules: noLast });
    expect(out.find((n) => n.date === "2027-03-09")!.minStay).toBe(2);
  });
});

describe("felles regelsett med unntak", () => {
  const own = { minPrice: 900, maxPrice: null, useAi: true, rules: PricingRules.parse({ basePrice: 1500, weekendUpliftPct: 20 }) };
  const set = ruleSetFrom("fjell", "Fjellhytter", own);

  it("regelsettet tar ikke med grunnprisen", () => {
    expect(set.rules.basePrice).toBeUndefined();
    expect(set.minPrice).toBeNull();
  });

  it("unntak overstyrer bare feltene som avviker", () => {
    const mine = { ...own, rules: { ...own.rules, basePrice: 2000, lastMinute: { days: 5, discountPct: 20 } } };
    const o = diffOverrides(set, mine);
    expect(Object.keys(o.rules).sort()).toEqual(["basePrice", "lastMinute"]);
    expect([...overrideKeys(o)]).toEqual(["lastMinute"]);
    const eff = effectiveRules({ setId: "fjell", overrides: o }, [set], own);
    expect(eff.rules.basePrice).toBe(2000);
    expect(eff.rules.lastMinute.discountPct).toBe(20);
    expect(eff.rules.weekendUpliftPct).toBe(20);
    // Endres settet, følger feltene uten unntak med.
    const changed = { ...set, rules: { ...set.rules, weekendUpliftPct: 30 } };
    expect(effectiveRules({ setId: "fjell", overrides: o }, [changed], own).rules.weekendUpliftPct).toBe(30);
  });

  it("leser begge typer oppføringer og avviser ukjente regler", () => {
    expect(parseEntry(own)).not.toBeNull();
    expect(parseEntry({ setId: "fjell", overrides: { rules: { weekendUpliftPct: 10 } } })).not.toBeNull();
    expect(parseEntry({ setId: "fjell", overrides: { rules: { hack: 1 } } })).toBeNull();
    // Mangler settet, brukes eiendommens standard.
    expect(effectiveRules({ setId: "borte", overrides: { rules: {} } }, [set], own)).toBe(own);
  });
});

describe("hjelp med grunnpris", () => {
  it("trekker ut sesongen og justerer for belegg", () => {
    const area = { months: buildProfile(SSB_SNAPSHOT.regions["34105"]).months, enabled: true, strengthPct: 50, maxAdjustPct: 25 };
    const stays = [
      { checkIn: "2026-02-10", checkOut: "2026-02-17", accommodation: 7 * 6000 }, // høysesong
      { checkIn: "2026-07-01", checkOut: "2026-07-15", accommodation: 14 * 3000 }, // lavsesong
    ];
    const h = suggestBasePrice({ today: "2026-12-14", stays, targetOccupancyPct: 65, area });
    expect(h.nights).toBe(21);
    expect(h.adr).toBe(4000);
    expect(h.neutralAdr!).toBeLessThan(4000 * 1.1);
    expect(h.suggested).not.toBeNull();
    expect(h.hotelAvg).toBeGreaterThan(1000);
  });

  it("gir ikke forslag med for få netter", () => {
    const h = suggestBasePrice({ today: "2026-12-14", stays: [{ checkIn: "2026-11-01", checkOut: "2026-11-03", accommodation: 4000 }], targetOccupancyPct: 65 });
    expect(h.suggested).toBeNull();
    expect(h.nights).toBe(2);
  });
});
