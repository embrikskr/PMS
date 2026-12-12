import { findLodgingTaxRule, quoteStay, type LodgingTaxRule, type StayQuote } from "../billing/tax";
import { inputVatCode, managementFeeVatRate, VAT_CODES } from "./accounts";
import { addDays, inPeriod, monthPeriod, termOf, vatDueDate, vatTerm } from "./period";
import { computeOwnerStatement, isRevenueBooking } from "./statement";
import type {
  AccountingSettings,
  AcctBooking,
  AcctExpense,
  AcctProperty,
  LodgingTaxReport,
  LodgingTaxRow,
  Owner,
  Period,
  VatReport,
  VatReportRow,
} from "./types";

export interface AccountingData {
  settings: AccountingSettings;
  owners: Owner[];
  properties: AcctProperty[];
  bookings: AcctBooking[];
  expenses: AcctExpense[];
  /** Kommunelisten for besøksbidrag (fra levy-registry + egne regler). Utelatt = betalingsmotorens standard. */
  lodgingTaxRules?: LodgingTaxRule[];
}

const r = (n: number) => (n < 0 ? -Math.round(-n) : Math.round(n));

/** Siste natt av oppholdet ligger i perioden (bookingen er levert). */
export const checkedOutIn = (b: AcctBooking, p: Period) => inPeriod(addDays(b.checkOut, -1), p);

/** Hvem som selger overnattingen, og om selger er mva-registrert. */
export function seller(data: AccountingData, property: AcctProperty): { isOrg: boolean; vatRegistered: boolean; owner: Owner | null } {
  const owner = property.ownerId ? data.owners.find((o) => o.id === property.ownerId) ?? null : null;
  if (!owner || owner.agreement.model === "principal") return { isOrg: true, vatRegistered: data.settings.vatRegistered, owner };
  return { isOrg: false, vatRegistered: owner.vatRegistered, owner };
}

/** Mva og besøksbidrag for en booking, beregnet med betalingstrådens skattemotor. */
export function quoteBooking(
  b: AcctBooking,
  property: AcctProperty,
  vatRegistered: boolean,
  pricesIncludeVat: boolean,
  rules?: LodgingTaxRule[],
): StayQuote {
  return quoteStay({
    country: property.country,
    checkIn: b.checkIn,
    nights: b.nights,
    vatRegistered,
    pricesIncludeVat,
    municipalityCode: property.municipalityCode,
    lodgingTaxRules: rules,
    lines: [
      { kind: "accommodation", description: "Overnatting", amount: b.accommodation },
      { kind: "cleaning", description: "Sluttrengjøring", amount: b.cleaningFee },
      { kind: "mandatory_fee", description: "Gebyrer", amount: b.extraFees },
    ].filter((l) => l.amount !== 0) as Parameters<typeof quoteStay>[0]["lines"],
  });
}

function addRow(map: Map<string, VatReportRow>, code: string, base: number, vat: number) {
  const def = VAT_CODES[code];
  const row = map.get(code) ?? { code, label: def.label, direction: def.direction, rate: def.rate, base: 0, vat: 0 };
  row.base += base;
  row.vat += vat;
  map.set(code, row);
}

