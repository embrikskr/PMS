import { describe, expect, it } from "vitest";
import { addDaysISO, easterSunday, isoWeek } from "./dates";
import { findGaps, localizeReasons, priceNights } from "./engine";
import { AI_PRICING_TASK, nightTable, type AiPricingContext } from "./ai-context";
import { holidaysOn, knownPeriods, norwegianPublicHolidays, publicHolidayOn, schoolHolidayOn } from "./holidays";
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
      rules: rules({ lastMinute: { days: 0, discountPct: 0 }, minStay: { enabled: false, highSeasonNights: 3, highSeasonIndex: 1.25, weekendNights: 2, lastMinuteDays: 0, lastMinuteNights: 1 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 } }),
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

describe("helligdager og skoleferier", () => {
  it("beregner norske helligdager fra påskedag", () => {
    const h = Object.fromEntries(norwegianPublicHolidays(2027).map((x) => [x.name, x.date]));
    expect(h["Skjærtorsdag"]).toBe("2027-03-25");
    expect(h["Langfredag"]).toBe("2027-03-26");
    expect(h["2. påskedag"]).toBe("2027-03-29");
    expect(h["Kristi himmelfartsdag"]).toBe("2027-05-06");
    expect(h["2. pinsedag"]).toBe("2027-05-17");
    expect(h["1. juledag"]).toBe("2027-12-25");
    expect(norwegianPublicHolidays(2027)).toHaveLength(12);
    expect(publicHolidayOn("2026-05-17")).toBe("17. mai");
    expect(publicHolidayOn("2026-05-18")).toBeNull();
  });

  it("kjenner de vanlige skoleferiene", () => {
    expect(schoolHolidayOn("2027-02-23")).toBe("Vinterferie"); // uke 8
    expect(schoolHolidayOn("2027-03-24")).toBe("Påskeferie");
    expect(schoolHolidayOn("2027-07-10")).toBe("Sommerferie");
    expect(schoolHolidayOn("2027-10-06")).toBe("Høstferie"); // uke 40
    expect(schoolHolidayOn("2026-12-28")).toBe("Juleferie");
    expect(schoolHolidayOn("2027-11-10")).toBeNull();
  });

  it("slår sammen dager til perioder og merker dem som helligdag eller skoleferie", () => {
    const periods = knownPeriods("2026-12-12", 40);
    expect(periods.find((p) => p.name === "Juleferie")).toMatchObject({ kind: "skoleferie", from: "2026-12-21", to: "2027-01-02" });
    expect(periods.filter((p) => p.kind === "helligdag").map((p) => p.name)).toEqual(["1. juledag", "2. juledag", "1. nyttårsdag"]);
    expect(periods.every((p) => p.kind === "helligdag" || p.kind === "skoleferie")).toBe(true);
  });

  it("begrunnelsen merker høytid som helligdag/skoleferie, aldri som arrangement", () => {
    const out = priceNights({
      today: "2027-05-14",
      days: 4,
      basePrice: 1000,
      propertyType: "apartment",
      currentPrices: {},
      bookedNights: new Set(),
      rules: rules({ lastMinute: { days: 0, discountPct: 0 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 }, maxChangePct: 100 }),
    });
    const may16 = out.find((n) => n.date === "2027-05-16")!;
    expect(may16.reasons.join()).toContain("(helligdag)");
    expect(out.flatMap((n) => n.reasons).join().toLowerCase()).not.toContain("arrangement");
  });
});

describe("vertens egne arrangementer", () => {
  const input = {
    today: "2026-03-02",
    days: 7,
    basePrice: 1000,
    propertyType: "apartment",
    currentPrices: {},
    bookedNights: new Set<string>(),
    rules: rules({ lastMinute: { days: 0, discountPct: 0 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 }, weekendUpliftPct: 0, maxChangePct: 100 }),
  };

  it("uten arrangementer fra verten finnes det ingen arrangementer i prisingen", () => {
    const out = priceNights({ ...input, rules: { ...input.rules, minStay: { ...input.rules.minStay, enabled: false } } });
    expect(out.every((n) => n.price === 1000)).toBe(true);
    expect(out.flatMap((n) => n.reasons)).toEqual(Array(7).fill("Grunnpris"));
  });

  it("justerer bare datoene verten har lagt inn, og største justering vinner ved overlapp", () => {
    const out = priceNights({
      ...input,
      events: [
        { name: "Messe", from: "2026-03-03", to: "2026-03-04", adjustPct: 20 },
        { name: "Konsert", from: "2026-03-04", to: "2026-03-04", adjustPct: 40 },
      ],
    });
    expect(out.find((n) => n.date === "2026-03-02")!.price).toBe(1000);
    expect(out.find((n) => n.date === "2026-03-03")!.price).toBe(1200);
    expect(out.find((n) => n.date === "2026-03-04")!.price).toBe(1400);
    expect(out.find((n) => n.date === "2026-03-04")!.reasons).toEqual(["Konsert (eget arrangement) +40 %"]);
    expect(out.find((n) => n.date === "2026-03-05")!.price).toBe(1000);
  });
});

