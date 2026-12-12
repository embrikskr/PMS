import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBookingRepo } from "../index";
import { DEMO_SITE_SLUG } from "../demo-repo";
import { getPublicRepo } from "@/lib/data";
import { DemoRepo } from "@/lib/data/demo";
import { clearDemoOutbox, demoOutbox } from "@/lib/email";
import { recentErrors } from "@/lib/observability";
import { addDaysIso, todayIso } from "../dates";
import { getHoldStore, HOLD_MINUTES } from "../hold-store";
import { releaseExpiredHolds } from "../holds";
import { syncBookingWithPayment } from "../hooks";
import { resetLimits } from "../limits";
import { BookingError, quoteDirect, quoteWithTerms, reserve, sitePublished, type ReserveInput } from "../service";
import { setDamageProtection } from "@/lib/payments/protection";
import { PROVIDERS } from "@/lib/payments/providers";
import { completeDemoPayment, startCheckout, cancelPayment, refundPayment } from "@/lib/payments/service";
import { DEMO_ORG_ID, getPaymentStore } from "@/lib/payments/store";

beforeEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.VIPPS_CLIENT_ID;
  resetLimits();
  clearDemoOutbox();
});

/** Finn første ledige periode på n netter for en eiendom. */
async function freeRange(listingId: string, nights: number, startOffset = 100) {
  const repo = getBookingRepo();
  for (let i = startOffset; i < startOffset + 300; i++) {
    const a = addDaysIso(todayIso(), i);
    const b = addDaysIso(a, nights);
    if ((await repo.getBlockedNights(listingId, a, b)).length === 0) return [a, b] as const;
  }
  throw new Error("ingen ledig periode");
}

let seq = 0;
function input(listingId: string, a: string, b: string, over: Partial<ReserveInput> = {}): ReserveInput {
  seq++;
  return { slug: DEMO_SITE_SLUG, listingId, checkIn: a, checkOut: b, adults: 2, children: 0, guest: { name: `Gjest ${seq}`, email: `gjest${seq}@example.no` }, acceptTerms: true, ip: `10.0.0.${seq}`, ...over };
}

async function pay(paymentId: string) {
  await startCheckout(paymentId, "stripe");
  return completeDemoPayment(paymentId, true);
}

/** Skru klokka forbi fristen for et hold. */
async function expire(bookingId: string) {
  await getHoldStore().update(bookingId, { expiresAt: new Date(Date.now() - 1000).toISOString() });
}

async function bookingIdOf(paymentId: string) {
  return (await getPaymentStore().getPayment(paymentId))!.bookingId!;
}