/** Mva-melding for en termin (tomånedlig). Gjelder norske eiendommer. */
export function computeVatReport(data: AccountingData, year: number, term: number): VatReport {
  const period = vatTerm(year, term);
  const notes: string[] = [];
  const rows = new Map<string, VatReportRow>();
  let excludedForeign = 0;
  const { settings } = data;

  if (!settings.vatRegistered) {
    notes.push("Organisasjonen er ikke registrert i Merverdiavgiftsregisteret. Registrering kreves når avgiftspliktig omsetning passerer 50 000 kr i løpet av 12 måneder.");
  }

  const propById = new Map(data.properties.map((p) => [p.id, p]));

  if (settings.vatRegistered) {
    // 1) Overnatting der organisasjonen selv er selger (egne eiendommer og «egen regning»).
    for (const b of data.bookings) {
      const p = propById.get(b.propertyId);
      if (!p || !isRevenueBooking(b) || !checkedOutIn(b, period)) continue;
      const s = seller(data, p);
      if (!s.isOrg) continue;
      if (p.country !== "NO") {
        excludedForeign++;
        continue;
      }
      const q = quoteBooking(b, p, true, settings.pricesIncludeVat, data.lodgingTaxRules);
      for (const v of q.vatByRate) {
        if (v.rate === 0) continue;
        addRow(rows, Math.abs(v.rate - 0.12) < 0.005 ? "33" : "3", v.net, v.vat);
      }
    }

    // 2) Forvaltningshonorar, månedsgebyr og påslag på utlegg fra eiere (formidling).
    const months = [monthPeriod(year, (term - 1) * 2 + 1), monthPeriod(year, (term - 1) * 2 + 2)];
    for (const owner of data.owners) {
      if (owner.agreement.model !== "agent") continue;
      for (const m of months) {
        const st = computeOwnerStatement({ owner, period: m, properties: data.properties, bookings: data.bookings, expenses: data.expenses, managerVatRegistered: true, country: settings.country });
        const feeNet = st.totals.commission + st.totals.monthlyFee;
        const feeVat = st.totals.commissionVat + st.totals.monthlyFeeVat;
        if (feeNet) addRow(rows, "3", feeNet, feeVat);
        for (const e of st.expenses) {
          if (!e.markup) continue;
          const net = r(e.markup / (1 + managementFeeVatRate(settings.country)));
          addRow(rows, "3", net, e.markup - net);
        }
      }
      // Vaskegebyr forvalter beholder er forvalters omsetning.
      if (owner.agreement.cleaningFeeTo === "manager") {
        for (const b of data.bookings) {
          const p = propById.get(b.propertyId);
          if (!p || p.ownerId !== owner.id || !isRevenueBooking(b) || !checkedOutIn(b, period) || !b.cleaningFee) continue;
          const net = r(b.cleaningFee / (1 + managementFeeVatRate(settings.country)));
          addRow(rows, "3", net, b.cleaningFee - net);
        }
      }
    }

    // 3) Inngående mva på egne kostnader (ikke utlegg som viderefaktureres).
    for (const e of data.expenses) {
      if (!inPeriod(e.date, period) || e.billableToOwner || e.vatAmount <= 0) continue;
      const base = e.amount - e.vatAmount;
      const code = inputVatCode(base > 0 ? e.vatAmount / base : 0.25);
      addRow(rows, code, base, e.vatAmount);
    }
    if (excludedForeign) notes.push(`${excludedForeign} bookinger på eiendommer utenfor Norge er holdt utenfor (rapporteres i landet eiendommen ligger).`);
    notes.push("Kanalprovisjon fra utenlandske plattformer (Airbnb, Booking.com) kan utløse snudd avregning (kode 86/87). Sjekk med regnskapsfører.");
  }

  const list = [...rows.values()].sort((a, b) => (a.direction === b.direction ? b.rate - a.rate : a.direction === "output" ? -1 : 1));
  const outputVat = list.filter((x) => x.direction === "output").reduce((s, x) => s + x.vat, 0);
  const inputVat = list.filter((x) => x.direction === "input").reduce((s, x) => s + x.vat, 0);
  return {
    period,
    term,
    year,
    rows: list,
    outputVat,
    inputVat,
    payable: outputVat - inputVat,
    dueDate: vatDueDate(year, term),
    notes,
    excludedForeign,
  };
}

export const currentTerm = (today: string) => termOf(today);

