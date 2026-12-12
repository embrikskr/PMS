import { describe, expect, it } from "vitest";
import { DEFAULT_ACCOUNTS } from "../accounts";
import { amountNo, exportJournal } from "../export";
import { buildJournal, trialBalance, unbalanced } from "../ledger";
import { monthPeriod, nightsInPeriod, vatDueDate, vatTerm } from "../period";
import { computeLodgingTaxReport, computeVatReport, type AccountingData } from "../reports";
import { computeOwnerStatement } from "../statement";
import type { AcctBooking, AcctExpense, AcctProperty, Owner } from "../types";

const props: AcctProperty[] = [
  { id: "p1", name: "Fjordhytta", nickname: "Fjordhytta", country: "NO", municipalityCode: "4640", municipality: "Sogndal", ownerId: "o1" },
  { id: "p2", name: "Nordlys", nickname: "Nordlys", country: "NO", municipalityCode: "5501", municipality: "Tromsø", ownerId: null },
];

const owner: Owner = {
  id: "o1",
  name: "Familien Aas",
  kind: "person",
  email: null,
  phone: null,
  orgNumber: null,
  bankAccount: "1503.12.34567",
  address: null,
  portalAccess: true,
  vatRegistered: false,
  createdAt: "2025-01-01",
  agreement: {
    commissionPercent: 20,
    commissionBase: "accommodation",
    cleaningFeeTo: "manager",
    channelFeesBorneBy: "owner",
    expenseMarkupPercent: 10,
    monthlyFee: 0,
    recognition: "checkout",
    payoutDay: 10,
    validFrom: "2025-01-01",
    model: "agent",
  },
};

const booking = (over: Partial<AcctBooking>): AcctBooking => ({
  id: "b1",
  code: "FJ-1",
  propertyId: "p1",
  guestName: "Ola",
  channel: "airbnb",
  checkIn: "2026-11-10",
  checkOut: "2026-11-13",
  nights: 3,
  status: "completed",
  kind: "reservation",
  accommodation: 900_000, // 9 000 kr
  cleaningFee: 120_000,
  extraFees: 0,
  taxes: 0,
  total: 1_020_000,
  channelFee: 139_500,
  ...over,
});

const expense = (over: Partial<AcctExpense>): AcctExpense => ({
  id: "e1",
  date: "2026-11-05",
  propertyId: "p1",
  category: "maintenance",
  description: "Rørlegger",
  amount: 250_000,
  vatAmount: 50_000,
  billableToOwner: true,
  hasReceipt: true,
  ...over,
});

const data = (bookings: AcctBooking[], expenses: AcctExpense[] = []): AccountingData => ({
  settings: { orgName: "Test AS", orgNumber: null, country: "NO", currency: "NOK", vatRegistered: true, pricesIncludeVat: true, accounts: DEFAULT_ACCOUNTS },
  owners: [owner],
  properties: props,
  bookings,
  expenses,
});

const nov = monthPeriod(2026, 11);

describe("perioder", () => {
  it("lager måned og termin", () => {
    expect(nov).toMatchObject({ from: "2026-11-01", to: "2026-12-01" });
    expect(monthPeriod(2026, 12).to).toBe("2027-01-01");
    expect(vatTerm(2026, 6)).toMatchObject({ from: "2026-11-01", to: "2027-01-01" });
    expect(vatDueDate(2026, 6)).toBe("2027-02-10");
    expect(vatDueDate(2026, 3)).toBe("2026-08-31");
  });
  it("teller netter i periode", () => {
    expect(nightsInPeriod("2026-11-29", "2026-12-03", nov)).toBe(2);
  });
});

describe("eieroppgjør", () => {
  it("trekker honorar, kanalprovisjon og utlegg med påslag", () => {
    const st = computeOwnerStatement({ owner, period: nov, properties: props, bookings: [booking({})], expenses: [expense({})], managerVatRegistered: true });
    expect(st.bookings).toHaveLength(1);
    const t = st.totals;
    expect(t.revenue).toBe(900_000); // vaskegebyr går til forvalter
    expect(t.channelFees).toBe(139_500);
    expect(t.commission).toBe(180_000);
    expect(t.commissionVat).toBe(45_000);
    expect(t.expenses).toBe(250_000 + 25_000 + 6_250); // 10 % påslag + 25 % mva på påslaget
    expect(t.payout).toBe(900_000 - 139_500 - 180_000 - 45_000 - 281_250);
    expect(st.payoutDate).toBe("2026-12-10");
  });

  it("bruker utsjekk-regelen: utsjekk 1. desember hører til november", () => {
    const st = computeOwnerStatement({ owner, period: nov, properties: props, bookings: [booking({ checkIn: "2026-11-28", checkOut: "2026-12-01" })], expenses: [], managerVatRegistered: false });
    expect(st.totals.bookings).toBe(1);
    expect(st.totals.commissionVat).toBe(0);
  });

  it("fordeler per natt med recognition=nights", () => {
    const o = { ...owner, agreement: { ...owner.agreement, recognition: "nights" as const } };
    const st = computeOwnerStatement({ owner: o, period: nov, properties: props, bookings: [booking({ checkIn: "2026-11-29", checkOut: "2026-12-03", nights: 4, accommodation: 400_000 })], expenses: [], managerVatRegistered: false });
    expect(st.bookings[0].nights).toBe(2);
    expect(st.totals.revenue).toBe(200_000);
  });

  it("ignorerer avbestilte bookinger og eieropphold", () => {
    const st = computeOwnerStatement({ owner, period: nov, properties: props, bookings: [booking({ status: "cancelled" }), booking({ id: "b2", kind: "owner_stay" })], expenses: [], managerVatRegistered: false });
    expect(st.totals.bookings).toBe(0);
  });

  it("honorar av netto etter kanalprovisjon", () => {
    const o = { ...owner, agreement: { ...owner.agreement, commissionBase: "net_of_channel_fees" as const } };
    const st = computeOwnerStatement({ owner: o, period: nov, properties: props, bookings: [booking({})], expenses: [], managerVatRegistered: false });
    expect(st.totals.commission).toBe(Math.round((900_000 + 120_000 - 139_500) * 0.2));
  });
});