describe("direktebooking", () => {
  it("avviser ugyldige forespørsler", async () => {
    const t = todayIso();
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, -3), t, 2)).reason).toMatch(/fortiden/);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, 10), addDaysIso(t, 11), 2)).reason).toMatch(/Minst/);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, 10), addDaysIso(t, 14), 99)).reason).toMatch(/maks/);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, 10), addDaysIso(t, 100), 2)).reason).toMatch(/Maks 60/);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, 900), addDaysIso(t, 904), 2)).reason).toMatch(/langt frem/);
    await expect(quoteDirect(DEMO_SITE_SLUG, "finnes-ikke", t, t, 1)).rejects.toThrow(/Fant ikke/);
    await expect(quoteDirect("ukjent-org", "p6", t, t, 1)).rejects.toThrow(/Fant ikke/);
  });

  it("svarer på gjestens språk", async () => {
    const t = todayIso();
    expect((await quoteDirect(DEMO_SITE_SLUG, "p6", addDaysIso(t, -3), t, 2, "en")).reason).toMatch(/past/);
    const [a, b] = await freeRange("p8", 3);
    const q = await quoteWithTerms(DEMO_SITE_SLUG, "p8", a, b, 2, "de");
    expect(q.quote?.lines[0].description).toMatch(/Nächte/);
    expect(q.terms.policy.lines.join(" ")).toMatch(/Stornierung/);
    expect(q.terms.termsUrl).toBe(`/book/${DEMO_SITE_SLUG}/vilkar?lang=de`);
    expect(q.terms.holdMinutes).toBe(HOLD_MINUTES);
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
    const res = await reserve(input("p1", a, b));
    expect(res.payUrl).toBe(`/betal/${res.paymentId}?lang=nb`);
    expect(Date.parse(res.expiresAt) - Date.now()).toBeGreaterThan((HOLD_MINUTES - 1) * 60_000);
    // Datoene er nå opptatt for andre
    expect((await quoteDirect(DEMO_SITE_SLUG, "p1", a, b, 2)).available).toBe(false);
    await expect(reserve(input("p1", a, b))).rejects.toMatchObject({ code: "just_taken", status: 409 });

    const payment = (await getPaymentStore().getPayment(res.paymentId))!;
    expect(payment.bookingId).toBeTruthy();
    await pay(payment.id);
    const booking = await getPublicRepo().getBookingByCode(res.bookingCode);
    expect(booking?.status).toBe("bekreftet");
    expect(booking?.paid).toBeGreaterThan(0);
    const hold = await getHoldStore().get(payment.bookingId!);
    expect(hold).toMatchObject({ status: "confirmed", policyId: "moderat", lang: "nb" });
    expect(hold?.termsAcceptedAt).toBeTruthy();
    expect(hold?.ipHash).not.toContain("10.0.0");
    // Fortsatt opptatt etter bekreftelse, også etter at holdets frist er passert
    await expire(payment.bookingId!);
    expect(await releaseExpiredHolds("p1")).toBe(0);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p1", a, b, 2)).available).toBe(false);
  });

  it("frigir datoene når verten avbryter betalingen", async () => {
    const [a, b] = await freeRange("p2", 2);
    const res = await reserve(input("p2", a, b));
    await cancelPayment(res.paymentId);
    expect((await quoteDirect(DEMO_SITE_SLUG, "p2", a, b, 1)).available).toBe(true);
    expect((await getHoldStore().get(await bookingIdOf(res.paymentId)))?.status).toBe("released");
  });

  it("validerer gjesteinfo og krever aksept av vilkår", async () => {
    const [a, b] = await freeRange("p3", 2);
    await expect(reserve(input("p3", a, b, { guest: { name: "", email: "x@y.no" } }))).rejects.toThrow(/navnet/);
    await expect(reserve(input("p3", a, b, { guest: { name: "A", email: "nei" } }))).rejects.toThrow(/e-post/);
    await expect(reserve(input("p3", a, b, { acceptTerms: false }))).rejects.toMatchObject({ code: "terms_required", status: 400 });
    await expect(reserve(input("p3", a, b, { acceptTerms: "ja" as unknown as boolean }))).rejects.toMatchObject({ code: "terms_required" });
    await expect(reserve(input("p3", a, b, { honeypot: "http://spam.example" }))).rejects.toBeInstanceOf(BookingError);
    // Ingenting av dette skal ha sperret datoene
    expect((await quoteDirect(DEMO_SITE_SLUG, "p3", a, b, 2)).available).toBe(true);
  });
});

describe("publisert nettside", () => {
  it("bookingflyten virker bare når nettsiden er publisert", async () => {
    const [a, b] = await freeRange("p8", 3, 250);
    expect(await sitePublished(DEMO_SITE_SLUG)).toBe(true);
    expect(recentErrors().some((e) => e.context.step === "site-published")).toBe(false);
    const repo = new DemoRepo();
    const before = (await getPublicRepo().getOrg(DEMO_SITE_SLUG))!.settings.website;
    await repo.updateOrgSettings({ website: { ...(before as object), published: null, unpublished: true } });
    try {
      expect(await sitePublished(DEMO_SITE_SLUG)).toBe(false);
      await expect(quoteDirect(DEMO_SITE_SLUG, "p8", a, b, 2)).rejects.toMatchObject({ status: 404 });
      await expect(reserve(input("p8", a, b))).rejects.toMatchObject({ status: 404, code: "not_found" });
    } finally {
      await repo.updateOrgSettings({ website: before });
    }
    expect((await quoteDirect(DEMO_SITE_SLUG, "p8", a, b, 2)).available).toBe(true);
  });
});

