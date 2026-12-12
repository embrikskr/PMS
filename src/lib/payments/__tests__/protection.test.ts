import { beforeEach, describe, expect, it } from "vitest";
import { clearDemoOutbox, demoOutbox } from "@/lib/email";
import { captureDepositHold, processDepositHolds, releaseDepositHold } from "../deposits";
import { getCancellationPolicy, listCancellationPolicySettings, setCancellationPolicy } from "../policy-store";
import { describeProtection, getDamageProtection, protectionFromSetting, setDamageProtection } from "../protection";
import { dayToDate } from "../refunds";
import { completeDemoPayment, createPaymentRequest, previewPolicyRefund, refundForCancellation, startCheckout } from "../service";
import { DEMO_ORG_ID, getPaymentStore } from "../store";

beforeEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.VIPPS_CLIENT_ID;
  clearDemoOutbox();
});

// Starter på 100: …0001 er demo-organisasjonen.
let n = 100;
const org = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

const stay = { propertyName: "Testhytta", checkIn: "2027-02-10", checkOut: "2027-02-12", nights: 2, guests: 2 };
const lines = [
  { kind: "accommodation" as const, description: "2 netter", amount: 1000_00, quantity: 2 },
  { kind: "cleaning" as const, description: "Sluttrengjøring", amount: 500_00 },
];

async function pay(id: string) {
  await startCheckout(id, "stripe");
  return completeDemoPayment(id, true);
}

describe("avbestillingsregel per organisasjon og eiendom", () => {
  it("standard er moderat, kan settes per organisasjon og overstyres per eiendom", async () => {
    const o = org();
    expect((await getCancellationPolicy(o, "p1")).id).toBe("moderat");
    await setCancellationPolicy(o, null, "streng");
    await setCancellationPolicy(o, "p1", "fleksibel");
    expect((await getCancellationPolicy(o)).id).toBe("streng");
    expect((await getCancellationPolicy(o, "p1")).id).toBe("fleksibel");
    expect((await getCancellationPolicy(o, "p2")).id).toBe("streng");
    expect(await listCancellationPolicySettings(o)).toEqual({ defaultId: "streng", overrides: { p1: "fleksibel" } });
    await setCancellationPolicy(o, "p1", null);
    expect((await getCancellationPolicy(o, "p1")).id).toBe("streng");
    await expect(setCancellationPolicy(o, null, "tull" as never)).rejects.toThrow();
  });

  it("regelen ved kjøp lagres på betalingen og brukes selv om verten endrer regel etterpå", async () => {
    const o = org();
    await setCancellationPolicy(o, "p1", "fleksibel");
    const p = await createPaymentRequest({ organizationId: o, propertyId: "p1", guest: { name: "Kari" }, stay, lines });
    expect(p.cancellationPolicyId).toBe("fleksibel");
    await setCancellationPolicy(o, "p1", "ingen_refusjon");
    const paid = await pay(p.id);
    // 3 dager før innsjekk: fleksibel gir 100 %, den nye regelen ville gitt 0.
    const r = await previewPolicyRefund(paid, dayToDate("2027-02-07"));
    expect(r.policy.id).toBe("fleksibel");
    expect(r.amount).toBe(paid.capturedAmount);
  });
});

