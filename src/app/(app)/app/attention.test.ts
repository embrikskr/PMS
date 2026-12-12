import { describe, expect, it } from "vitest";
import { conflictAttention, issueAttention, syncAttention } from "./attention";

const conflict = (id: string, severity: "double_booking" | "possible_echo") => ({ id, propertyName: "Fjordhytta", severity, overlapFrom: "2026-12-24", overlapTo: "2026-12-27", nights: 3, a: { label: "Airbnb (kalender)" }, b: { label: "Direktebooking FJ1" } });

describe("conflictAttention", () => {
  it("lager kort som peker til kanalsiden, og bare sikker dobbeltbooking haster", () => {
    const out = conflictAttention([conflict("1", "double_booking"), conflict("2", "possible_echo")]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: "conflict:1", kind: "conflict", urgent: true, href: "/app/kanaler" });
    expect(out[0].title).toContain("Fjordhytta");
    expect(out[0].detail).toContain("24. des. til 27. des. (3 netter)");
    expect(out[1].urgent).toBe(false);
  });
  it("viser høyst fem", () => {
    expect(conflictAttention(Array.from({ length: 9 }, (_, i) => conflict(String(i), "double_booking")))).toHaveLength(5);
  });
});

describe("issueAttention", () => {
  it("gir ingenting uten avvik", () => {
    expect(issueAttention([])).toEqual([]);
  });
  it("samler avvikene i ett kort til avvikslisten", () => {
    const out = issueAttention([
      { id: "a", text: "Knust vindu på badet", severity: "høy", propertyName: "Rorbua" },
      { id: "b", text: "Mangler håndklær", severity: "lav", propertyName: "Rorbua" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ urgent: true, href: "/app/oppgaver?vis=avvik", title: "2 åpne avvik fra renholdet" });
    expect(out[0].detail).toBe("Rorbua: Knust vindu på badet (og 1 til)");
  });
  it("haster ikke når ingen er merket høy", () => {
    const stay = { label: "Airbnb (kalender)", channel: "airbnb", origin: { type: "imported" as const, via: "calendar" as const } };
    const [o] = conflictAttention([{ ...conflict("1", "double_booking"), a: stay }], "en");
    expect(o.detail).toContain("Airbnb (calendar)");
    expect(o.detail).not.toContain("kalender");
    expect(issueAttention([{ id: "a", text: "Lyspære", severity: "normal", propertyName: "" }])[0]).toMatchObject({ urgent: false, title: "1 åpent avvik fra renholdet", detail: "Lyspære" });
  });
});

describe("syncAttention", () => {
  const conn = (id: string, over: Partial<{ enabled: boolean; channel: string; lastError: string | null; consecutiveFailures: number }> = {}) => ({ id, enabled: true, channel: "airbnb", lastError: "HTTP 404", consecutiveFailures: 3, ...over });
  const label = (c: string) => (c === "airbnb" ? "Airbnb" : "Booking.com");

  it("gir ingenting når synken går, bare har glippet en gang, eller kalenderen er slått av", () => {
    expect(syncAttention([conn("1", { lastError: null, consecutiveFailures: 0 }), conn("2", { consecutiveFailures: 1 }), conn("3", { enabled: false })], label)).toEqual([]);
  });
  it("samler kalendere som feiler i ett kort til kanalsiden", () => {
    const out = syncAttention([conn("1"), conn("2", { channel: "booking", consecutiveFailures: 7 }), conn("3")], label);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "sync", urgent: false, href: "/app/kanaler", title: "Kalendersynken feiler for 3 kalendere" });
    expect(out[0].detail).toContain("Airbnb, Booking.com.");
  });
});

describe("språk", () => {
  it("skriver kortene på valgt språk, med datoer i språkets format", () => {
    const [c] = conflictAttention([conflict("1", "double_booking")], "en");
    expect(c.title).toBe("Possible double booking: Fjordhytta");
    expect(c.detail).toContain("24 Dec to 27 Dec (3 nights)");
    const stay = { label: "Airbnb (kalender)", channel: "airbnb", origin: { type: "imported" as const, via: "calendar" as const } };
    const [o] = conflictAttention([{ ...conflict("1", "double_booking"), a: stay }], "en");
    expect(o.detail).toContain("Airbnb (calendar)");
    expect(o.detail).not.toContain("kalender");
    expect(issueAttention([{ id: "a", text: "Lyspære", severity: "normal", propertyName: "" }], "sv")[0].title).toBe("1 öppen avvikelse från städningen");
    expect(syncAttention([{ id: "1", enabled: true, channel: "airbnb", lastError: "x", consecutiveFailures: 3 }], () => "Airbnb", "fi")[0].cta).toBe("Näytä kanavat");
  });
});