describe("hold som utløper", () => {
  it("utløpt hold blokkerer ikke, og ryddes bort", async () => {
    const [a, b] = await freeRange("p4", 3, 150);
    const res = await reserve(input("p4", a, b));
    const bookingId = await bookingIdOf(res.paymentId);
    const repo = getBookingRepo();
    expect((await repo.getBlockedNights("p4", a, b)).length).toBe(3);

    await expire(bookingId);
    // Filtreres bort ved lesing, også før ryddingen har kjørt
    expect(await repo.getBlockedNights("p4", a, b)).toEqual([]);
    // Cron/opportunistisk rydding avbestiller bookingen
    expect(await releaseExpiredHolds()).toBeGreaterThanOrEqual(1);
    expect((await getHoldStore().get(bookingId))?.status).toBe("expired");
    expect((await getPublicRepo().getBookingByCode(res.bookingCode))?.status).toBe("avbestilt");
    expect(await releaseExpiredHolds()).toBe(0);
    // En ny gjest kan booke de samme datoene
    const again = await reserve(input("p4", a, b));
    expect(again.bookingCode).not.toBe(res.bookingCode);
  });

  it("gjest som står i betalingen når fristen går ut får litt ekstra tid", async () => {
    const [a, b] = await freeRange("p8", 3, 300);
    const res = await reserve(input("p8", a, b));
    const bookingId = await bookingIdOf(res.paymentId);
    await startCheckout(res.paymentId, "stripe"); // betalingen er nå «pending»
    await expire(bookingId);
    expect(await releaseExpiredHolds("p8")).toBe(0);
    expect((await getBookingRepo().getBlockedNights("p8", a, b)).length).toBe(3);
    // Etter ekstratiden frigis datoene likevel
    await getHoldStore().update(bookingId, { expiresAt: new Date(Date.now() - 16 * 60_000).toISOString() });
    expect(await getBookingRepo().getBlockedNights("p8", a, b)).toEqual([]);
    expect(await releaseExpiredHolds("p8")).toBe(1);
  });

  it("betaling etter utløp bekreftes når datoene fortsatt er ledige", async () => {
    const [a, b] = await freeRange("p5", 3, 150);
    const res = await reserve(input("p5", a, b));
    const bookingId = await bookingIdOf(res.paymentId);
    await expire(bookingId);
    await releaseExpiredHolds("p5");
    expect((await quoteDirect(DEMO_SITE_SLUG, "p5", a, b, 2)).available).toBe(true);

    await pay(res.paymentId);
    expect((await getHoldStore().get(bookingId))?.status).toBe("confirmed");
    expect((await getPublicRepo().getBookingByCode(res.bookingCode))?.status).toBe("bekreftet");
    expect((await quoteDirect(DEMO_SITE_SLUG, "p5", a, b, 2)).available).toBe(false);
    expect(demoOutbox().filter((m) => m.tag === "booking-confirmation")).toHaveLength(1);
  });

  it("betaling etter utløp når datoene er tatt: ikke bekreftet, refundert automatisk, gjest og vert får e-post", async () => {
    await new DemoRepo().updateOrgSettings({ booking_email: "vert@example.no" });
    const [a, b] = await freeRange("p7", 3, 150);
    const first = await reserve(input("p7", a, b, { lang: "en" }));
    const firstId = await bookingIdOf(first.paymentId);
    await expire(firstId);
    const second = await reserve(input("p7", a, b)); // rydder det utløpte holdet og tar datoene
    await pay(second.paymentId);
    clearDemoOutbox();

    await pay(first.paymentId);
    const p = (await getPaymentStore().getPayment(first.paymentId))!;
    expect(p.status).toBe("refunded");
    expect(p.refundedAmount).toBe(p.capturedAmount);
    expect((await getHoldStore().get(firstId))?.status).toBe("released");
    expect((await getPublicRepo().getBookingByCode(first.bookingCode))?.status).toBe("avbestilt");
    expect((await getPublicRepo().getBookingByCode(second.bookingCode))?.status).toBe("bekreftet");
    const out = demoOutbox();
    expect(out.filter((m) => m.tag === "booking-confirmation")).toHaveLength(0);
    const guest = out.filter((m) => m.tag === "booking-late-refund");
    expect(guest).toHaveLength(1);
    expect(guest[0].subject).toMatch(/has been refunded/);
    expect(guest[0].text).toContain(first.bookingCode);
    const host = out.filter((m) => m.tag === "booking-late-refund-host");
    expect(host).toHaveLength(1);
    expect(host[0].to).toEqual(["vert@example.no"]);
    expect(host[0].text).toMatch(/refundert automatisk/);
    // Gjentatte webhooks: ingen ny refusjon, ingen nye e-poster, og bookingen bekreftes ikke.
    await syncBookingWithPayment(p);
    await syncBookingWithPayment({ ...p, status: "paid" });
    expect((await getPaymentStore().listRefunds(first.paymentId)).length).toBe(1);
    expect(demoOutbox().filter((m) => m.tag === "booking-late-refund")).toHaveLength(1);
    expect((await getPublicRepo().getBookingByCode(first.bookingCode))?.status).toBe("avbestilt");
    await new DemoRepo().updateOrgSettings({ booking_email: undefined });
  });

  it("feiler den automatiske refusjonen, står holdet som refund_needed og verten varsles", async () => {
    await new DemoRepo().updateOrgSettings({ booking_email: "vert@example.no" });
    const [a, b] = await freeRange("p7", 3, 200);
    const first = await reserve(input("p7", a, b));
    const firstId = await bookingIdOf(first.paymentId);
    await expire(firstId);
    const second = await reserve(input("p7", a, b));
    await pay(second.paymentId);
    clearDemoOutbox();

    const spy = vi.spyOn(PROVIDERS.demo, "refund").mockRejectedValue(new Error("Leverandøren svarte ikke"));
    try {
      await pay(first.paymentId);
    } finally {
      spy.mockRestore();
    }
    expect((await getHoldStore().get(firstId))?.status).toBe("refund_needed");
    expect((await getPaymentStore().getPayment(first.paymentId))?.refundedAmount).toBe(0);
    expect(recentErrors().some((e) => e.context.step === "late-payment-refund" && e.context.bookingId === firstId)).toBe(true);
    const alert = demoOutbox().filter((m) => m.tag === "booking-refund-needed");
    expect(alert).toHaveLength(1);
    expect(alert[0].to).toEqual(["vert@example.no"]);
    expect(demoOutbox().filter((m) => m.tag === "booking-late-refund")).toHaveLength(0);
    // Ny webhook prøver ikke på nytt av seg selv (ingen dobbel refusjon), og varsler ikke igjen.
    await syncBookingWithPayment((await getPaymentStore().getPayment(first.paymentId))!);
    expect(demoOutbox().filter((m) => m.tag === "booking-refund-needed")).toHaveLength(1);
    await new DemoRepo().updateOrgSettings({ booking_email: undefined });
  });
});

