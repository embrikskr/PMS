import { describe, expect, it } from "vitest";
import { CANCELLATION_POLICIES } from "../policies";
import { computePolicyRefund, dayToDate, policyForPayment, todayInOslo } from "../refunds";

const today = dayToDate("2026-12-12");

describe("refusjon etter avbestillingsregel", () => {
  it("moderat: 100 % fra 14 dager, 50 % fra 7 dager, ellers 0", () => {
    const base = { policy: CANCELLATION_POLICIES.moderat, captured: 4000_00, refunded: 0, today };
    expect(computePolicyRefund({ ...base, checkIn: "2026-12-26" })).toMatchObject({ daysBefore: 14, pct: 100, amount: 4000_00 });
    expect(computePolicyRefund({ ...base, checkIn: "2026-12-25" })).toMatchObject({ daysBefore: 13, pct: 50, amount: 2000_00 });
    expect(computePolicyRefund({ ...base, checkIn: "2026-12-19" })).toMatchObject({ daysBefore: 7, pct: 50, amount: 2000_00 });
    expect(computePolicyRefund({ ...base, checkIn: "2026-12-18" })).toMatchObject({ daysBefore: 6, pct: 0, amount: 0 });
  });

  it("fleksibel, streng og ingen refusjon", () => {
    const base = { captured: 3000_00, refunded: 0, today, checkIn: "2026-12-13" };
    expect(computePolicyRefund({ ...base, policy: CANCELLATION_POLICIES.fleksibel }).amount).toBe(3000_00);
    expect(computePolicyRefund({ ...base, policy: CANCELLATION_POLICIES.fleksibel, checkIn: "2026-12-12" }).amount).toBe(0);
    expect(computePolicyRefund({ ...base, policy: CANCELLATION_POLICIES.streng, checkIn: "2027-01-11" }).pct).toBe(100);
    expect(computePolicyRefund({ ...base, policy: CANCELLATION_POLICIES.streng, checkIn: "2026-12-30" }).pct).toBe(50);
    expect(computePolicyRefund({ ...base, policy: CANCELLATION_POLICIES.ingen_refusjon, checkIn: "2027-06-01" }).amount).toBe(0);
  });

  it("skadegebyret refunderes ikke", () => {
    const r = computePolicyRefund({ policy: CANCELLATION_POLICIES.moderat, captured: 4250_00, refunded: 0, damageFee: 250_00, checkIn: "2027-02-01", today });
    expect(r).toMatchObject({ pct: 100, nonRefundable: 250_00, amount: 4000_00, maxRefundable: 4250_00 });
    const half = computePolicyRefund({ policy: CANCELLATION_POLICIES.moderat, captured: 4250_00, refunded: 0, damageFee: 250_00, checkIn: "2026-12-20", today });
    expect(half.amount).toBe(2000_00);
  });

  it("trekker fra det som allerede er refundert, og går aldri under null eller over det som er igjen", () => {
    const base = { policy: CANCELLATION_POLICIES.moderat, captured: 4000_00, checkIn: "2027-02-01", today };
    expect(computePolicyRefund({ ...base, refunded: 1000_00 }).amount).toBe(3000_00);
    expect(computePolicyRefund({ ...base, refunded: 4000_00 })).toMatchObject({ amount: 0, maxRefundable: 0 });
    // 50 % = 2000, men 3000 er alt refundert: ingenting mer etter regelen.
    expect(computePolicyRefund({ ...base, checkIn: "2026-12-20", refunded: 3000_00 }).amount).toBe(0);
  });

  it("avrunder til hele øre", () => {
    expect(computePolicyRefund({ policy: CANCELLATION_POLICIES.moderat, captured: 999_99, refunded: 0, checkIn: "2026-12-20", today }).amount).toBe(500_00);
  });

  it("bruker regelen som ble lagret på betalingen, ellers reserven", () => {
    expect(policyForPayment({ cancellationPolicyId: "streng" }, CANCELLATION_POLICIES.fleksibel).id).toBe("streng");
    expect(policyForPayment({ cancellationPolicyId: null }, CANCELLATION_POLICIES.fleksibel).id).toBe("fleksibel");
    expect(policyForPayment({}).id).toBe("moderat");
  });

  it("dagens dato regnes i norsk tid", () => {
    // 23:30 UTC 12. desember er 00:30 den 13. i Oslo.
    const d = todayInOslo(new Date("2026-12-12T23:30:00Z"));
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 12, 13]);
  });
});
