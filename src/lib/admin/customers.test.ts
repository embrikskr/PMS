import { describe, expect, it } from "vitest";
import { monthlyAmount } from "./customers";
import type { BillingOffer } from "@/lib/payments/types";

const sub = (over: Partial<NonNullable<Parameters<typeof monthlyAmount>[0]>> = {}) => ({
  plan: "starter" as const,
  status: "active" as const,
  units: 3,
  interval: "month" as const,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  offerId: null,
  ...over,
});

describe("månedsinntekt per kunde", () => {
  it("Start: 299 kr per enhet", () => {
    expect(monthlyAmount(sub(), [])).toBe(3 * 299_00);
  });
  it("teller ikke avsluttede eller manglende abonnement", () => {
    expect(monthlyAmount(sub({ status: "canceled" }), [])).toBe(0);
    expect(monthlyAmount(null, [])).toBe(0);
  });
  it("bruker tilbudet når kunden har egen pris, årlig delt på 12", () => {
    const offer = { id: "o1", pricing: "per_unit", amount: 199_00, units: 10, interval: "year" } as BillingOffer;
    expect(monthlyAmount(sub({ plan: "pro", offerId: "o1" }), [offer])).toBe(Math.round((199_00 * 10) / 12));
    expect(monthlyAmount(sub({ plan: "pro", offerId: "o1" }), [{ ...offer, interval: "month" }])).toBe(199_00 * 10);
  });
});
