import { describe, expect, it } from "vitest";
import { vatRate } from "../../billing/tax";
import { managementFeeVatRate } from "../accounts";
import { annualReportCsv, computeAnnualReport } from "../annual";
import { cleanCustomRule, dayLimitStatus, defaultDayLimit, rentedNightsInYear } from "../compliance";
import { toCsv } from "../csv";
import { monthPeriod } from "../period";
import { computeOwnerStatement } from "../statement";
import type { AcctBooking, AcctExpense, AcctProperty, Owner } from "../types";

const owner: Owner = {
  id: "o1",
  name: "Familien Aas",
  kind: "person",
  email: null,
  phone: null,
  orgNumber: null,
  bankAccount: null,
  address: null,
  portalAccess: false,
  vatRegistered: false,
  createdAt: "2025-01-01",
  agreement: { commissionPercent: 20, commissionBase: "accommodation", cleaningFeeTo: "manager", channelFeesBorneBy: "owner", expenseMarkupPercent: 0, monthlyFee: 100_000, recognition: "checkout", payoutDay: 10, validFrom: "2025-01-01", model: "agent" },
};
const properties: AcctProperty[] = [
  { id: "p1", name: "Egen hytte", nickname: "Egen hytte", country: "NO", municipalityCode: null, municipality: null, ownerId: null },
  { id: "p2", name: "Aas-hytta", nickname: "Aas-hytta", country: "NO", municipalityCode: null, municipality: null, ownerId: "o1" },
];
let n = 0;
const b = (over: Partial<AcctBooking>): AcctBooking => ({
  id: `b${++n}`,
  code: `FJ-${n}`,
  propertyId: "p1",
  guestName: "Gjest",
  channel: "airbnb",
  checkIn: "2026-07-01",
  checkOut: "2026-07-05",
  nights: 4,
  status: "completed",
  kind: "reservation",
  accommodation: 800_000,
  cleaningFee: 100_000,
  extraFees: 0,
  taxes: 0,
  total: 900_000,
  channelFee: 120_000,
  ...over,
});
const e = (over: Partial<AcctExpense>): AcctExpense => ({ id: `e${++n}`, date: "2026-07-06", propertyId: "p1", category: "cleaning", description: "Vask", amount: 90_000, vatAmount: 18_000, billableToOwner: false, hasReceipt: true, ...over });

describe("årsoppsummering", () => {
  const bookings = [
    b({}),
    b({ channel: "direct", channelFee: 0, checkIn: "2026-08-01", checkOut: "2026-08-03", nights: 2, accommodation: 400_000, cleaningFee: 100_000 }),
    // Over nyttår: 2 av 4 netter i 2026.
    b({ propertyId: "p2", channel: "booking", checkIn: "2026-12-30", checkOut: "2027-01-03", nights: 4, accommodation: 1_000_000, cleaningFee: 100_000, channelFee: 150_000 }),
    b({ status: "cancelled" }),
    b({ kind: "owner_stay", propertyId: "p2" }),
  ];
  const expenses = [e({}), e({ category: "maintenance", amount: 250_000 }), e({ propertyId: "p2", category: "utilities", amount: 60_000 }), e({ date: "2025-12-31" }), e({ propertyId: null, category: "software", amount: 149_000 })];
  const report = computeAnnualReport({ properties, bookings, expenses, owners: [owner] }, 2026);

  it("summerer leieinntekt, gebyrer og utleiedøgn per eiendom og kanal", () => {
    const own = report.rows.find((r) => r.propertyId === "p1")!;
    expect(own).toMatchObject({ bookings: 2, nights: 6, rent: 1_200_000, cleaningFees: 200_000, channelFees: 120_000, cleaningCosts: 90_000, otherCosts: 250_000 });
    expect(own.channels.map((c) => [c.channel, c.rent, c.nights])).toEqual([
      ["airbnb", 800_000, 4],
      ["direct", 400_000, 2],
    ]);
  });

  it("fordeler opphold over nyttår per natt", () => {
    const aas = report.rows.find((r) => r.propertyId === "p2")!;
    expect(aas).toMatchObject({ bookings: 1, nights: 2, rent: 500_000, cleaningFees: 50_000, channelFees: 75_000, otherCosts: 60_000 });
    const next = computeAnnualReport({ properties, bookings, expenses, owners: [owner] }, 2027);
    expect(next.rows.find((r) => r.propertyId === "p2")).toMatchObject({ nights: 2, rent: 500_000 });
  });

  it("grupperer per eier og kan filtreres på én eier", () => {
    expect(report.owners.map((o) => [o.ownerName, o.properties, o.rent])).toEqual([
      ["Egne eiendommer", 1, 1_200_000],
      ["Familien Aas", 1, 500_000],
    ]);
    expect(report.totals.rent).toBe(1_700_000);
    expect(report.unassignedCosts).toBe(149_000);
    const one = computeAnnualReport({ properties, bookings, expenses, owners: [owner] }, 2026, { ownerId: "o1" });
    expect(one.rows.map((r) => r.propertyId)).toEqual(["p2"]);
    expect(computeAnnualReport({ properties, bookings, expenses, owners: [owner] }, 2026, { ownerId: "own" }).rows.map((r) => r.propertyId)).toEqual(["p1"]);
  });

  it("eksporterer CSV med semikolon, BOM og komma som desimaltegn", () => {
    const csv = annualReportCsv(report, "NOK");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("Egen;Egen hytte;Airbnb;1;4;8000,00;1000,00;1200,00;;");
    expect(csv).toContain("Totalt;;;3;8;17000,00;");
  });

  it("skriver kolonnetitler på valgt språk, med samme tall", () => {
    const fi = annualReportCsv(report, "NOK", "fi");
    expect(fi).toContain("Omistaja;Kohde;Kanava;Majoitukset;Vuokratut yöt;Vuokratulo;");
    expect(fi).toContain("Oma;Egen hytte;Airbnb;1;4;8000,00;1000,00;1200,00;;");
    expect(fi).toContain("Yhteensä;;;3;8;17000,00;");
  });
});

