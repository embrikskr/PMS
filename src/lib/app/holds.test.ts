import { describe, expect, it } from "vitest";
import { isAbandonedHold, withoutAbandonedHolds } from "./holds";

const b = (status: "avbestilt" | "bekreftet", paid: number, cancelReason?: string) => ({ status, paid, cancelReason });

describe("isAbandonedHold", () => {
  it("gjenkjenner utløpte og avbrutte, ubetalte hold", () => {
    expect(isAbandonedHold(b("avbestilt", 0, "Betalingen ble ikke fullført i tide"))).toBe(true);
    expect(isAbandonedHold(b("avbestilt", 0, "Betalingen ble avbrutt"))).toBe(true);
  });
  it("vanlige avbestillinger og betalte bookinger er ikke forlatte hold", () => {
    expect(isAbandonedHold(b("avbestilt", 0, "Gjesten ble syk"))).toBe(false);
    expect(isAbandonedHold(b("avbestilt", 0))).toBe(false);
    expect(isAbandonedHold(b("avbestilt", 500, "Betalingen ble ikke fullført i tide"))).toBe(false);
    expect(isAbandonedHold(b("bekreftet", 0, "Betalingen ble ikke fullført i tide"))).toBe(false);
  });
  it("filtrerer dem ut av en liste", () => {
    expect(withoutAbandonedHolds([b("avbestilt", 0, "Betalingen ble avbrutt"), b("bekreftet", 0), b("avbestilt", 0, "Angret")])).toHaveLength(2);
  });
});
