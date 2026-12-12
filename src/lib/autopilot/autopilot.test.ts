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