/** Besøksbidrag per kommune for opphold med innsjekk i perioden. */
export function computeLodgingTaxReport(data: AccountingData, period: Period, rules: LodgingTaxRule[] | undefined = data.lodgingTaxRules): LodgingTaxReport {
  const propById = new Map(data.properties.map((p) => [p.id, p]));
  const rows = new Map<string, LodgingTaxRow>();
  let exemptBookings = 0;
  let longStays = 0;

  for (const b of data.bookings) {
    const p = propById.get(b.propertyId);
    if (!p || !isRevenueBooking(b) || !inPeriod(b.checkIn, period) || p.country !== "NO") continue;
    const ruleAnyLength = findLodgingTaxRule(p.municipalityCode, b.checkIn, 0, rules);
    if (!ruleAnyLength) {
      exemptBookings++;
      continue;
    }
    if (b.nights >= ruleAnyLength.maxNights) {
      longStays++;
      continue;
    }
    const s = seller(data, p);
    const q = quoteBooking(b, p, s.vatRegistered, data.settings.pricesIncludeVat, rules);
    if (!q.lodgingTax) continue;
    const taxLine = q.lines.find((l) => l.kind === "lodging_tax");
    const rule = q.lodgingTax.rule;
    const row = rows.get(rule.municipalityCode) ?? {
      municipalityCode: rule.municipalityCode,
      municipality: rule.municipality,
      rate: rule.rate,
      bookings: 0,
      nights: 0,
      base: 0,
      amount: 0,
      vat: 0,
      lines: [],
    };
    row.bookings++;
    row.nights += b.nights;
    row.base += q.lodgingTax.base;
    row.amount += q.lodgingTax.amount;
    row.vat += taxLine?.vat ?? 0;
    row.lines.push({
      bookingId: b.id,
      code: b.code,
      propertyName: p.nickname,
      ownerName: s.owner && !s.isOrg ? s.owner.name : null,
      checkIn: b.checkIn,
      nights: b.nights,
      base: q.lodgingTax.base,
      amount: q.lodgingTax.amount,
    });
    rows.set(rule.municipalityCode, row);
  }

  const list = [...rows.values()].sort((a, b) => b.amount - a.amount);
  return { period, rows: list, total: list.reduce((s, x) => s + x.amount, 0), exemptBookings, longStays };
}

/** Enkel resultatoversikt for organisasjonen i en periode (bookinger med utsjekk i perioden). */
export function computeProfitAndLoss(data: AccountingData, period: Period) {
  const propById = new Map(data.properties.map((p) => [p.id, p]));
  let grossBookingValue = 0;
  let channelFees = 0;
  let ownRevenue = 0;
  let managementFees = 0;
  let ownerPayouts = 0;
  let bookings = 0;
  let nights = 0;

  for (const b of data.bookings) {
    const p = propById.get(b.propertyId);
    if (!p || !isRevenueBooking(b) || !checkedOutIn(b, period)) continue;
    bookings++;
    nights += b.nights;
    grossBookingValue += b.accommodation + b.cleaningFee + b.extraFees;
    channelFees += b.channelFee;
    if (!p.ownerId) ownRevenue += b.accommodation + b.cleaningFee + b.extraFees;
  }
  for (const owner of data.owners) {
    const st = computeOwnerStatement({ owner, period, properties: data.properties, bookings: data.bookings, expenses: data.expenses, managerVatRegistered: data.settings.vatRegistered, country: data.settings.country });
    managementFees += st.totals.commission + st.totals.monthlyFee;
    ownerPayouts += st.totals.payout;
    if (owner.agreement.cleaningFeeTo === "manager") {
      for (const b of data.bookings) {
        const p = propById.get(b.propertyId);
        if (p?.ownerId === owner.id && isRevenueBooking(b) && checkedOutIn(b, period)) managementFees += b.cleaningFee;
      }
    }
  }
  const costs = data.expenses.filter((e) => inPeriod(e.date, period) && !e.billableToOwner).reduce((s, e) => s + e.amount - (data.settings.vatRegistered ? e.vatAmount : 0), 0);
  const ownChannelFees = data.bookings
    .filter((b) => {
      const p = propById.get(b.propertyId);
      if (!p || !isRevenueBooking(b) || !checkedOutIn(b, period)) return false;
      if (!p.ownerId) return true;
      const o = data.owners.find((x) => x.id === p.ownerId);
      return o?.agreement.channelFeesBorneBy === "manager";
    })
    .reduce((s, b) => s + b.channelFee, 0);
  const revenue = ownRevenue + managementFees;
  return {
    period,
    bookings,
    nights,
    grossBookingValue,
    channelFees,
    ownRevenue,
    managementFees,
    ownerPayouts,
    costs: costs + ownChannelFees,
    revenue,
    result: revenue - costs - ownChannelFees,
  };
}
