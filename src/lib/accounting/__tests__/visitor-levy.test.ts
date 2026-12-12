import { describe, expect, it } from "vitest";
import { MUNICIPALITY_LEVIES, findMunicipality, isCalculated, municipalityFromPlace, type MunicipalityLevy } from "../levy-registry";
import { monthPeriod } from "../period";
import type { AcctBooking, AcctProperty, Owner } from "../types";
import {
  computeLevyMonthReport,
  computeStayLevy,
  levyCollector,
  levyDueDate,
  levyReportCsv,
  lodgingTaxRules,
  rulesForProperty,
  type CustomLevyRule,
  type LevyContext,
} from "../visitor-levy";

const reg = (over: Partial<MunicipalityLevy>): MunicipalityLevy => ({
  code: "5501",
  name: "Tromsø",
  county: "Troms",
  status: "approved",
  rate: 0.03,
  validFrom: "2027-01-01",
  validTo: null,
  startConfirmed: true,
  approvedOn: "2026-10-28",
  sourceUrl: "https://example.test",
  checkedAt: "2026-12-12",
  ...over,
});

const registry = [reg({}), reg({ code: "1860", name: "Vestvågøy", validFrom: null }), reg({ code: "5530", name: "Senja", status: "applied", validFrom: null })];

const prop = (over: Partial<AcctProperty> = {}): AcctProperty => ({ id: "p1", name: "Brygga", nickname: "Brygga", country: "NO", municipalityCode: "5501", municipality: "Tromsø", ownerId: null, ...over });

let seq = 0;
const booking = (over: Partial<AcctBooking> = {}): AcctBooking => ({
  id: `b${++seq}`,
  code: `FJ-${seq}`,
  propertyId: "p1",
  guestName: "Kari Gjest",
  channel: "direct",
  checkIn: "2027-01-10",
  checkOut: "2027-01-13",
  nights: 3,
  status: "confirmed",
  kind: "reservation",
  accommodation: 1_000_000,
  cleaningFee: 120_000,
  extraFees: 0,
  taxes: 0,
  total: 1_120_000,
  channelFee: 0,
  ...over,
});

const ctx: LevyContext = { registry, pricesIncludeVat: true };

describe("besøksbidrag: sats og grunnlag", () => {
  it("3 % av prisen ekskl. mva når selger er mva-registrert, med 12 % mva oppå", () => {
    const levy = computeStayLevy(booking(), prop(), true, ctx);
    // 11 200 kr inkl. 12 % mva = 10 000 kr netto → 300 kr besøksbidrag, 36 kr mva.
    expect(levy.base).toBe(1_000_000);
    expect(levy.amount).toBe(30_000);
    expect(levy.vat).toBe(3_600);
    expect(levy.exempt).toBeNull();
  });

  it("ikke mva-registrert selger: hele prisen er grunnlag, ingen mva på avgiften", () => {
    const levy = computeStayLevy(booking(), prop(), false, ctx);
    expect(levy.base).toBe(1_120_000);
    expect(levy.amount).toBe(33_600);
    expect(levy.vat).toBe(0);
  });

  it("kanalprovisjon trekkes ikke fra grunnlaget", () => {
    const a = computeStayLevy(booking({ channelFee: 0 }), prop(), false, ctx);
    const b = computeStayLevy(booking({ channelFee: 168_000, channel: "airbnb" }), prop(), false, ctx);
    expect(b.amount).toBe(a.amount);
  });
});

describe("besøksbidrag: 30-nettersgrense", () => {
  it("29 netter er avgiftspliktig, 30 netter er unntatt", () => {
    const short = computeStayLevy(booking({ checkOut: "2027-02-08", nights: 29 }), prop(), false, ctx);
    const long = computeStayLevy(booking({ checkOut: "2027-02-09", nights: 30 }), prop(), false, ctx);
    expect(short.amount).toBeGreaterThan(0);
    expect(long.amount).toBe(0);
    expect(long.exempt).toBe("long_stay");
  });
});

