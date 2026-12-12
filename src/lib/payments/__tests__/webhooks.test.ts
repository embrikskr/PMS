import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const syncConnectAccount = vi.fn();
vi.mock("../connect", () => ({ syncConnectAccount: (a: unknown) => syncConnectAccount(a) }));

import { completeDemoPayment, createPaymentRequest, startCheckout } from "../service";
import { getPaymentStore } from "../store";
import { handleStripeEvent } from "../webhooks";

beforeEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  syncConnectAccount.mockReset();
});

let seq = 0;
function event(type: string, object: Record<string, unknown>, id = `evt_test_${++seq}`): Stripe.Event {
  return { id, type, created: 1, livemode: false, data: { object } } as unknown as Stripe.Event;
}

describe("Stripe-webhook: idempotens", () => {
  it("samme hendelse behandles bare én gang", async () => {
    syncConnectAccount.mockResolvedValue(null);
    const e = event("account.updated", { id: "acct_1", charges_enabled: true });
    expect(await handleStripeEvent(e)).toEqual({ handled: true });
    expect(await handleStripeEvent(e)).toEqual({ handled: false, note: "duplikat" });
    expect(await handleStripeEvent(e)).toEqual({ handled: false, note: "duplikat" });
    expect(syncConnectAccount).toHaveBeenCalledTimes(1);
  });

  it("feiler behandlingen, slippes hendelsen slik at Stripes neste forsøk behandles", async () => {
    syncConnectAccount.mockRejectedValueOnce(new Error("databasen er nede")).mockResolvedValue(null);
    const e = event("account.updated", { id: "acct_2" });
    await expect(handleStripeEvent(e)).rejects.toThrow("databasen er nede");
    expect(await handleStripeEvent(e)).toEqual({ handled: true });
    expect(await handleStripeEvent(e)).toEqual({ handled: false, note: "duplikat" });
    expect(syncConnectAccount).toHaveBeenCalledTimes(2);
  });

  it("hendelser vi ikke bruker kvitteres og lagres uten kortdetaljer", async () => {
    const e = event("customer.created", { id: "cus_1", email: "hemmelig@example.com" });
    expect((await handleStripeEvent(e)).handled).toBe(false);
    expect(await handleStripeEvent(e)).toEqual({ handled: false, note: "duplikat" });
  });

  it("en utløpt eldre Checkout-økt rører ikke en betaling som er betalt", async () => {
    const p = await createPaymentRequest({
      organizationId: "00000000-0000-4000-8000-0000000000c1",
      guest: { name: "Kari" },
      stay: { propertyName: "Hytta", checkIn: "2027-04-01", checkOut: "2027-04-03", nights: 2, guests: 2 },
      lines: [{ kind: "accommodation", description: "2 netter", amount: 1000_00, quantity: 2 }],
    });
    await startCheckout(p.id, "stripe");
    await completeDemoPayment(p.id, true);
    const res = await handleStripeEvent(event("checkout.session.expired", { id: "cs_gammel", mode: "payment", client_reference_id: p.id, metadata: { fjordly_payment_id: p.id } }));
    expect(res).toEqual({ handled: false, note: "gammelt forsøk" });
    const after = await getPaymentStore().getPayment(p.id);
    expect(after).toMatchObject({ status: "paid", capturedAmount: p.amount });
    expect(after?.providerReference).not.toBe("cs_gammel");
  });

  it("ukjent betaling gir ikke nye forsøk", async () => {
    const res = await handleStripeEvent(event("checkout.session.completed", { id: "cs_x", mode: "payment", client_reference_id: "finnes-ikke" }));
    expect(res).toEqual({ handled: false, note: "ukjent betaling" });
  });
});
