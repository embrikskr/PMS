import { beforeEach, describe, expect, it } from "vitest";
import { addonLine, frostRisk, powerCost } from "./calc";
import { parseMet, snowCm, minTemp, type ForecastPoint } from "./weather";
import { addonShop, addonShopLink, adjustWood, placeAddonOrder, recordMeter, runCabinChecks } from "./service";
import { getCabinStore, resetCabinStore } from "./store";
import { DEMO_ORG_ID, listBookings, listTasks, getProperty } from "@/lib/ops/source";
import { completeDemoPayment, startCheckout } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import { signLink, verifyLink } from "@/lib/ops/sign";
import { zonedTime, isoDay } from "@/lib/ops/time";

describe("beregninger", () => {
  it("tillegg per person begrenses til antall gjester", () => {
    expect(addonLine({ id: "a", name: "Sengetøy", price: 250, unit: "per_person", vatKind: "mandatory_fee" }, 9, { nights: 3, guests: 4 })).toMatchObject({ quantity: 4, total: 1000 });
    expect(addonLine({ id: "a", name: "Kajakk", price: 450, unit: "per_natt", vatKind: "extra_service" }, 1, { nights: 3, guests: 4 })).toMatchObject({ quantity: 3, total: 1350 });
  });
  it("strøm etter forbruk med inkludert kvote", () => {
    expect(powerCost({ powerBilling: "etter_forbruk", kwhPrice: 1.5, includedKwhPerNight: 30 }, 1000, 1250, 5)).toEqual({ used: 250, included: 150, billable: 100, amount: 150 });
    expect(powerCost({ powerBilling: "inkludert", kwhPrice: 1.5, includedKwhPerNight: 30 }, 1000, 1250, 5).amount).toBe(0);
    expect(powerCost({ powerBilling: "etter_forbruk", kwhPrice: 1.5, includedKwhPerNight: 30 }, 1300, 1250, 5).used).toBe(0);
  });
  it("frostvakt bryr seg ikke om tømt sommervann", () => {
    expect(frostRisk({ waterType: "helår", frostAlertC: -15 }, -18)).toBe(true);
    expect(frostRisk({ waterType: "sommervann", frostAlertC: -15 }, -25)).toBe(false);
    expect(frostRisk({ waterType: "helår", frostAlertC: -15 }, -10)).toBe(false);
  });
});

describe("værvarsel", () => {
  it("leser MET-formatet uten å telle nedbør dobbelt og regner snø", () => {
    const series = [
      { time: "2027-01-10T00:00:00Z", data: { instant: { details: { air_temperature: -3 } }, next_1_hours: { details: { precipitation_amount: 2 } }, next_6_hours: { details: { precipitation_amount: 9 } } } },
      { time: "2027-01-10T01:00:00Z", data: { instant: { details: { air_temperature: 2 } }, next_1_hours: { details: { precipitation_amount: 3 } }, next_6_hours: { details: { precipitation_amount: 9 } } } },
      { time: "2027-01-10T02:00:00Z", data: { instant: { details: { air_temperature: -8 } }, next_6_hours: { details: { precipitation_amount: 6 } } } },
      { time: "2027-01-10T08:00:00Z", data: { instant: { details: { air_temperature: -12 } }, next_6_hours: { details: { precipitation_amount: 0 } } } },
    ];
    const pts = parseMet({ properties: { timeseries: series } });
    expect(pts.map((p) => p.precipMm)).toEqual([2, 3, 6, 0]);
    expect(snowCm(pts, new Date("2027-01-09T00:00:00Z"), new Date("2027-01-11T00:00:00Z"))).toBe(8);
    expect(minTemp(pts, new Date("2027-01-09T00:00:00Z"), new Date("2027-01-11T00:00:00Z"))).toBe(-12);
  });
});

describe("signerte lenker", () => {
  it("avviser endret, utløpt eller feil formål", () => {
    const t = signLink("addons", "org:b1", 1, Date.UTC(2027, 0, 1));
    expect(verifyLink("addons", t, Date.UTC(2027, 0, 1))).toBe("org:b1");
    expect(verifyLink("staff", t, Date.UTC(2027, 0, 1))).toBeNull();
    expect(verifyLink("addons", t, Date.UTC(2027, 0, 3))).toBeNull();
    expect(verifyLink("addons", t.slice(0, -2) + "xx", Date.UTC(2027, 0, 1))).toBeNull();
  });
});

