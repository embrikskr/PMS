import { describe, expect, it } from "vitest";
import { allocate, formatMoney } from "../money";
import { findLodgingTaxRule, quoteStay, splitRefundByVat, vatRate } from "../tax";
import { PLANS, applicationFeeFor, directBookingFeeBps, planPrice, getPlan, planFromLookupKey } from "../plans";

describe("vatRate", () => {
  it("bruker 12 % på overnatting i Norge og 25 % på tilleggstjenester", () => {
    expect(vatRate("NO", "accommodation", "2026-06-01")).toBe(0.12);
    expect(vatRate("NO", "cleaning", "2026-06-01")).toBe(0.12);
    expect(vatRate("NO", "extra_service", "2026-06-01")).toBe(0.25);
  });
  it("følger finske satsendringer over tid", () => {
    expect(vatRate("FI", "accommodation", "2024-12-31")).toBe(0.1);
    expect(vatRate("FI", "accommodation", "2025-06-01")).toBe(0.14);
    expect(vatRate("FI", "accommodation", "2026-01-01")).toBe(0.135);
    expect(vatRate("FI", "extra_service", "2026-01-01")).toBe(0.255);
  });
  it("Danmark har 25 % på ferieboliger", () => {
    expect(vatRate("DK", "accommodation", "2026-01-01")).toBe(0.25);
  });
});

describe("besøksbidrag", () => {
  it("gjelder i Tromsø fra 2027 for opphold under 30 netter", () => {
    expect(findLodgingTaxRule("5501", "2026-12-31", 3)).toBeNull();
    expect(findLodgingTaxRule("5501", "2027-01-01", 3)?.municipality).toBe("Tromsø");
    expect(findLodgingTaxRule("5501", "2027-02-01", 30)).toBeNull();
    expect(findLodgingTaxRule("0301", "2027-02-01", 3)).toBeNull();
  });
  it("respekterer sesong som går over nyttår", () => {
    const rules = [{ municipalityCode: "9999", municipality: "Test", rate: 0.03, effectiveFrom: "2027-01-01", maxNights: 30, season: { from: "11-01", to: "03-31" } }];
    expect(findLodgingTaxRule("9999", "2027-12-15", 2, rules)).not.toBeNull();
    expect(findLodgingTaxRule("9999", "2027-07-15", 2, rules)).toBeNull();
  });
});

describe("quoteStay", () => {
  it("regner ut mva-andel av priser inkl. mva", () => {
    const q = quoteStay({
      country: "NO",
      checkIn: "2026-08-01",
      nights: 2,
      vatRegistered: true,
      pricesIncludeVat: true,
      lines: [{ kind: "accommodation", description: "2 netter", amount: 1120_00, quantity: 2 }],
    });
    expect(q.grossTotal).toBe(2240_00);
    expect(q.netTotal).toBe(2000_00);
    expect(q.vatTotal).toBe(240_00);
    expect(q.lodgingTax).toBeNull();
  });

  it("legger besøksbidrag (3 % av netto) og mva på avgiften oppå prisen", () => {
    const q = quoteStay({
      country: "NO",
      checkIn: "2027-02-10",
      nights: 3,
      vatRegistered: true,
      pricesIncludeVat: true,
      municipalityCode: "5501",
      lines: [
        { kind: "accommodation", description: "3 netter", amount: 2240_00, quantity: 3 },
        { kind: "cleaning", description: "Rengjøring", amount: 1120_00 },
        { kind: "extra_service", description: "Badestamp", amount: 500_00 },
      ],
    });
    // Netto overnatting 6000 + rengjøring 1000 = 7000 → besøksbidrag 210 + 12 % mva = 235,20
    expect(q.lodgingTax?.base).toBe(7000_00);
    expect(q.lodgingTax?.amount).toBe(210_00);
    const fee = q.lines.find((l) => l.kind === "lodging_tax")!;
    expect(fee.gross).toBe(235_20);
    // Badestamp: 25 % mva, ikke med i grunnlaget
    expect(q.lines.find((l) => l.kind === "extra_service")!.vat).toBe(100_00);
    expect(q.grossTotal).toBe(6720_00 + 1120_00 + 500_00 + 235_20);
    expect(q.vatByRate.map((r) => r.rate)).toEqual([0.25, 0.12]);
  });

  it("beregner besøksbidrag også for utleiere uten mva-registrering, uten mva", () => {
    const q = quoteStay({
      country: "NO",
      checkIn: "2027-03-01",
      nights: 2,
      vatRegistered: false,
      pricesIncludeVat: true,
      municipalityCode: "1865",
      lines: [{ kind: "accommodation", description: "2 netter", amount: 1500_00, quantity: 2 }],
    });
    expect(q.vatTotal).toBe(0);
    expect(q.lodgingTax?.amount).toBe(90_00);
    expect(q.grossTotal).toBe(3090_00);
  });

  it("holder depositum utenfor totalen og trekker rabatt fra grunnlaget", () => {
    const q = quoteStay({
      country: "NO",
      checkIn: "2027-03-01",
      nights: 7,
      vatRegistered: true,
      pricesIncludeVat: false,
      municipalityCode: "1525",
      lines: [
        { kind: "accommodation", description: "7 netter", amount: 1000_00, quantity: 7 },
        { kind: "discount", description: "Ukesrabatt", amount: -700_00 },
        { kind: "deposit", description: "Depositum", amount: 2000_00 },
      ],
    });
    expect(q.depositTotal).toBe(2000_00);
    expect(q.lodgingTax?.base).toBe(6300_00);
    expect(q.lodgingTax?.amount).toBe(189_00);
    expect(q.netTotal).toBe(6300_00 + 189_00);
  });

  it("bruker riktig valuta per land", () => {
    const base = { checkIn: "2026-05-01", nights: 1, vatRegistered: true, pricesIncludeVat: true, lines: [{ kind: "accommodation" as const, description: "1 natt", amount: 100_00 }] };
    expect(quoteStay({ ...base, country: "SE" }).currency).toBe("SEK");
    expect(quoteStay({ ...base, country: "DK" }).currency).toBe("DKK");
    expect(quoteStay({ ...base, country: "FI" }).currency).toBe("EUR");
  });
});

