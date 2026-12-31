import { beforeEach, describe, expect, it, vi } from "vitest";
import { priceNights, type EngineInput } from "../engine";
import { PricingRules } from "../settings";
import { winterBreaks, winterBreaksOn } from "../winter-breaks";
import { MAX_AGE, getComps, metricsFilter, type CompRow, type CompStore } from "./airroi";
import { aiComps, buildComps, compGroupFor, exampleComps, type CompPoint } from "./comps";
import { skiDestinationFor, skiSeasonOn, skiStatusOn } from "./ski";

const trysil = skiDestinationFor({ city: "Trysil", country: "Norge" })!;
const group = compGroupFor(trysil, { bedrooms: 3, propertyType: "cabin" })!;
const plain = { lastMinute: { days: 0, discountPct: 0 }, farOut: { days: 540, upliftPct: 0 }, occupancy: { targetPct: 50, maxAdjustPct: 0, windowDays: 30 }, maxChangePct: 100, weekendUpliftPct: 0 };
const night = (today: string, extra: Partial<EngineInput> = {}, rules: object = {}) =>
  priceNights({ today, days: 1, basePrice: 1000, currentPrices: {}, bookedNights: new Set(), propertyType: "cabin", ski: trysil, rules: PricingRules.parse({ ...plain, ...rules }), ...extra })[0];

describe("skisesong", () => {
  it("finner destinasjonen, og valget i reglene vinner", () => {
    expect(skiDestinationFor({ city: "Øyer", country: "Norge" })?.id).toBe("hafjell");
    expect(skiDestinationFor({ city: "Hol", country: "Norge" })?.id).toBe("geilo");
    expect(skiDestinationFor({ city: "Oslo", country: "Norge" })).toBeNull();
    expect(skiDestinationFor({ city: "Trysil", country: "Sverige" })).toBeNull();
    expect(skiDestinationFor({ city: "Trysil", override: "none" })).toBeNull();
    expect(skiDestinationFor({ city: "Ukjent", override: "hemsedal" })?.id).toBe("hemsedal");
  });
  it("har de kjente datoene for 2026/27 og merker andre år som anslag", () => {
    expect(skiSeasonOn(trysil, "2027-02-01")).toEqual({ open: "2026-11-27", close: "2027-04-18", estimated: false });
    expect(skiSeasonOn(trysil, "2027-12-01").estimated).toBe(true);
    expect(skiStatusOn(trysil, "2027-04-17")).toBe("open");
    expect(skiStatusOn(trysil, "2027-04-18")).toBe("closed");
    expect(skiStatusOn(trysil, "2027-07-10")).toBe("off");
  });
  it("gir skipåslag bare uten markedstall, og aldri når heisene er stengt", () => {
    expect(night("2027-01-19").price).toBe(1100);
    expect(night("2027-04-20").price).toBe(1000);
    const comps = exampleComps(group, new Date("2027-01-01"));
    const after = night("2027-04-20", { comps: { ...comps, months: comps.months.map((m) => ({ ...m, index: 1.3 })) } });
    expect(after.price).toBe(1000);
    expect(after.reasons.join()).toContain("stengt");
  });
});

describe("vinterferier", () => {
  it("har riktige datoer for 2027", () => {
    const of = (c: string) => winterBreaks(2027).filter((b) => b.country === c).map((b) => [b.from, b.to]);
    expect(of("dk")).toEqual([["2027-02-13", "2027-02-21"], ["2027-02-20", "2027-02-28"]]);
    expect(of("se")[2]).toEqual(["2027-02-27", "2027-03-07"]);
    expect(of("nl")).toEqual([["2027-02-13", "2027-02-21"], ["2027-02-20", "2027-02-28"]]);
    expect(winterBreaksOn("2027-01-20")).toEqual([]);
  });
  it("øker prisen i dansk vinterferie, men legger ikke sammen med den norske", () => {
    const uke7 = night("2027-02-16", {}, { ski: { enabled: false, seasonPct: 0 } });
    expect(uke7.price).toBe(1150);
    expect(uke7.reasons[0]).toContain("Danmark, Nederland, Sverige");
    expect(night("2027-02-23", {}, { ski: { enabled: false, seasonPct: 0 } }).price).toBe(1300);
    expect(night("2027-02-16", { ski: null }).price).toBe(1000);
  });
});