describe("skadegebyr", () => {
  it("legges på som egen linje, holdes utenfor besøksbidraget og refunderes ikke", async () => {
    // Demo-organisasjonen er mva-registrert i Tromsø (besøksbidrag). Innsjekk om 60 dager, så
    // testen ikke avhenger av dagens dato (alle regler gir full refusjon så tidlig).
    const d = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
    const stay = { propertyName: "Testhytta", checkIn: d(60), checkOut: d(62), nights: 2, guests: 2 };
    const without = await createPaymentRequest({ organizationId: DEMO_ORG_ID, propertyId: "fee-test", guest: { name: "Kari" }, stay, lines });
    await setDamageProtection(DEMO_ORG_ID, "fee-test", { mode: "fee", feeAmount: 250_00 });
    const prot = await getDamageProtection(DEMO_ORG_ID, "fee-test");
    expect(prot).toMatchObject({ mode: "fee", deposit: null, feeAmount: 250_00 });
    expect(prot.lines).toEqual([{ kind: "damage_fee", description: "Skadegebyr", amount: 250_00 }]);

    const p = await createPaymentRequest({ organizationId: DEMO_ORG_ID, propertyId: "fee-test", guest: { name: "Kari" }, stay, lines, damageProtection: prot });
    expect(p.amount).toBe(without.amount + 250_00);
    expect(p.quote.lodgingTax?.amount).toBe(without.quote.lodgingTax?.amount);
    expect(p.quote.lines.filter((l) => l.kind === "damage_fee")).toHaveLength(1);
    expect(p.protection).toEqual({ damageFee: 250_00, deposit: null });

    // Bookingsiden kan ha lagt linjen til selv: den skal ikke komme to ganger.
    const twice = await createPaymentRequest({ organizationId: DEMO_ORG_ID, propertyId: "fee-test", guest: { name: "Kari" }, stay, lines: [...lines, ...prot.lines], damageProtection: prot });
    expect(twice.amount).toBe(p.amount);

    const paid = await pay(p.id);
    const full = await previewPolicyRefund(paid);
    expect(full).toMatchObject({ pct: 100, nonRefundable: 250_00, amount: paid.capturedAmount - 250_00 });
    const half = await previewPolicyRefund(paid, dayToDate(d(60 - 8)));
    expect(half).toMatchObject({ pct: 50, amount: Math.round((paid.capturedAmount - 250_00) / 2) });
    const res = await refundForCancellation(p.id, {});
    expect(res.amount).toBe(paid.capturedAmount - 250_00);
    expect(res.payment.status).toBe("partially_refunded");
    expect(res.creditNote?.grossTotal).toBe(-(paid.capturedAmount - 250_00));
    await setDamageProtection(DEMO_ORG_ID, "fee-test", null);
  });

  it("verten kan eksplisitt refundere mer enn regelen, men aldri mer enn det som er trukket", async () => {
    const o = org();
    await setCancellationPolicy(o, null, "ingen_refusjon");
    const p = await createPaymentRequest({ organizationId: o, guest: { name: "Kari" }, stay, lines });
    const paid = await pay(p.id);
    expect((await previewPolicyRefund(paid)).amount).toBe(0);
    await expect(refundForCancellation(p.id, { overrideAmount: paid.capturedAmount + 1 })).rejects.toThrow(/høyere/);
    const none = await refundForCancellation(p.id, {});
    expect(none.amount).toBe(0);
    expect(none.refund).toBeNull();
    const more = await refundForCancellation(p.id, { overrideAmount: 700_00 });
    expect(more.amount).toBe(700_00);
    expect(more.payment.refundedAmount).toBe(700_00);
  });

  it("standard per organisasjon, overstyring per eiendom, og validering", async () => {
    const o = org();
    expect((await getDamageProtection(o, "p1")).mode).toBe("none");
    await setDamageProtection(o, null, { mode: "fee", feeAmount: 199_00 });
    await setDamageProtection(o, "p2", { mode: "none" });
    expect((await getDamageProtection(o, "p1")).feeAmount).toBe(199_00);
    expect((await getDamageProtection(o, "p2")).lines).toEqual([]);
    expect((await getDamageProtection(o, "p1", "en")).lines[0].description).toBe("Damage waiver fee");
    await expect(setDamageProtection(o, null, { mode: "fee", feeAmount: 0 })).rejects.toThrow();
    await expect(setDamageProtection(o, null, { mode: "deposit", depositAmount: 99_999_999 })).rejects.toThrow();
    expect(protectionFromSetting(null).mode).toBe("none");
    expect(describeProtection({ mode: "fee", deposit: null, feeAmount: 199_00 }, "nb", "NOK")[0]).toMatch(/refunderes ikke/);
  });
});

