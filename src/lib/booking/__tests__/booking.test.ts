import { beforeEach, describe, expect, it } from "vitest";
import { getBookingRepo } from "../index";
import { DEMO_SITE_SLUG } from "../demo-repo";
import { getPublicRepo } from "@/lib/data";
import { addDaysIso, todayIso } from "../dates";
import { quoteDirect, reserve } from "../service";
import { completeDemoPayment, startCheckout, cancelPayment } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";

beforeEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.VIPPS_CLIENT_ID;
});

/** Finn første ledige periode på n netter for en eiendom. */
async function freeRange(listingId: string, nights: number, startOffset = 100) {
  const repo = getBookingRepo();
  for (let i = startOffset; i < startOffset + 200; i++) {
    const a = addDaysIso(todayIso(), i);
    const b = addDaysIso(a, nights);
    if ((await repo.getBlockedNights(listingId, a, b)).length === 0) return [a, b] as const;
  }
  throw new Error("ingen ledig periode");
}

describe("direktebooking", () => {
  it("avviser ugyldige forespørsler", async () => {
    const t = todayIso();
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, -3), t, 2)).reason).toMatch(/fortiden/);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, 10), addDaysIso(t, 11), 2)).reason).toMatch(/Minst/);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, 10), addDaysIso(t, 14), 99)).reason).toMatch(/maks/);
    await expect(quoteDirect(DEMO_SITE_SLUG, "finnes-ikke", t, t, 1)).rejects.toThrow(/Fant ikke/);
  });

  it("legger på besøksbidrag i Tromsø fra 2027", async () => {
    const [a, b] = await freeRange("p6", 3, 400);
    const q = await quoteDirect(DEMO_SITE_SLUG, "p6", a, b, 2);
    expect(q.available).toBe(true);
    expect(q.quote?.lodgingTax?.rule.municipality).toBe("Tromsø");
    expect(q.quote?.currency).toBe("NOK");
  });

  it("svensk eiendom får SEK og svensk moms", async () => {
    const [a, b] = await freeRange("p8", 3);
    const q = await quoteDirect(DEMO_SITE_SLUG, "p8", a, b, 2);
    expect(q.quote?.currency).toBe("SEK");
    expect(q.quote?.vatLabel).toBe("Moms");
    expect(q.quote?.lodgingTax).toBeNull();
  });

  it("reserverer, holder datoene, bekrefter ved betaling", async () => {
    const [a, b] = await freeRange("p1", 3);
    const res = await reserve({ slug: DEMO_SITE_SLUG, listingId: "p1", checkIn: a, checkOut: b, adults: 2, children: 0, guest: { name: "Ola", email: "ola@example.no" } });
    expect(res.payUrl).toBe(`/betal/${res.paymentId}`);
    // Datoene er nå opptatt for andre
    expect((await quoteDirect(DEMO_SITE_SLUG, "p1", a, b, 2)).available).toBe(false);
    await expect(
      reserve({ slug: DEMO_SITE_SLUG, listingId: "p1", checkIn: a, checkOut: b, adults: 1, children: 0, guest: { name: "Kari", email: "kari@example.no" } }),
    ).rejects.toThrow(/booket/);

    const payment = (await getPaymentStore().getPayment(res.paymentId))!;
    expect(payment.bookingId).toBeTruthy();
    await startCheckout(payment.id, "stripe");
    await completeDemoPayment(payment.id, true);
    const booking = await getPublicRepo().getBookingByCode(res.bookingCode);
    expect(booking?.status).toBe("bekreftet");
    expect(booking?.paid).toBeGreaterThan(0);
    // Fortsatt opptatt etter bekreftelse
    expect((await quoteDirect(DEMO_SITE_SLUG, "p1", a, b, 2)).available).toBe(false);
  });

  it("frigir datoene når verten avbryter betalingen", async () => {
    const [a, b] = await freeRange("p2", 2);
    const res = await reserve({ slug: DEMO_SITE_SLUG, listingId: "p2", checkIn: a, checkOut: b, adults: 1, children: 0, guest: { name: "Per", email: "per@example.no" } });
    await cancelPayment(res.paymentId);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p2", a, b, 1)).available).toBe(true);
  });

  it("validerer gjesteinfo", async () => {
    const [a, b] = await freeRange("p3", 2);
    await expect(reserve({ slug: DEMO_SITE_SLUG, listingId: "p3", checkIn: a, checkOut: b, adults: 1, children: 0, guest: { name: "", email: "x@y.no" } })).rejects.toThrow(/navnet/);
    await expect(reserve({ slug: DEMO_SITE_SLUG, listingId: "p3", checkIn: a, checkOut: b, adults: 1, children: 0, guest: { name: "A", email: "nei" } })).rejects.toThrow(/e-post/);
  });
});