describe("refusjon og bookingstatus", () => {
  it("delvis refusjon bekrefter ikke en avbestilt booking på nytt, men oppdaterer betalt beløp", async () => {
    const [a, b] = await freeRange("p4", 3, 260);
    const res = await reserve(input("p4", a, b));
    const bookingId = await bookingIdOf(res.paymentId);
    const paid = await pay(res.paymentId);
    expect((await getPublicRepo().getBookingByCode(res.bookingCode))?.status).toBe("bekreftet");
    // Verten avbestiller i PMS-et og refunderer halvparten.
    await getPublicRepo().cancelBooking(bookingId, "Avbestilt av verten");
    const half = Math.floor(paid.capturedAmount / 2);
    const r = await refundPayment(res.paymentId, half, "Delvis refusjon");
    expect(r.payment.status).toBe("partially_refunded");
    expect((await getPublicRepo().getBookingByCode(res.bookingCode))?.status).toBe("avbestilt");
    expect((await getHoldStore().get(bookingId))?.paid).toBe(paid.capturedAmount - half);
    // Samme hendelse fra webhook en gang til: fortsatt avbestilt.
    await syncBookingWithPayment(r.payment);
    expect((await getPublicRepo().getBookingByCode(res.bookingCode))?.status).toBe("avbestilt");
  });
});