describe("besøksbidrag: startdato", () => {
  it("opphold før startdato gir ingen avgift", () => {
    const levy = computeStayLevy(booking({ checkIn: "2026-12-20", checkOut: "2026-12-23" }), prop(), false, ctx);
    expect(levy.amount).toBe(0);
    expect(levy.exempt).toBe("not_started");
  });

  it("opphold over startdatoen betaler bare for nettene etter", () => {
    // 4 netter: 30. og 31. desember uten avgift, 1. og 2. januar med.
    const levy = computeStayLevy(booking({ checkIn: "2026-12-30", checkOut: "2027-01-03", nights: 4, accommodation: 800_000, cleaningFee: 0 }), prop(), false, ctx);
    expect(levy.segments).toHaveLength(1);
    expect(levy.segments[0].nights).toBe(2);
    expect(levy.base).toBe(400_000);
    expect(levy.amount).toBe(12_000);
  });

  it("satsendring midt i oppholdet regnes per natt", () => {
    const custom: CustomLevyRule[] = [
      { id: "a", name: "Lokal 3 %", municipalityCode: "9999", propertyIds: [], kind: "percent", value: 3, validFrom: "2027-01-01", validTo: "2027-06-30", maxNights: null },
      { id: "b", name: "Lokal 5 %", municipalityCode: "9999", propertyIds: [], kind: "percent", value: 5, validFrom: "2027-07-01", validTo: null, maxNights: null },
    ];
    const levy = computeStayLevy(
      booking({ checkIn: "2027-06-29", checkOut: "2027-07-03", nights: 4, accommodation: 400_000, cleaningFee: 0 }),
      prop({ municipalityCode: "9999" }),
      false,
      { ...ctx, customRules: custom },
    );
    // 2 netter à 1 000 kr × 3 % + 2 netter à 1 000 kr × 5 % = 60 + 100 kr.
    expect(levy.segments.map((s) => [s.rule.id, s.nights, s.amount])).toEqual([
      ["a", 2, 6_000],
      ["b", 2, 10_000],
    ]);
    expect(levy.amount).toBe(16_000);
  });
});

describe("besøksbidrag: kommuner uten vedtak", () => {
  it("kommune utenfor listen gir ingen avgift", () => {
    const levy = computeStayLevy(booking(), prop({ municipalityCode: "0301" }), false, ctx);
    expect(levy.amount).toBe(0);
    expect(levy.exempt).toBe("no_rule");
  });

  it("kommune som bare har søkt, eller er godkjent uten startdato, beregnes ikke", () => {
    expect(computeStayLevy(booking(), prop({ municipalityCode: "5530" }), false, ctx).amount).toBe(0);
    expect(computeStayLevy(booking(), prop({ municipalityCode: "1860" }), false, ctx).amount).toBe(0);
    expect(rulesForProperty(prop({ municipalityCode: "5530" }), ctx)).toEqual([]);
  });

  it("eiendom uten kommune gir ingen avgift", () => {
    expect(computeStayLevy(booking(), prop({ municipalityCode: null }), false, ctx).amount).toBe(0);
  });

  it("verten kan legge inn startdato selv for en godkjent kommune uten dato", () => {
    const custom: CustomLevyRule[] = [{ id: "c", name: "Besøksbidrag Vestvågøy", municipalityCode: "1860", propertyIds: [], kind: "percent", value: 3, validFrom: "2027-04-01", validTo: null, maxNights: 30 }];
    const c = { ...ctx, customRules: custom };
    expect(computeStayLevy(booking(), prop({ municipalityCode: "1860" }), false, c).amount).toBe(0);
    const april = computeStayLevy(booking({ checkIn: "2027-04-10", checkOut: "2027-04-13" }), prop({ municipalityCode: "1860" }), true, c);
    expect(april.amount).toBe(30_000);
    // Retting av en kommune i listen er fortsatt norsk besøksbidrag: mva oppå.
    expect(april.vat).toBe(3_600);
  });

  it("egen regel overstyrer listen for samme kommune", () => {
    const custom: CustomLevyRule[] = [{ id: "c", name: "Tromsø rettet", municipalityCode: "5501", propertyIds: [], kind: "percent", value: 3, validFrom: "2027-03-01", validTo: null, maxNights: 30 }];
    expect(computeStayLevy(booking(), prop(), false, { ...ctx, customRules: custom }).amount).toBe(0);
  });
});

describe("egne lokale avgifter", () => {
  it("fast beløp per natt og per gjest per natt", () => {
    const perNight: CustomLevyRule = { id: "n", name: "Kurtaxe", municipalityCode: null, propertyIds: ["p1"], kind: "per_night", value: 2_500, validFrom: "2026-01-01", validTo: null, maxNights: null };
    const perGuest: CustomLevyRule = { ...perNight, id: "g", kind: "per_guest_night", value: 1_000 };
    expect(computeStayLevy(booking(), prop({ municipalityCode: null, country: "DK" }), false, { ...ctx, customRules: [perNight] }).amount).toBe(7_500);
    expect(computeStayLevy(booking({ guests: 4 }), prop({ municipalityCode: null, country: "DK" }), false, { ...ctx, customRules: [perGuest] }).amount).toBe(12_000);
  });

  it("gir ikke mva og gjør ikke kanalen ansvarlig", () => {
    const rule: CustomLevyRule = { id: "n", name: "Lokal", municipalityCode: null, propertyIds: ["p1"], kind: "per_night", value: 2_500, validFrom: "2026-01-01", validTo: null, maxNights: null };
    const levy = computeStayLevy(booking(), prop({ municipalityCode: null }), true, { ...ctx, customRules: [rule] });
    expect(levy.vat).toBe(0);
    expect(levyCollector("airbnb", false, levy.segments[0].rule)).toBe("host");
  });
});

