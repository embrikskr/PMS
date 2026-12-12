import { describe, expect, it } from "vitest";
import { conflictAttention, issueAttention } from "./attention";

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
    expect(issueAttention([{ id: "a", text: "Lyspære", severity: "normal", propertyName: "" }])[0]).toMatchObject({ urgent: false, title: "1 åpent avvik fra renholdet", detail: "Lyspære" });
  });
});
