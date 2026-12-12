import { beforeEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../store";
import type { DepositHold, Payment } from "../types";

const ORG = "00000000-0000-4000-8000-0000000000b1";

function payment(over: Partial<Payment> = {}): Payment {
  const now = new Date().toISOString();
  return {
    id: over.id ?? "p1",
    organizationId: ORG,
    bookingId: null,
    propertyId: null,
    provider: null,
    status: "requires_payment",
    currency: "NOK",
    amount: 1000_00,
    authorizedAmount: 0,
    capturedAmount: 0,
    refundedAmount: 0,
    applicationFee: 0,
    description: "Test",
    guest: { name: "Kari" },
    stay: { propertyName: "Hytta", checkIn: "2027-03-01", checkOut: "2027-03-03", nights: 2, guests: 2 },
    quote: { currency: "NOK", lines: [], netTotal: 0, vatTotal: 0, grossTotal: 1000_00, depositTotal: 0, vatByRate: [], lodgingTax: null, vatLabel: "MVA" },
    providerReference: null,
    providerPaymentId: null,
    redirectUrl: null,
    expiresAt: null,
    paidAt: null,
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

describe("minnelageret", () => {
  let store: MemoryStore;
  beforeEach(() => {
    store = new MemoryStore();
  });

  it("lagrer og finner betalinger per organisasjon og leverandørreferanse", async () => {
    await store.savePayment(payment({ id: "a", providerReference: "cs_1", providerPaymentId: "pi_1" }));
    await store.savePayment(payment({ id: "b", organizationId: "annen" }));
    expect((await store.listPayments(ORG)).map((p) => p.id)).toEqual(["a"]);
    expect((await store.findPaymentByProviderReference("cs_1"))?.id).toBe("a");
    expect((await store.findPaymentByProviderReference("pi_1"))?.id).toBe("a");
    expect(await store.getPayment("finnes-ikke")).toBeNull();
  });

  it("uten abonnement: ingen plan, ikke aktiv", async () => {
    const sub = await store.getSubscription(ORG);
    expect(sub).toMatchObject({ plan: "trial", status: "incomplete", stripeSubscriptionId: null, trialEndsAt: null });
  });

  it("recordEvent er idempotent per leverandør og ekstern id", async () => {
    const e = { paymentId: null, provider: "stripe" as const, type: "x", externalId: "evt_1", payload: {} };
    expect(await store.recordEvent(e)).toBe(true);
    expect(await store.recordEvent(e)).toBe(false);
    expect(await store.recordEvent({ ...e, provider: "vipps" })).toBe(true);
  });

  it("claimEvent: ferdige hendelser tas ikke igjen, feilede slippes og kan tas på nytt", async () => {
    const e = { paymentId: null, provider: "stripe" as const, type: "x", externalId: "evt_2", payload: {} };
    expect(await store.claimEvent(e)).toBe(true);
    // Under behandling: et samtidig duplikat avvises.
    expect(await store.claimEvent(e)).toBe(false);
    await store.releaseEvent("stripe", "evt_2");
    expect(await store.claimEvent(e)).toBe(true);
    await store.markEventProcessed("stripe", "evt_2");
    expect(await store.claimEvent(e)).toBe(false);
    // releaseEvent rører ikke ferdig behandlede hendelser.
    await store.releaseEvent("stripe", "evt_2");
    expect(await store.claimEvent(e)).toBe(false);
  });

  it("claimReceipt gir bare true første gang", async () => {
    await store.savePayment(payment({ id: "r" }));
    expect(await store.claimReceipt("r")).toBe(true);
    expect(await store.claimReceipt("r")).toBe(false);
    expect((await store.getPayment("r"))?.receiptSentAt).toBeTruthy();
    expect(await store.claimReceipt("finnes-ikke")).toBe(false);
  });

  it("fakturanummer telles opp, med egne prefikser for kreditnota og kvittering", async () => {
    expect(await store.nextInvoiceNumber(ORG, "invoice")).toBe("F-1001");
    expect(await store.nextInvoiceNumber(ORG, "credit_note")).toBe("K-1002");
    expect(await store.nextInvoiceNumber(ORG, "receipt")).toBe("Q-1003");
  });

  it("avbestillingsregler og skadedekning: standard og per eiendom", async () => {
    await store.savePolicySetting(ORG, null, "streng");
    await store.savePolicySetting(ORG, "p1", "fleksibel");
    expect(await store.listPolicySettings(ORG)).toEqual(expect.arrayContaining([{ propertyId: null, policyId: "streng" }, { propertyId: "p1", policyId: "fleksibel" }]));
    await store.savePolicySetting(ORG, "p1", null);
    expect(await store.listPolicySettings(ORG)).toEqual([{ propertyId: null, policyId: "streng" }]);

    await store.saveProtectionSetting({ organizationId: ORG, propertyId: null, mode: "fee", feeAmount: 250_00, depositAmount: 0, holdDaysBefore: 2, releaseDaysAfter: 3 });
    expect((await store.listProtectionSettings(ORG))[0].mode).toBe("fee");
    expect(await store.listProtectionSettings("annen")).toEqual([]);
    await store.deleteProtectionSetting(ORG, null);
    expect(await store.listProtectionSettings(ORG)).toEqual([]);
  });

  it("utløpte bookingbetalinger og åpne depositum finnes på tvers av organisasjoner", async () => {
    await store.savePayment(payment({ id: "s1", bookingId: "b1", expiresAt: "2020-01-01T00:00:00.000Z" }));
    await store.savePayment(payment({ id: "s2", bookingId: "b2", expiresAt: "2020-01-01T00:00:00.000Z", status: "paid" }));
    await store.savePayment(payment({ id: "s3", bookingId: null, expiresAt: "2020-01-01T00:00:00.000Z" }));
    expect((await store.listStalePayments(new Date().toISOString())).map((p) => p.id)).toEqual(["s1"]);

    const hold = (id: string, status: DepositHold["status"]): DepositHold => ({
      id, organizationId: ORG, paymentId: id, bookingId: null, propertyId: null, status, currency: "NOK", amount: 1000_00, capturedAmount: 0, captureReason: null,
      guestName: "Kari", propertyName: "Hytta", checkIn: "2027-03-01", checkOut: "2027-03-03", holdOn: "2027-02-27", releaseOn: "2027-03-06", heldAt: null,
      stripeCustomerId: null, stripePaymentMethodId: null, stripePaymentIntentId: null, lastError: null, createdAt: "", updatedAt: "",
    });
    await store.saveDepositHold(hold("h1", "scheduled"));
    await store.saveDepositHold(hold("h2", "released"));
    expect((await store.listOpenDepositHolds()).map((h) => h.id)).toEqual(["h1"]);
    expect((await store.findDepositHoldByPayment("h2"))?.status).toBe("released");
  });
});