describe("mva og besøksbidrag", () => {
  it("rapporterer honorar (25 %) og inngående mva", () => {
    const rep = computeVatReport(data([booking({})], [expense({ billableToOwner: false })]), 2026, 6);
    const out25 = rep.rows.find((r) => r.code === "3")!;
    expect(out25.base).toBe(180_000 + 120_000 / 1.25);
    const inn = rep.rows.find((r) => r.code === "1")!;
    expect(inn.vat).toBe(50_000);
    expect(rep.payable).toBe(rep.outputVat - rep.inputVat);
  });

  it("egen eiendom gir utgående mva 12 %", () => {
    const rep = computeVatReport(data([booking({ propertyId: "p2" })]), 2026, 6);
    const low = rep.rows.find((r) => r.code === "33")!;
    expect(low.base + low.vat).toBe(1_020_000);
  });

  it("beregner besøksbidrag i Tromsø fra 2027, ikke før", () => {
    const b2026 = booking({ propertyId: "p2", checkIn: "2026-12-20", checkOut: "2026-12-23" });
    const b2027 = booking({ id: "b2", code: "FJ-2", propertyId: "p2", checkIn: "2027-01-05", checkOut: "2027-01-08" });
    const dec = computeLodgingTaxReport(data([b2026]), monthPeriod(2026, 12));
    expect(dec.total).toBe(0);
    const jan = computeLodgingTaxReport(data([b2027]), monthPeriod(2027, 1));
    expect(jan.rows[0].municipality).toBe("Tromsø");
    // 3 % av (9 000 + 1 200) / 1,12
    expect(jan.total).toBe(Math.round((1_020_000 / 1.12) * 0.03));
  });

  it("fritar opphold på 30 netter eller mer", () => {
    const long = booking({ propertyId: "p2", checkIn: "2027-01-05", checkOut: "2027-02-04", nights: 30 });
    const rep = computeLodgingTaxReport(data([long]), monthPeriod(2027, 1));
    expect(rep.total).toBe(0);
    expect(rep.longStays).toBe(1);
  });
});

describe("bokføring og eksport", () => {
  const d = data([booking({}), booking({ id: "b2", code: "FJ-2", propertyId: "p2" }), booking({ id: "b3", code: "FJ-3", propertyId: "p2", checkIn: "2027-01-05", checkOut: "2027-01-08" })], [expense({}), expense({ id: "e2", billableToOwner: false, propertyId: null, category: "software" })]);

  it("alle bilag balanserer", () => {
    for (const period of [nov, monthPeriod(2026, 12), monthPeriod(2027, 1)]) {
      const j = buildJournal(d, period);
      expect(unbalanced(j)).toEqual([]);
    }
    const tb = trialBalance(buildJournal(d, nov), "2700", "2710");
    expect(tb.reduce((s, r) => s + r.balance, 0)).toBe(0);
  });

  it("skyldig eier i hovedbok stemmer med oppgjøret", () => {
    const j = buildJournal(d, nov);
    const st = computeOwnerStatement({ owner, period: nov, properties: props, bookings: d.bookings, expenses: d.expenses, managerVatRegistered: true });
    const owed = -j.flatMap((e) => e.lines).filter((l) => l.account === "2410").reduce((s, l) => s + l.amount, 0);
    expect(owed).toBe(st.totals.payout);
  });

  it("utbetaling til eier bokføres måneden etter", () => {
    const j = buildJournal(d, monthPeriod(2026, 12));
    const payout = j.find((e) => e.kind === "owner_payout")!;
    expect(payout.date).toBe("2026-12-10");
    expect(payout.lines[1].account).toBe("1920");
  });

  it("formaterer beløp og eksporterer CSV", () => {
    expect(amountNo(123456)).toBe("1234,56");
    expect(amountNo(-5)).toBe("-0,05");
    const j = buildJournal(d, nov);
    const tx = exportJournal(j, "tripletex", DEFAULT_ACCOUNTS);
    expect(tx.startsWith("﻿Bilagsnummer;Dato;Beskrivelse;Kontonummer;Mva-kode;Beløp;Avdeling")).toBe(true);
    const hb = exportJournal(j, "hovedbok", DEFAULT_ACCOUNTS);
    expect(hb).toContain(";2700;");
    const fk = exportJournal(j, "fiken", DEFAULT_ACCOUNTS);
    expect(fk.split("\r\n")[0]).toContain("Debetkonto;Kreditkonto");
  });

  it("nøytraliserer formler i CSV", () => {
    const j = buildJournal(data([booking({ code: "=HYPERLINK(1)" })]), nov);
    const csv = exportJournal(j, "tripletex", DEFAULT_ACCOUNTS);
    expect(csv).not.toMatch(/;=HYPERLINK/);
  });
});
