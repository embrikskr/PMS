import { beforeEach, describe, expect, it } from "vitest";
import { DEMO_ORG_ID, getPaymentStore } from "@/lib/payments/store";
import { createPaymentRequest } from "@/lib/payments/service";
import { acceptOffer, createOffer, getOpenOffer, offerTotal, requestQuote, withdrawOffer } from "../offers";
import { needsQuote } from "../plans";
import { startSubscriptionCheckout, subscriptionState } from "../subscriptions";

beforeEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
});

const ORG = "00000000-0000-4000-8000-0000000000aa";

describe("prismodell", () => {
  it("fast pris bare for 1–3 enheter", async () => {
    expect(needsQuote(3)).toBe(false);
    expect(needsQuote(4)).toBe(true);
    await expect(startSubscriptionCheckout({ organizationId: ORG, planId: "starter", interval: "month", units: 4 })).rejects.toThrow(/tilbud/);
    // Proff og Byrå kan ikke kjøpes selv, uansett antall.
    await expect(startSubscriptionCheckout({ organizationId: ORG, planId: "pro", interval: "month", units: 3 })).rejects.toThrow(/tilbud/);
    await expect(startSubscriptionCheckout({ organizationId: ORG, planId: "business", interval: "month", units: 10 })).rejects.toThrow(/tilbud/);
    const store = getPaymentStore();
    expect(subscriptionState(await store.getSubscription(ORG))).toBe("none");
    const ok = await startSubscriptionCheckout({ organizationId: ORG, planId: "starter", interval: "month", units: 3 });
    expect(ok.url).toContain("/app/abonnement");
    const sub = await store.getSubscription(ORG);
    expect(sub).toMatchObject({ plan: "starter", status: "active", units: 3, trialEndsAt: null });
    expect(subscriptionState(sub)).toBe("active");
    expect(subscriptionState({ ...sub, status: "past_due" })).toBe("past_due");
    expect(subscriptionState({ ...sub, status: "canceled" })).toBe("ended");
    expect(subscriptionState({ ...sub, cancelAtPeriodEnd: true })).toBe("ending");
  });
});

describe("tilbud", () => {
  it("forespørsel → tilbud → godtatt gir avtalepris og eget gebyr", async () => {
    const q = await requestQuote({ organizationId: DEMO_ORG_ID, units: 12, contactName: "Kari", email: "kari@example.no", phone: null, message: null });
    expect(q.status).toBe("new");

    const first = await createOffer({ organizationId: DEMO_ORG_ID, customerName: "Nordlys", plan: "business", pricing: "flat", amount: 1500_00, interval: "month", units: 12 });
    const offer = await createOffer({
      organizationId: DEMO_ORG_ID,
      customerName: "Nordlys Utleie AS",
      plan: "business",
      pricing: "per_unit",
      amount: 119_00,
      interval: "month",
      units: 12,
      directBookingFeeBps: 50,
    });
    const store = getPaymentStore();
    expect((await store.getOffer(first.id))?.status).toBe("withdrawn");
    expect((await store.listQuoteRequests(DEMO_ORG_ID))[0].status).toBe("offered");
    expect(offerTotal(offer)).toBe(1428_00);
    expect((await getOpenOffer(DEMO_ORG_ID))?.id).toBe(offer.id);

    await acceptOffer(DEMO_ORG_ID, offer.id);
    const sub = await store.getSubscription(DEMO_ORG_ID);
    expect(sub).toMatchObject({ plan: "business", status: "active", units: 12, offerId: offer.id, directBookingFeeBps: 50 });
    expect(await getOpenOffer(DEMO_ORG_ID)).toBeNull();

    const p = await createPaymentRequest({
      organizationId: DEMO_ORG_ID,
      guest: { name: "Gjest" },
      stay: { propertyName: "Hytte", checkIn: "2026-06-01", checkOut: "2026-06-02", nights: 1, guests: 1 },
      lines: [{ kind: "accommodation", description: "1 natt", amount: 1000_00 }],
    });
    expect(p.applicationFee).toBe(5_00);
  });

  it("andre kunder kan ikke godta tilbudet, og trukne tilbud kan ikke godtas", async () => {
    const o = await createOffer({ organizationId: ORG, customerName: "X", plan: "pro", pricing: "flat", amount: 999_00, interval: "year", units: 5 });
    await expect(acceptOffer(DEMO_ORG_ID, o.id)).rejects.toThrow(/Fant ikke/);
    await withdrawOffer(o.id);
    await expect(acceptOffer(ORG, o.id)).rejects.toThrow(/ikke lenger gyldig/);
  });

  it("validerer input", async () => {
    await expect(createOffer({ organizationId: ORG, customerName: "X", plan: "pro", pricing: "flat", amount: 0, interval: "month", units: 5 })).rejects.toThrow();
    await expect(requestQuote({ organizationId: ORG, units: 5, contactName: "A", email: "ikke-epost", phone: null, message: null })).rejects.toThrow();
  });
});