describe("csv", () => {
  it("siterer felt med semikolon og nøytraliserer formler", () => {
    const csv = toCsv([["a;b", '=SUM(A1)', "-12,50", 3.5]]);
    expect(csv).toBe('﻿"a;b";\'=SUM(A1);-12,50;3,5\r\n');
  });
});

describe("dagsteller", () => {
  it("teller utleide netter i kalenderåret", () => {
    const nights = rentedNightsInYear(
      [b({ propertyId: "p1" }), b({ propertyId: "p1", checkIn: "2026-12-30", checkOut: "2027-01-03", nights: 4 }), b({ propertyId: "p1", status: "cancelled" }), b({ propertyId: "p1", kind: "block" })],
      2026,
    );
    expect(nights.get("p1")).toBe(6);
  });

  it("varsler nær og ved grensen", () => {
    expect(dayLimitStatus(10, 0).level).toBe("none");
    expect(dayLimitStatus(40, 70)).toMatchObject({ level: "ok", remaining: 30 });
    expect(dayLimitStatus(60, 70).level).toBe("near");
    expect(dayLimitStatus(70, 70)).toMatchObject({ level: "reached", remaining: 0 });
    expect(dayLimitStatus(80, 70).level).toBe("reached");
  });

  it("har bare standardgrense for Danmark", () => {
    expect(defaultDayLimit("DK")).toBe(70);
    expect(defaultDayLimit("NO")).toBe(0);
    expect(defaultDayLimit("SE")).toBe(0);
    expect(defaultDayLimit("FI")).toBe(0);
  });
});

describe("egne avgifter: validering", () => {
  const base = { name: "Lokal avgift", municipalityCode: "1860", kind: "percent" as const, value: 3, validFrom: "2027-04-01" };
  it("normaliserer prosent og beløp", () => {
    expect(cleanCustomRule(base, "x")).toMatchObject({ id: "x", value: 3, municipalityCode: "1860", propertyIds: [], validTo: null, maxNights: null });
    expect(cleanCustomRule({ ...base, kind: "per_night", value: 25 }, "x").value).toBe(2_500);
  });
  it("avviser ugyldige regler", () => {
    expect(() => cleanCustomRule({ ...base, name: " " }, "x")).toThrow(/navn/);
    expect(() => cleanCustomRule({ ...base, value: 0 }, "x")).toThrow(/Satsen/);
    expect(() => cleanCustomRule({ ...base, value: 40 }, "x")).toThrow(/25 %/);
    expect(() => cleanCustomRule({ ...base, validFrom: "i morgen" }, "x")).toThrow(/Fra-dato/);
    expect(() => cleanCustomRule({ ...base, validTo: "2027-01-01" }, "x")).toThrow(/Til-dato/);
    expect(() => cleanCustomRule({ ...base, municipalityCode: "" }, "x")).toThrow(/Velg/);
  });
});

describe("mva per land", () => {
  it("overnatting: Norge 12 %, Sverige 12 %, Danmark 25 %, Finland 13,5 % fra 2026", () => {
    expect(vatRate("NO", "accommodation", "2026-12-12")).toBe(0.12);
    expect(vatRate("SE", "accommodation", "2026-12-12")).toBe(0.12);
    expect(vatRate("DK", "accommodation", "2026-12-12")).toBe(0.25);
    expect(vatRate("FI", "accommodation", "2026-12-12")).toBe(0.135);
    expect(vatRate("FI", "accommodation", "2025-06-01")).toBe(0.14);
  });

  it("forvaltningshonorar følger landets alminnelige sats", () => {
    expect(managementFeeVatRate("NO", "2026-12-12")).toBe(0.25);
    expect(managementFeeVatRate("SE", "2026-12-12")).toBe(0.25);
    expect(managementFeeVatRate("DK", "2026-12-12")).toBe(0.25);
    expect(managementFeeVatRate("FI", "2026-12-12")).toBe(0.255);
  });

  it("eieroppgjør bruker forvalterens land for mva på honorar", () => {
    const input = { owner, period: monthPeriod(2026, 12), properties, bookings: [b({ propertyId: "p2", checkIn: "2026-12-01", checkOut: "2026-12-05", accommodation: 1_000_000 })], expenses: [], managerVatRegistered: true };
    const no = computeOwnerStatement({ ...input, country: "NO" });
    const fi = computeOwnerStatement({ ...input, country: "FI" });
    expect(no.totals.commission).toBe(200_000);
    expect(no.totals.commissionVat).toBe(50_000);
    expect(fi.totals.commissionVat).toBe(51_000);
    expect(fi.totals.monthlyFeeVat).toBe(25_500);
    // Uten land er oppførselen som før (Norge).
    expect(computeOwnerStatement(input).totals.commissionVat).toBe(50_000);
  });
});