describe("skadegebyr og depositum", () => {
  it("skadegebyr legges i prisen, forklares før betaling og i bekreftelsen, og gjesten får bare én e-post", async () => {
    await setDamageProtection(DEMO_ORG_ID, "p1", { mode: "fee", feeAmount: 350_00 });
    try {
      const [a, b] = await freeRange("p1", 3, 300);
      const plain = await quoteWithTerms(DEMO_SITE_SLUG, "p2", a, b, 2, "en");
      expect(plain.terms.protection).toEqual([]);
      const q = await quoteWithTerms(DEMO_SITE_SLUG, "p1", a, b, 2, "en");
      const fee = q.quote!.lines.find((l) => l.kind === "damage_fee")!;
      expect(fee.gross).toBe(350_00);
      expect(q.terms.protection).toHaveLength(1);
      expect(q.terms.protection[0]).toMatch(/not refunded|non-refundable/i);

      const res = await reserve(input("p1", a, b, { lang: "en" }));
      const payment = (await getPaymentStore().getPayment(res.paymentId))!;
      expect(payment.amount).toBe(q.quote!.grossTotal);
      expect(payment.protection).toMatchObject({ damageFee: 350_00, deposit: null });
      expect(payment.guestLang).toBe("en");
      expect(payment.sendReceipt).toBe(false);
      expect(res.payUrl).toBe(`/betal/${res.paymentId}?lang=en`);

      await pay(res.paymentId);
      const mails = demoOutbox();
      expect(mails.filter((m) => m.tag === "payment-receipt")).toHaveLength(0);
      const conf = mails.filter((m) => m.tag === "booking-confirmation");
      expect(conf).toHaveLength(1);
      expect(conf[0].text).toContain(q.terms.protection[0]);
      expect(conf[0].text).toMatch(/Paid: /);
    } finally {
      await setDamageProtection(DEMO_ORG_ID, "p1", null);
    }
  });

  it("depositum står utenfor totalen og følger med betalingen", async () => {
    await setDamageProtection(DEMO_ORG_ID, "p1", { mode: "deposit", depositAmount: 3000_00 });
    try {
      const [a, b] = await freeRange("p1", 3, 330);
      const without = (await quoteDirect(DEMO_SITE_SLUG, "p2", a, b, 2)).quote!;
      expect(without.depositTotal).toBe(0);
      const q = await quoteWithTerms(DEMO_SITE_SLUG, "p1", a, b, 2);
      expect(q.quote!.depositTotal).toBe(3000_00);
      expect(q.quote!.lines.some((l) => l.kind === ("deposit" as string))).toBe(false);
      expect(q.terms.protection[0]).toMatch(/reserveres på kortet/);
      const res = await reserve(input("p1", a, b));
      const payment = (await getPaymentStore().getPayment(res.paymentId))!;
      expect(payment.amount).toBe(q.quote!.grossTotal);
      expect(payment.protection?.deposit?.amount).toBe(3000_00);
      await cancelPayment(res.paymentId);
    } finally {
      await setDamageProtection(DEMO_ORG_ID, "p1", null);
    }
  });
});