describe("hvem betaler inn (§ 2-4)", () => {
  const national = { national: true };
  it("mva-registrert selger betaler alltid selv", () => {
    expect(levyCollector("airbnb", true, national)).toBe("host");
    expect(levyCollector("booking", true, national, { booking: true })).toBe("host");
  });
  it("ikke mva-registrert selger: kanalen er ansvarlig når den krever inn betalingen", () => {
    expect(levyCollector("airbnb", false, national)).toBe("channel");
    expect(levyCollector("booking", false, national)).toBe("host");
    expect(levyCollector("booking", false, national, { booking: true })).toBe("channel");
    expect(levyCollector("airbnb", false, national, { airbnb: false })).toBe("host");
  });
  it("direktebooking er alltid vertens ansvar", () => {
    expect(levyCollector("direct", false, national, { direct: true })).toBe("host");
  });
});

describe("månedsrapport per kommune", () => {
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
    createdAt: "2026-01-01",
    agreement: { commissionPercent: 20, commissionBase: "accommodation", cleaningFeeTo: "manager", channelFeesBorneBy: "owner", expenseMarkupPercent: 0, monthlyFee: 0, recognition: "checkout", payoutDay: 10, validFrom: "2026-01-01", model: "agent" },
  };
  const properties = [
    prop({ id: "p1" }), // egen, organisasjonen (mva-registrert) er selger
    prop({ id: "p2", nickname: "Aas-hytta", ownerId: "o1" }), // eier uten mva er selger
    prop({ id: "p3", nickname: "Oslo", municipalityCode: "0301", municipality: "Oslo" }),
    prop({ id: "p4", nickname: "Senja", municipalityCode: "5530", municipality: "Senja" }),
    prop({ id: "p5", nickname: "Ukjent", municipalityCode: null, municipality: null }),
  ];
  const bookings = [
    booking({ id: "a", propertyId: "p1", channel: "direct" }), // 300 kr, vert
    booking({ id: "b", propertyId: "p1", channel: "airbnb" }), // 300 kr, vert (mva-registrert)
    booking({ id: "c", propertyId: "p2", channel: "airbnb" }), // 336 kr, kanal
    booking({ id: "d", propertyId: "p2", channel: "booking" }), // 336 kr, vert
    booking({ id: "e", propertyId: "p1", checkIn: "2027-01-30", checkOut: "2027-02-02", nights: 3, accommodation: 300_000, cleaningFee: 36_000 }), // 2 av 3 netter i januar
    booking({ id: "f", propertyId: "p1", status: "cancelled" }),
    booking({ id: "g", propertyId: "p1", kind: "owner_stay" }),
    booking({ id: "h", propertyId: "p3" }),
    booking({ id: "i", propertyId: "p4" }),
    booking({ id: "j", propertyId: "p5" }),
    booking({ id: "k", propertyId: "p1", checkIn: "2027-01-01", checkOut: "2027-02-05", nights: 35 }),
  ];
  const report = computeLevyMonthReport({ properties, bookings, owners: [owner], orgVatRegistered: true }, monthPeriod(2027, 1), ctx);

  it("samler alle kanaler i én rad per kommune", () => {
    expect(report.rows).toHaveLength(1);
    const row = report.rows[0];
    expect(row.municipalityCode).toBe("5501");
    expect(row.stays).toBe(5);
    expect(row.nights).toBe(3 * 4 + 2);
    // a 300 + b 300 + c 336 + d 336 + e (3 000 kr netto × 2/3 × 3 % = 60) kr
    expect(row.amount).toBe(30_000 + 30_000 + 33_600 + 33_600 + 6_000);
    expect(row.channels.map((c) => c.channel).sort()).toEqual(["airbnb", "booking", "direct"]);
  });

  it("skiller det kanalen er ansvarlig for fra det verten betaler inn", () => {
    const row = report.rows[0];
    expect(row.channelResponsible).toBe(33_600);
    expect(row.hostPays).toBe(row.amount - 33_600);
    const airbnb = row.channels.find((c) => c.channel === "airbnb")!;
    expect(airbnb.stays).toBe(2);
    expect(airbnb.channelResponsible).toBe(33_600);
    expect(airbnb.hostPays).toBe(30_000);
    expect(report.totals.hostPays + report.totals.channelResponsible).toBe(report.totals.amount);
  });

  it("har én detaljlinje per opphold med ansvarlig part", () => {
    const row = report.rows[0];
    expect(row.lines).toHaveLength(5);
    expect(row.lines.find((l) => l.bookingId === "c")).toMatchObject({ collector: "channel", ownerName: "Familien Aas", nights: 3 });
    expect(row.lines.find((l) => l.bookingId === "e")).toMatchObject({ nights: 2, amount: 6_000, collector: "host" });
  });

  it("teller det som ikke beregnes, uten å ta det med i summen", () => {
    expect(report.longStays).toBe(1);
    expect(report.notInForce).toEqual([{ municipalityCode: "5530", municipality: "Senja", status: "applied", validFrom: null, stays: 1, nights: 3 }]);
    expect(report.missingMunicipality).toEqual([{ propertyId: "p5", name: "Ukjent" }]);
    expect(report.noRuleStays).toBe(3);
  });

  it("neste måned får resten av oppholdet som krysser månedsskiftet", () => {
    const feb = computeLevyMonthReport({ properties, bookings, owners: [owner], orgVatRegistered: true }, monthPeriod(2027, 2), ctx);
    expect(feb.rows[0].lines.find((l) => l.bookingId === "e")).toMatchObject({ nights: 1, amount: 3_000 });
  });

  it("eksporterer CSV med semikolon og BOM", () => {
    const csv = levyReportCsv(report, "NOK");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("5501;Tromsø;Besøksbidrag Tromsø;3 %;Airbnb;2;6;");
    expect(csv).toContain(";Kanalen er ansvarlig");
    expect(csv).toContain("5530;Senja;Søkt, ikke trådt i kraft;1;3");
  });

  it("skriver kolonnetitler og merkelapper på valgt språk, med samme tall", () => {
    const en = levyReportCsv(report, "NOK", "en");
    expect(en).toContain("Municipality no.;Municipality;Rule;Rate;Channel;Stays;Nights;Base excl. VAT;Levy;Channel responsible;You pay in");
    expect(en).toContain("5501;Tromsø;Besøksbidrag Tromsø;3%;Airbnb;2;6;");
    expect(en).not.toContain("Kanalen er ansvarlig");
    expect(levyReportCsv(report, "NOK", "sv")).toContain("Kommunnr;Kommun;Regel;Sats;Kanal;Vistelser;Nätter;");
  });
});