describe("depositum som reservasjon på kort (simulert uten Stripe)", () => {
  it("planlegges ved betaling, legges nær innsjekk, kan trekkes delvis med begrunnelse", async () => {
    const o = org();
    await setDamageProtection(o, null, { mode: "deposit", depositAmount: 3000_00, holdDaysBefore: 2, releaseDaysAfter: 3 });
    const prot = await getDamageProtection(o, null);
    expect(prot.deposit).toEqual({ amount: 3000_00, holdDaysBefore: 2, releaseDaysAfter: 3 });
    const p = await createPaymentRequest({ organizationId: o, guest: { name: "Kari" }, stay, lines, damageProtection: prot });
    // Depositumet er ikke en del av det gjesten betaler nå.
    expect(p.amount).toBe(2500_00);
    expect(p.quote.depositTotal).toBe(3000_00);
    const store = getPaymentStore();
    expect(await store.findDepositHoldByPayment(p.id)).toBeNull();

    await pay(p.id);
    const hold = (await store.findDepositHoldByPayment(p.id))!;
    expect(hold).toMatchObject({ status: "scheduled", amount: 3000_00, holdOn: "2027-02-08", releaseOn: "2027-02-15", stripePaymentMethodId: "pm_demo" });

    expect((await processDepositHolds("2027-02-07")).placed).toBe(0);
    expect((await processDepositHolds("2027-02-08")).placed).toBe(1);
    expect((await store.getDepositHold(hold.id))?.status).toBe("held");

    await expect(captureDepositHold(hold.id, 500_00, "  ", o)).rejects.toThrow(/begrunnelse/);
    await expect(captureDepositHold(hold.id, 3000_01, "Knust rute", o)).rejects.toThrow(/Beløpet/);
    await expect(captureDepositHold(hold.id, 500_00, "Knust rute", "annen-org")).rejects.toThrow(/Fant ikke/);
    const captured = await captureDepositHold(hold.id, 500_00, "Knust rute", o);
    expect(captured).toMatchObject({ status: "captured", capturedAmount: 500_00, captureReason: "Knust rute" });
    await expect(releaseDepositHold(hold.id, o)).rejects.toThrow();
  });

  it("frigis automatisk etter utsjekk, og avlyses når bookingen avbestilles", async () => {
    const o = org();
    await setDamageProtection(o, null, { mode: "deposit", depositAmount: 2000_00 });
    const prot = await getDamageProtection(o, null);
    const store = getPaymentStore();

    const a = await createPaymentRequest({ organizationId: o, guest: { name: "A" }, stay, lines, damageProtection: prot });
    await pay(a.id);
    const b = await createPaymentRequest({ organizationId: o, guest: { name: "B" }, stay, lines, damageProtection: prot });
    await pay(b.id);

    await refundForCancellation(b.id, {});
    expect((await store.findDepositHoldByPayment(b.id))?.status).toBe("cancelled");

    await processDepositHolds("2027-02-09");
    expect((await store.findDepositHoldByPayment(a.id))?.status).toBe("held");
    expect((await processDepositHolds("2027-02-14")).released).toBe(0);
    expect((await processDepositHolds("2027-02-15")).released).toBe(1);
    expect((await store.findDepositHoldByPayment(a.id))?.status).toBe("released");
  });

  it("uten avtalt depositum vises ingen depositum-linje", async () => {
    const o = org();
    const p = await createPaymentRequest({ organizationId: o, guest: { name: "Kari" }, stay, lines: [...lines, { kind: "deposit", description: "Depositum", amount: 1000_00 }] });
    expect(p.quote.depositTotal).toBe(0);
    expect(p.protection).toBeNull();
  });
});

describe("kvittering på e-post", () => {
  const receipts = () => demoOutbox().filter((m) => m.tag === "payment-receipt");

  it("sendes én gang når betalingen er bekreftet, på gjestens språk og bare om betalingen", async () => {
    const o = org();
    const p = await createPaymentRequest({ organizationId: o, guest: { name: "Anna Schmidt", email: "anna@example.com" }, stay, lines, guestLang: "de" });
    expect(receipts()).toHaveLength(0);
    const paid = await pay(p.id);
    expect(receipts()).toHaveLength(1);
    const mail = receipts()[0];
    expect([mail.to].flat()).toEqual(["anna@example.com"]);
    expect(mail.subject).toBe("Zahlungsquittung: Testhytta");
    expect(mail.text).toContain("Hallo Anna!");
    expect(mail.text).toContain(`/betal/${p.id}/kvittering?lang=de`);
    expect((await getPaymentStore().getPayment(p.id))?.receiptSentAt).toBeTruthy();

    // Refusjon eller ny synk sender ikke kvitteringen på nytt.
    await refundForCancellation(paid.id, { overrideAmount: 100_00 });
    expect(receipts()).toHaveLength(1);
  });

  it("kan slås av med sendReceipt: false, og sendes ikke uten e-postadresse", async () => {
    const o = org();
    const off = await createPaymentRequest({ organizationId: o, guest: { name: "Kari", email: "kari@example.com" }, stay, lines, sendReceipt: false });
    await pay(off.id);
    const noMail = await createPaymentRequest({ organizationId: o, guest: { name: "Ola" }, stay, lines });
    await pay(noMail.id);
    expect(receipts()).toHaveLength(0);
  });
});
