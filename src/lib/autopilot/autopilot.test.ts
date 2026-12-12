import { describe, expect, it } from "vitest";
import { decide, inQuietHours, mayShareAccessInfo } from "./policy";
import { DEFAULT_AUTOPILOT } from "./settings";

const now = new Date("2026-06-10T12:00:00Z"); // 14:00 i Oslo

describe("autopilot-regler", () => {
  const auto = { ...DEFAULT_AUTOPILOT, mode: "auto" as const, replyDelayMinutes: 0 };
  const base = { settings: auto, conversationAutopilot: false, bookingStatus: "confirmed", autoRepliesToday: 0, now, timeZone: "Europe/Oslo" };

  it("sender når sikkerheten er høy", () => {
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high", topic: "wifi" } }).action).toBe("send");
  });
  it("lager utkast når verten må se på det", () => {
    expect(decide({ ...base, ai: { needsHost: true, confidence: "high" } }).action).toBe("draft");
    expect(decide({ ...base, ai: { needsHost: false, confidence: "medium" } }).action).toBe("draft");
  });
  it("utkast-modus sender aldri", () => {
    expect(decide({ ...base, settings: { ...auto, mode: "draft" }, ai: { needsHost: false, confidence: "high", topic: "parking" } }).action).toBe("draft");
  });
  it("bryter per samtale kan ikke overstyre Forslag", () => {
    const d = decide({ ...base, settings: { ...auto, mode: "off" }, conversationAutopilot: true, ai: { needsHost: false, confidence: "high", topic: "parking" } });
    expect(d.action).toBe("draft");
  });
  it("sender ikke automatisk uten bekreftet booking", () => {
    expect(decide({ ...base, bookingStatus: null, ai: { needsHost: false, confidence: "high", topic: "wifi" } }).action).toBe("draft");
    expect(decide({ ...base, bookingStatus: "inquiry", ai: { needsHost: false, confidence: "high", topic: "wifi" } }).action).toBe("draft");
  });
  it("halvautomatisk svarer bare på enkle spørsmål", () => {
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high", topic: "other" } }).action).toBe("draft");
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high" } }).action).toBe("draft");
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high", topic: "checkin" } }).action).toBe("send");
  });
  it("respekterer daglig grense", () => {
    expect(decide({ ...base, autoRepliesToday: 6, ai: { needsHost: false, confidence: "high", topic: "parking" } }).action).toBe("draft");
  });
  it("utsetter i stille timer", () => {
    const night = new Date("2026-06-10T22:30:00Z"); // 00:30 i Oslo
    expect(inQuietHours(night, "Europe/Oslo", "23:00", "07:00")).toBe(true);
    const d = decide({
      ...base,
      now: night,
      settings: { ...auto, quietHoursStart: "23:00", quietHoursEnd: "07:00" },
      ai: { needsHost: false, confidence: "high", topic: "parking" },
    });
    expect(d.action).toBe("send");
    if (d.action === "send") expect(d.scheduledFor.toISOString()).toBe("2026-06-11T05:00:00.000Z");
  });
  it("deler adkomst bare nær innsjekk for bekreftet booking", () => {
    const b = { bookingStatus: "confirmed", checkIn: "2026-06-12", checkOut: "2026-06-15", daysBefore: 2 };
    expect(mayShareAccessInfo({ ...b, today: "2026-06-10" })).toBe(true);
    expect(mayShareAccessInfo({ ...b, today: "2026-06-05" })).toBe(false);
    expect(mayShareAccessInfo({ ...b, bookingStatus: "inquiry", today: "2026-06-11" })).toBe(false);
  });
});

describe("rydding av morgenbriefer", () => {
  it("beholder 14 dager og sletter det som er eldre", async () => {
    const { briefCutoffDay, purgeOldBriefs } = await import("./service");
    expect(briefCutoffDay(new Date("2026-12-20T08:00:00Z"))).toBe("2026-12-06");
    const calls: { table: string; column: string; value: string }[] = [];
    const db = {
      from: (table: string) => ({
        delete: () => ({ lt: async (column: string, value: string) => (calls.push({ table, column, value }), { error: null, count: 3 }) }),
      }),
    };
    type Db = Parameters<typeof purgeOldBriefs>[0];
    const at = new Date("2026-12-20T08:00:00Z");
    expect(await purgeOldBriefs(db as unknown as Db, { now: at, force: true })).toBe(3);
    expect(calls).toEqual([{ table: "ai_briefs", column: "day", value: "2026-12-06" }]);
    // Samme time: hopper over. Etter en time: kjører igjen.
    expect(await purgeOldBriefs(db as unknown as Db, { now: new Date(at.getTime() + 10 * 60_000) })).toBeNull();
    expect(await purgeOldBriefs(db as unknown as Db, { now: new Date(at.getTime() + 61 * 60_000) })).toBe(3);
    expect(calls).toHaveLength(2);
  });

  it("kaster ikke når databasen feiler", async () => {
    const { purgeOldBriefs } = await import("./service");
    const db = { from: () => ({ delete: () => ({ lt: async () => ({ error: { message: "nede" }, count: null }) }) }) };
    type Db = Parameters<typeof purgeOldBriefs>[0];
    expect(await purgeOldBriefs(db as unknown as Db, { force: true })).toBeNull();
  });
});