describe("det som sendes til AI-en", () => {
  it("inneholder bare egne data, faste datoer og hentede områdedata, ingen konkurrenttall", () => {
    const nights = priceNights({
      today: "2026-12-23",
      days: 4,
      basePrice: 1000,
      propertyType: "cabin",
      currentPrices: {},
      bookedNights: new Set(),
      rules: rules({}),
      events: [{ name: "Romjulskonsert", from: "2026-12-26", to: "2026-12-26", adjustPct: 10 }],
    });
    const table = nightTable(nights);
    expect(table).toContain("2026-12-25 fre");
    expect(table).toContain("[1. juledag, Juleferie]");
    expect(table).toContain("Romjulskonsert (eget arrangement)");
    for (const word of ["konkurrent", "marked", "comps", "snitt"]) expect(table.toLowerCase()).not.toContain(word);

    // Oppdraget sier fra at konkurrentpriser ikke finnes, og at arrangementer bare kommer fra listen.
    expect(AI_PRICING_TASK).toContain("Du har ikke priser eller belegg for andre korttidsutleiere");
    expect(AI_PRICING_TASK).toContain("arrangementer som ikke står i dataene");

    const ctx: AiPricingContext = { propertyName: "Hytta", currency: "NOK", occupancyPct: 40, bookingPace: { last30: 2, previous30: 1 }, hostEvents: [] };
    expect(Object.keys(ctx).some((k) => /comp|market|competitor/i.test(k))).toBe(false);

    // Arrangementer fra Ticketmaster står på riktig natt.
    const withEvents = nightTable(nights, [{ date: "2026-12-26", name: "Stor konsert", venue: "Arena", city: null, url: null, segment: "Music" }]);
    expect(withEvents).toMatch(/2026-12-26 .*arrangement: Stor konsert @ Arena/);
  });
});

describe("begrunnelser på dashbordspråket", () => {
  const input = {
    today: "2027-05-14",
    days: 4,
    basePrice: 1000,
    propertyType: "apartment",
    currentPrices: {},
    bookedNights: new Set<string>(),
    events: [{ name: "Konsert", from: "2027-05-15", to: "2027-05-15", adjustPct: 20 }],
    rules: rules({ lastMinute: { days: 0, discountPct: 0 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 }, maxChangePct: 100 }),
  };

  it("gir samme priser og like mange begrunnelser på alle språk", () => {
    const nb = priceNights(input);
    expect(priceNights(input, "nb")).toEqual(nb);
    for (const l of ["sv", "da", "fi", "en"] as const) {
      const out = priceNights(input, l);
      expect(out.map((n) => [n.date, n.price, n.minStay, n.reasons.length])).toEqual(nb.map((n) => [n.date, n.price, n.minStay, n.reasons.length]));
    }
    const en = priceNights(input, "en").find((n) => n.date === "2027-05-16")!;
    expect(en.reasons.join()).toContain("(public holiday)");
    expect(priceNights(input, "sv").find((n) => n.date === "2027-05-15")!.reasons.join()).toContain("Konsert (eget evenemang)");
  });

  it("oversetter regelbegrunnelsene i etterkant og beholder det AI har lagt til", () => {
    const nb = priceNights(input).map((n) => ({ ...n, reasons: [...n.reasons, "AI: lav bookingtakt"] }));
    const en = localizeReasons(nb, input, "en");
    expect(en.map((n) => n.price)).toEqual(nb.map((n) => n.price));
    for (const n of en) expect(n.reasons.at(-1)).toBe("AI: lav bookingtakt");
    expect(en.find((n) => n.date === "2027-05-16")!.reasons[0]).toMatch(/^Weekend|17 May/);
    expect(localizeReasons(nb, input, "nb")).toBe(nb);
  });

  it("det AI-en får er norsk uansett dashbordspråk", () => {
    expect(nightTable(priceNights(input))).toContain("17. mai");
    expect(publicHolidayOn("2027-05-17")).toBe("17. mai");
  });

  it("helligdager og skoleferier får navn på valgt språk, med samme datoer", () => {
    const nb = knownPeriods("2026-12-12", 40);
    const fi = knownPeriods("2026-12-12", 40, "fi");
    expect(fi.map((p) => [p.kind, p.from, p.to])).toEqual(nb.map((p) => [p.kind, p.from, p.to]));
    expect(fi.find((p) => p.kind === "skoleferie")!.name).toBe("Joululoma");
    expect(schoolHolidayOn("2027-02-23", "sv")).toBe("Sportlov");
    expect(publicHolidayOn("2026-12-26", "en")).toBe("Boxing Day");
  });
});