describe("splitRefundByVat", () => {
  it("fordeler refusjon på satsene uten å miste øre", () => {
    const q = quoteStay({
      country: "NO",
      checkIn: "2026-08-01",
      nights: 1,
      vatRegistered: true,
      pricesIncludeVat: true,
      lines: [
        { kind: "accommodation", description: "1 natt", amount: 1120_00 },
        { kind: "extra_service", description: "Sykkel", amount: 250_00 },
      ],
    });
    const parts = splitRefundByVat(q, 999_99);
    expect(parts.reduce((s, p) => s + p.net + p.vat, 0)).toBe(999_99);
  });
});

describe("money", () => {
  it("allocate fordeler rest-øre", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(0, [0, 0])).toEqual([0, 0]);
  });
  it("formaterer norske kroner", () => {
    expect(formatMoney(129900, "NOK").replace(/\s/g, " ")).toMatch(/1 299 kr/);
  });
});

describe("plans", () => {
  it("Start: 299 kr per enhet per måned, kan kjøpes selv", () => {
    const start = getPlan("starter")!;
    expect(start.name).toBe("Start");
    expect(start.selfServe).toBe(true);
    expect(planPrice(start, 3, "month")).toBe(3 * 299_00);
    expect(planPrice(start, 0, "month")).toBe(299_00);
    expect(planFromLookupKey("fjordly_start_unit_monthly")?.plan.id).toBe("starter");
  });
  it("Proff og Byrå har pris etter avtale og riktige navn", () => {
    expect(getPlan("pro")).toMatchObject({ name: "Proff", selfServe: false });
    expect(getPlan("business")).toMatchObject({ name: "Byrå", selfServe: false });
    expect(PLANS.map((p) => p.name)).toEqual(["Start", "Proff", "Byrå"]);
  });
  it("gebyr på direktebooking: Start 2 %, Proff 1 %, Byrå 0,5 %", () => {
    expect(directBookingFeeBps("starter", null)).toBe(200);
    expect(directBookingFeeBps("pro", null)).toBe(100);
    expect(directBookingFeeBps("business", null)).toBe(50);
    // Uten plan brukes Start-satsen. Tilbud kan overstyre, også til 0.
    expect(directBookingFeeBps("trial", null)).toBe(200);
    expect(directBookingFeeBps("pro", 0)).toBe(0);
    expect(directBookingFeeBps("business", 25)).toBe(25);
    expect(applicationFeeFor(10_000_00, 100)).toBe(100_00);
    expect(applicationFeeFor(10_000_00, 50)).toBe(50_00);
    expect(applicationFeeFor(10_000_00, 0)).toBe(0);
    expect(applicationFeeFor(1999, 50)).toBe(10);
  });
});
