import { describe, expect, it } from "vitest";
import { CANCELLATION_POLICIES } from "@/lib/payments/policies";
import { cancellationRefund, isChannelManaged } from "./cancellation";

describe("avbestilling", () => {
  const today = new Date(2026, 11, 12);
  it("følger moderat når ingen regel er oppgitt", () => {
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2026, 11, 30), today }).pct).toBe(100);
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2026, 11, 20), today }).amount).toBe(2000);
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2026, 11, 15), today }).amount).toBe(0);
  });
  it("bruker regelen som gjelder for bookingen", () => {
    const checkIn = new Date(2026, 11, 20); // 8 dager før
    expect(cancellationRefund({ paid: 4000, checkIn, today, policy: "fleksibel" }).amount).toBe(4000);
    expect(cancellationRefund({ paid: 4000, checkIn, today, policy: CANCELLATION_POLICIES.streng }).amount).toBe(0);
    expect(cancellationRefund({ paid: 4000, checkIn, today, policy: "ingen_refusjon" }).pct).toBe(0);
    // Streng: 100 % fra 30 dager, 50 % fra 14 dager
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2027, 0, 11), today, policy: "streng" }).pct).toBe(100);
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2026, 11, 27), today, policy: "streng" }).pct).toBe(50);
  });
  it("kanalbookinger endres i kanalen", () => {
    expect(isChannelManaged("airbnb")).toBe(true);
    expect(isChannelManaged("booking")).toBe(true);
    expect(isChannelManaged("direct")).toBe(false);
    expect(isChannelManaged("google")).toBe(false);
  });
});