describe("hyttedrift (demo)", () => {
  beforeEach(() => resetCabinStore());

  it("gjesten bestiller tillegg, betaler, og oppgaver lages", async () => {
    const now = new Date();
    const b = (await listBookings(DEMO_ORG_ID)).find((x) => x.propertyId === "p1" && x.status === "bekreftet" && +x.checkIn - +now > 3 * 86400000)!;
    expect(b).toBeTruthy();
    const token = addonShopLink(DEMO_ORG_ID, b.id, b.checkOut).split("/tillegg/")[1];
    const shop = await addonShop(token);
    const stamp = shop.addons.find((a) => a.name.includes("stamp"))!;
    const bed = shop.addons.find((a) => a.name.includes("Sengetøy"))!;
    const { order, payUrl } = await placeAddonOrder(token, { [stamp.id]: 1, [bed.id]: 2 });
    expect(order.total).toBe(1200 + 250 * Math.min(2, b.adults + b.children));
    expect(payUrl).toContain("/betal/");
    // Tilleggsbetalingen må aldri styre selve bookingen (bekrefte/frigi den).
    expect((await getPaymentStore().getPayment(order.paymentId!))?.bookingId ?? null).toBeNull();
    const before = (await listTasks(DEMO_ORG_ID)).length;
    await startCheckout(order.paymentId!, "stripe");
    await completeDemoPayment(order.paymentId!, true);
    const saved = await getCabinStore().getOrder(order.id);
    expect(saved?.status).toBe("betalt");
    expect(saved?.taskIds).toHaveLength(2);
    expect((await listTasks(DEMO_ORG_ID)).length).toBe(before + 2);
    const p = (await getProperty(DEMO_ORG_ID, "p1"))!;
    const stampTask = (await listTasks(DEMO_ORG_ID)).find((t) => t.id === saved!.taskIds[0])!;
    // Datalaget lagrer frist som dato; stampen skal være klar ankomstdagen.
    expect(isoDay(new Date(stampTask.due))).toBe(isoDay(new Date(zonedTime(isoDay(b.checkIn), p.checkInTime, p.timezone).getTime() - 4 * 3600e3)));
  });

  it("lav vedbeholdning gir én påfyllsoppgave", async () => {
    const r1 = await adjustWood(DEMO_ORG_ID, "p6", -10, "Kari");
    expect(r1.stock).toBe(2);
    expect(r1.task?.type).toBe("Påfyll");
    const r2 = await adjustWood(DEMO_ORG_ID, "p6", -1, "Kari");
    expect(r2.task).toBeNull();
  });

  it("strømforbruk per booking", async () => {
    const b = (await listBookings(DEMO_ORG_ID)).find((x) => x.propertyId === "p4" && x.status !== "avbestilt")!;
    await recordMeter(DEMO_ORG_ID, { propertyId: "p4", bookingId: b.id, phase: "inn", kwh: 20000, by: "Kari" });
    const { usage } = await recordMeter(DEMO_ORG_ID, { propertyId: "p4", bookingId: b.id, phase: "ut", kwh: 20000 + 25 * b.nights + 40, by: "Kari" });
    expect(usage).toMatchObject({ billable: 40, amount: 64 });
  });

  it("brøyting og frostvakt ut fra værvarselet", async () => {
    const now = new Date();
    const fake = async (): Promise<ForecastPoint[]> =>
      Array.from({ length: 96 }, (_, h) => ({ time: new Date(now.getTime() + h * 3600e3).toISOString(), temp: -20, precipMm: 0.5, hours: 1 }));
    const res = await runCabinChecks(DEMO_ORG_ID, now, fake);
    const all = res.flatMap((r) => r.created.map((c) => c.type));
    // Minst én hytte har ankomst innen 3 døgn eller står tom i demodataene.
    expect(all.some((t) => t === "brøyting" || t === "frost")).toBe(true);
    const again = await runCabinChecks(DEMO_ORG_ID, now, fake);
    expect(again.flatMap((r) => r.created).filter((c) => c.type !== "ved")).toEqual([]);
  });
});