describe("sammenlignbare boliger", () => {
  it("grupperer på sted, type og soverom", () => {
    expect(group.key).toBe("trysil:cabin:3");
    expect(compGroupFor(trysil, { bedrooms: 8, propertyType: "cabin" })!.key).toBe("trysil:cabin:5");
    expect(compGroupFor(trysil, { bedrooms: 2, propertyType: "apartment" })!.key).toBe("trysil:home:2");
    expect(compGroupFor(null, { bedrooms: 2 })).toBeNull();
    expect(metricsFilter(group)).toMatchObject({ bedrooms: { eq: 3 }, room_type: { eq: "entire_home" } });
  });
  it("bruker ikke grupper med under ti boliger", () => {
    const points: CompPoint[] = Array.from({ length: 12 }, (_, i) => ({ period: `2026-${String(i + 1).padStart(2, "0")}`, medianRate: 1000, occupancy: 0.5, listings: 9 }));
    const meta = { source: "airroi" as const, currency: "NOK", fetchedAt: "2027-01-01T00:00:00Z" };
    expect(buildComps(group, points, meta)).toBeNull();
    expect(buildComps(group, points.map((p) => ({ ...p, listings: 10 })), meta)?.annualRate).toBe(1000);
  });
  it("går foran hotellbelegget, og egne sesonger går foran begge", () => {
    const comps = exampleComps(group, new Date("2027-01-01"));
    const n = night("2027-02-10", { comps });
    expect(n.price).toBeGreaterThan(1200);
    expect(n.price).toBeLessThanOrEqual(1400);
    expect(n.reasons.join()).toContain("Lignende boliger i Trysil");
    expect(n.reasons.join()).toContain("eksempeltall");
    expect(night("2027-02-10", { comps }, { seasons: [{ name: "Høy", from: "12-20", to: "04-15", adjustPct: 5 }] }).price).toBe(1050);
  });
  it("sender aldri eksempeltall til AI-en", () => {
    expect(aiComps(exampleComps(group, new Date()))).toBeNull();
  });
});

describe("henting fra AirROI", () => {
  const now = new Date("2027-01-10T00:00:00Z");
  const metric = (p50: number) => ({ avg: p50, p25: p50, p50, p75: p50, p90: p50 });
  const results = Array.from({ length: 12 }, (_, i) => ({ date: `2026-${String(i + 1).padStart(2, "0")}`, occupancy: metric(0.5), average_daily_rate: metric(2000 + i * 100), active_listings_count: 80 }));
  const ok = () => vi.fn(async (url: string | URL | Request) => Response.json(String(url).includes("lookup") ? { country: "Norway", region: "Innlandet", locality: "Trysil", district: "x" } : { results }));
  let saved: Map<string, CompRow>;
  let store: CompStore;
  beforeEach(() => {
    saved = new Map();
    store = { get: async (k) => saved.get(k) ?? null, set: async (k, r) => void saved.set(k, r) };
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("henter én gang for mange hytter samtidig, og bruker lageret etterpå", async () => {
    const f = ok();
    const all = await Promise.all(Array.from({ length: 100 }, () => getComps(group, { now, store, key: "k", fetchImpl: f as unknown as typeof fetch })));
    expect(f).toHaveBeenCalledTimes(2);
    expect(all[99]).toMatchObject({ source: "airroi", listings: 80 });
    await getComps(group, { now, store, key: "k", fetchImpl: f as unknown as typeof fetch });
    expect(f).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String((f.mock.calls[1] as unknown as [string, RequestInit])[1].body))).toMatchObject({ market: { locality: "Trysil" }, currency: "native" });
  });
  it("bruker ikke tall eldre enn 30 dager når kilden feiler, og prøver ikke igjen med en gang", async () => {
    const f = ok();
    await getComps(group, { now, store, key: "k", fetchImpl: f as unknown as typeof fetch });
    const bad = vi.fn(async () => new Response("", { status: 500 })) as unknown as typeof fetch;
    const at = (ms: number) => getComps(group, { now: new Date(now.getTime() + ms), store, key: "k", fetchImpl: bad });
    expect(await at(MAX_AGE - 86_400_000)).not.toBeNull();
    expect(await at(MAX_AGE - 86_400_000 + 1000)).not.toBeNull();
    expect(bad).toHaveBeenCalledTimes(1);
    expect(await at(MAX_AGE + 1000)).toBeNull();
  });
  it("henter ikke når lageret ikke virker", async () => {
    const f = ok();
    const broken: CompStore = { get: async () => { throw new Error("tabellen mangler"); }, set: async () => {} };
    expect(await getComps(group, { now, store: broken, key: "k", fetchImpl: f as unknown as typeof fetch })).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});