describe("samtidighet og misbruk", () => {
  it("to gjester som reserverer samme netter samtidig: bare én lykkes", async () => {
    const [a, b] = await freeRange("p3", 3, 150);
    const results = await Promise.allSettled([reserve(input("p3", a, b)), reserve(input("p3", a, b)), reserve(input("p3", addDaysIso(a, 1), addDaysIso(b, 1)))]);
    const ok = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(2);
    for (const f of failed) {
      expect(f.reason).toBeInstanceOf(BookingError);
      expect(f.reason).toMatchObject({ code: "just_taken", status: 409 });
      expect(f.reason.message).toMatch(/nettopp tatt/);
    }
    expect((await getHoldStore().listActive({ listingId: "p3" })).filter((h) => h.checkIn <= b && h.checkOut >= a)).toHaveLength(1);
  });

  it("begrenser antall ubetalte reservasjoner per e-post og per IP", async () => {
    const guest = { name: "Samme Gjest", email: "samme@example.no" };
    const starts = [200, 230, 260];
    const ranges = [];
    for (const s of starts) ranges.push(await freeRange("p6", 3, s));
    await reserve(input("p6", ...ranges[0], { guest }));
    await reserve(input("p6", ...ranges[1], { guest }));
    await expect(reserve(input("p6", ...ranges[2], { guest }))).rejects.toMatchObject({ code: "too_many_holds", status: 429 });

    const [a1, b1] = await freeRange("p6", 3, 300);
    const [a2, b2] = await freeRange("p6", 3, 330);
    const [a3, b3] = await freeRange("p6", 3, 360);
    await reserve(input("p6", a1, b1, { ip: "203.0.113.9" }));
    await reserve(input("p6", a2, b2, { ip: "203.0.113.9" }));
    await expect(reserve(input("p6", a3, b3, { ip: "203.0.113.9" }))).rejects.toMatchObject({ code: "too_many_holds" });
  });

  it("begrenser forsøk per e-post", async () => {
    const guest = { name: "Ivrig", email: "ivrig@example.no" };
    const [a, b] = await freeRange("p3", 2, 200);
    for (let i = 0; i < 5; i++) await reserve(input("p3", a, b, { guest, checkIn: "ugyldig" })).catch(() => {});
    await expect(reserve(input("p3", a, b, { guest }))).rejects.toMatchObject({ code: "rate_limited", status: 429 });
  });
});

describe("bekreftelse på e-post", () => {
  it("sendes én gang til gjesten på gjestens språk, og verten varsles", async () => {
    await new DemoRepo().updateOrgSettings({ booking_email: "vert@example.no" });
    const [a, b] = await freeRange("p2", 3, 200);
    const res = await reserve(input("p2", a, b, { lang: "en", guest: { name: "Emma Smith", email: "emma@example.com" } }));
    expect(demoOutbox()).toHaveLength(0); // ingenting før betaling
    const paid = await pay(res.paymentId);

    const guestMails = demoOutbox().filter((m) => m.tag === "booking-confirmation");
    expect(guestMails).toHaveLength(1);
    const mail = guestMails[0];
    expect(mail.to).toEqual(["emma@example.com"]);
    expect(mail.subject).toMatch(/Your booking is confirmed/);
    expect(mail.replyTo).toBe("vert@example.no");
    expect(mail.text).toContain(res.bookingCode);
    expect(mail.text).toMatch(/Hi Emma!/);
    expect(mail.text).toMatch(/Paid: /);
    expect(mail.text).toMatch(/Full refund if you cancel/);
    expect(mail.text).toMatch(/\/guide\/[\w-]+\?b=/);
    expect(mail.html).toContain(res.bookingCode);

    const hostMails = demoOutbox().filter((m) => m.tag === "booking-host-notice");
    expect(hostMails).toHaveLength(1);
    expect(hostMails[0].to).toEqual(["vert@example.no"]);
    expect(hostMails[0].subject).toMatch(/Ny direktebooking/);

    // Gjentatt webhook for samme betaling: ingen nye e-poster
    await syncBookingWithPayment(paid);
    await syncBookingWithPayment(paid);
    expect(demoOutbox().filter((m) => m.tag === "booking-confirmation")).toHaveLength(1);
    expect(demoOutbox().filter((m) => m.tag === "booking-host-notice")).toHaveLength(1);
    await new DemoRepo().updateOrgSettings({ booking_email: undefined });
  });
});

describe("betaling for upublisert nettside", () => {
  it("en reservasjon kan ikke betales etter at nettsiden er avpublisert", async () => {
    const [a, b] = await freeRange("p8", 3, 300);
    const res = await reserve(input("p8", a, b));
    const repo = new DemoRepo();
    const before = (await getPublicRepo().getOrg(DEMO_SITE_SLUG))!.settings.website;
    await repo.updateOrgSettings({ website: { ...(before as object), published: null, unpublished: true } });
    try {
      await expect(startCheckout(res.paymentId, "stripe")).rejects.toMatchObject({ status: 410 });
    } finally {
      await repo.updateOrgSettings({ website: before });
    }
    await pay(res.paymentId);
    expect((await getPublicRepo().getBookingByCode(res.bookingCode))?.status).toBe("bekreftet");
  });
});
