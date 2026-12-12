import { beforeEach, describe, expect, it } from "vitest";
import { DEMO_ORG_ID, getPaymentStore } from "../store";
import { completeDemoPayment, createPaymentRequest, refundPayment, startCheckout } from "../service";

beforeEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.VIPPS_CLIENT_ID;
});

async function newPayment() {
  return createPaymentRequest({
    organizationId: DEMO_ORG_ID,
    guest: { name: "Kari Nordmann", email: "kari@example.com" },
    stay: { propertyName: "Testhytta", checkIn: "2027-02-01", checkOut: "2027-02-03", nights: 2, guests: 2 },
    lines: [
      { kind: "accommodation", description: "2 netter", amount: 1120_00, quantity: 2 },
      { kind: "cleaning", description: "Rengjøring", amount: 560_00 },
    ],
  });
}

describe("betalingsflyt i demomodus", () => {
  it("oppretter, betaler, kvitterer og refunderer med kreditnota", async () => {
    const p = await newPayment();
    // Demo-org: mva-registrert, Tromsø → besøksbidrag
    expect(p.quote.lodgingTax?.amount).toBe(75_00);
    expect(p.amount).toBe(2240_00 + 560_00 + 84_00);

    const { redirectUrl } = await startCheckout(p.id, "stripe");
    expect(redirectUrl).toContain(`/betal/${p.id}/demo`);

    const paid = await completeDemoPayment(p.id, true);
    expect(paid.status).toBe("paid");
    expect(paid.capturedAmount).toBe(p.amount);

    const store = getPaymentStore();
    const invoices = (await store.listInvoices(DEMO_ORG_ID)).filter((i) => i.paymentId === p.id);
    expect(invoices).toHaveLength(1);
    expect(invoices[0].kind).toBe("receipt");
    expect(invoices[0].grossTotal).toBe(p.amount);

    const { payment, creditNote } = await refundPayment(p.id, 1000_00, "Avbestilt én natt");
    expect(payment.status).toBe("partially_refunded");
    expect(creditNote.grossTotal).toBe(-1000_00);
    expect(creditNote.creditsInvoiceId).toBe(invoices[0].id);
    expect(creditNote.number.startsWith("K-")).toBe(true);

    await expect(refundPayment(p.id, p.amount, "for mye")).rejects.toThrow();
    const rest = p.amount - 1000_00;
    const full = await refundPayment(p.id, rest, "Resten");
    expect(full.payment.status).toBe("refunded");
  });

  it("lar ikke en betalt lenke startes på nytt", async () => {
    const p = await newPayment();
    await startCheckout(p.id, "stripe");
    await completeDemoPayment(p.id, true);
    await expect(startCheckout(p.id, "stripe")).rejects.toThrow(/fullført/);
  });

  it("avbrutt forsøk åpner lenken igjen, så gjesten kan prøve på nytt", async () => {
    const p = await newPayment();
    await startCheckout(p.id, "stripe");
    const c = await completeDemoPayment(p.id, false);
    expect(c.status).toBe("requires_payment");
    await startCheckout(p.id, "stripe");
    expect((await completeDemoPayment(p.id, true)).status).toBe("paid");
  });
});