describe("frister", () => {
  it("mva-registrerte følger mva-terminen, andre betaler innen 10. mars året etter", () => {
    expect(levyDueDate(monthPeriod(2027, 1), true)).toBe("2027-04-10");
    expect(levyDueDate(monthPeriod(2027, 12), true)).toBe("2028-02-10");
    expect(levyDueDate(monthPeriod(2027, 1), false)).toBe("2028-03-10");
  });
});

describe("kommunelisten", () => {
  it("har kilde, kontrolldato og firesifret kommunenummer på alle kommuner", () => {
    const codes = new Set<string>();
    for (const m of MUNICIPALITY_LEVIES) {
      expect(m.code).toMatch(/^\d{4}$/);
      expect(m.sourceUrl).toMatch(/^https:\/\//);
      expect(m.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(m.rate).toBe(0.03);
      expect(codes.has(m.code)).toBe(false);
      codes.add(m.code);
    }
  });

  it("beregner bare godkjente kommuner med startdato, aldri før 1.1.2027", () => {
    for (const m of MUNICIPALITY_LEVIES) {
      if (isCalculated(m)) expect(m.validFrom! >= "2027-01-01").toBe(true);
      if (m.status === "applied" || m.status === "declined") expect(isCalculated(m)).toBe(false);
    }
    expect(isCalculated(findMunicipality("5501")!)).toBe(true);
    expect(isCalculated(findMunicipality("5530")!)).toBe(false);
  });

  it("foreslår kommune ut fra stedsnavn", () => {
    expect(municipalityFromPlace("Svolvær")).toBe("1865");
    expect(municipalityFromPlace(" geiranger ")).toBe("1525");
    expect(municipalityFromPlace("Oslo")).toBeNull();
  });

  it("gir betalingsmotoren de samme reglene", () => {
    const rules = lodgingTaxRules({ registry });
    expect(rules).toEqual([{ municipalityCode: "5501", municipality: "Tromsø", rate: 0.03, effectiveFrom: "2027-01-01", maxNights: 30 }]);
  });
});
