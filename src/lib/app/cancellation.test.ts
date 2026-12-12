import { describe, expect, it } from "vitest";
import { cancellationRefund, isChannelManaged } from "./cancellation";

describe("avbestilling", () => {
  const today = new Date(2026, 11, 12);
  it("følger moderat-vilkårene", () => {
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2026, 11, 30), today }).pct).toBe(100);
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2026, 11, 20), today }).amount).toBe(2000);
    expect(cancellationRefund({ paid: 4000, checkIn: new Date(2026, 11, 15), today }).amount).toBe(0);
  });
  it("kanalbookinger endres i kanalen", () => {
    expect(isChannelManaged("airbnb")).toBe(true);
    expect(isChannelManaged("booking")).toBe(true);
    expect(isChannelManaged("direct")).toBe(false);
    expect(isChannelManaged("google")).toBe(false);
  });
});
