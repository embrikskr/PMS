/**
 * Årsoppsummering per eiendom og eier, som underlag til skattemeldingen.
 * Viser bare tall fra bookinger og utgifter: ingen skatteberegning og ingen skatteråd.
 *
 * Periodisering: per natt. Et opphold over nyttår fordeles etter antall netter i hvert år.
 * Beløp er slik gjesten betalte dem (inkl. eventuell mva), i øre.
 */
import { csvAmount, toCsv, type CsvCell } from "./csv";
import { channelLabel, financeText } from "@/i18n/messages/app/finance";
import type { UiLocale } from "./format";
import { nightsInPeriod } from "./period";
import { isRevenueBooking } from "./statement";
import type { AcctBooking, AcctExpense, AcctProperty, ChannelId, ExpenseCategory, Owner } from "./types";

export interface AnnualChannelRow {
  channel: ChannelId;
  bookings: number;
  nights: number;
  /** Leieinntekt: overnatting og obligatoriske gebyrer utenom vask. */
  rent: number;
  cleaningFees: number;
  channelFees: number;
}

export interface AnnualPropertyRow {
  propertyId: string;
  name: string;
  ownerId: string | null;
  ownerName: string | null;
  bookings: number;
  /** Utleiedøgn i året. */
  nights: number;
  rent: number;
  cleaningFees: number;
  channelFees: number;
  /** Rengjøringskostnader (utgifter i kategorien renhold). */
  cleaningCosts: number;
  /** Andre kostnader ført på eiendommen. */
  otherCosts: number;
  costsByCategory: Partial<Record<ExpenseCategory, number>>;
  channels: AnnualChannelRow[];
}

export interface AnnualOwnerRow {
  ownerId: string | null;
  ownerName: string;
  properties: number;
  bookings: number;
  nights: number;
  rent: number;
  cleaningFees: number;
  channelFees: number;
  cleaningCosts: number;
  otherCosts: number;
}

export interface AnnualReport {
  year: number;
  rows: AnnualPropertyRow[];
  owners: AnnualOwnerRow[];
  totals: Omit<AnnualOwnerRow, "ownerId" | "ownerName">;
  /** Utgifter i året som ikke er knyttet til en eiendom (ikke fordelt). */
  unassignedCosts: number;
}

export interface AnnualInput {
  properties: AcctProperty[];
  bookings: AcctBooking[];
  expenses: AcctExpense[];
  owners: Owner[];
}

const r = (n: number) => (n < 0 ? -Math.round(-n) : Math.round(n));

/** ownerId: en eier, "own" for organisasjonens egne eiendommer, eller utelatt for alle. */
export function computeAnnualReport(input: AnnualInput, year: number, opts: { ownerId?: string | null; ownLabel?: string } = {}): AnnualReport {
  const period = { from: `${year}-01-01`, to: `${year + 1}-01-01`, label: String(year) };
  const ownLabel = opts.ownLabel ?? "Egne eiendommer";
  const props = input.properties.filter((p) => (!opts.ownerId ? true : opts.ownerId === "own" ? !p.ownerId : p.ownerId === opts.ownerId));
  const ownerName = (id: string | null) => (id ? input.owners.find((o) => o.id === id)?.name ?? "Ukjent eier" : null);

  const rows: AnnualPropertyRow[] = props.map((p) => {
    const row: AnnualPropertyRow = { propertyId: p.id, name: p.nickname || p.name, ownerId: p.ownerId, ownerName: ownerName(p.ownerId), bookings: 0, nights: 0, rent: 0, cleaningFees: 0, channelFees: 0, cleaningCosts: 0, otherCosts: 0, costsByCategory: {}, channels: [] };
    for (const b of input.bookings) {
      if (b.propertyId !== p.id || !isRevenueBooking(b)) continue;
      const nights = nightsInPeriod(b.checkIn, b.checkOut, period);
      if (nights <= 0) continue;
      const share = nights / Math.max(1, b.nights);
      const rent = r((b.accommodation + b.extraFees) * share);
      const cleaning = r(b.cleaningFee * share);
      const fee = r(b.channelFee * share);
      let ch = row.channels.find((c) => c.channel === b.channel);
      if (!ch) {
        ch = { channel: b.channel, bookings: 0, nights: 0, rent: 0, cleaningFees: 0, channelFees: 0 };
        row.channels.push(ch);
      }
      for (const t of [row, ch]) {
        t.bookings++;
        t.nights += nights;
        t.rent += rent;
        t.cleaningFees += cleaning;
        t.channelFees += fee;
      }
    }
    for (const e of input.expenses) {
      if (e.propertyId !== p.id || e.date < period.from || e.date >= period.to) continue;
      row.costsByCategory[e.category] = (row.costsByCategory[e.category] ?? 0) + e.amount;
      if (e.category === "cleaning") row.cleaningCosts += e.amount;
      else row.otherCosts += e.amount;
    }
    row.channels.sort((a, b) => b.rent - a.rent);
    return row;
  });
  rows.sort((a, b) => (a.ownerName ?? "").localeCompare(b.ownerName ?? "", "nb") || a.name.localeCompare(b.name, "nb"));

  const owners = new Map<string, AnnualOwnerRow>();
  for (const row of rows) {
    const key = row.ownerId ?? "own";
    const o = owners.get(key) ?? { ownerId: row.ownerId, ownerName: row.ownerName ?? ownLabel, properties: 0, bookings: 0, nights: 0, rent: 0, cleaningFees: 0, channelFees: 0, cleaningCosts: 0, otherCosts: 0 };
    o.properties++;
    o.bookings += row.bookings;
    o.nights += row.nights;
    o.rent += row.rent;
    o.cleaningFees += row.cleaningFees;
    o.channelFees += row.channelFees;
    o.cleaningCosts += row.cleaningCosts;
    o.otherCosts += row.otherCosts;
    owners.set(key, o);
  }
  const sum = (f: (x: AnnualPropertyRow) => number) => rows.reduce((s, x) => s + f(x), 0);
  return {
    year,
    rows,
    owners: [...owners.values()],
    totals: {
      properties: rows.length,
      bookings: sum((x) => x.bookings),
      nights: sum((x) => x.nights),
      rent: sum((x) => x.rent),
      cleaningFees: sum((x) => x.cleaningFees),
      channelFees: sum((x) => x.channelFees),
      cleaningCosts: sum((x) => x.cleaningCosts),
      otherCosts: sum((x) => x.otherCosts),
    },
    unassignedCosts: opts.ownerId ? 0 : input.expenses.filter((e) => !e.propertyId && e.date >= period.from && e.date < period.to).reduce((s, e) => s + e.amount, 0),
  };
}

/** CSV på leserens språk (kolonnetitler og merkelapper). Tallformatet er det samme på alle språk. */
export function annualReportCsv(report: AnnualReport, currency: string, locale: UiLocale = "nb"): string {
  const tx = financeText[locale];
  const c = tx.csv;
  const rows: CsvCell[][] = [
    [c.annualTitle(report.year)],
    [c.annualNote(currency)],
    [],
    [c.owner, c.property, c.channel, c.stays, c.rentedNights, c.rent, c.cleaningFeeGuest, c.platformFee, c.cleaningCost, c.otherCosts],
  ];
  for (const p of report.rows) {
    for (const ch of p.channels) rows.push([p.ownerName ?? c.own, p.name, channelLabel(tx, ch.channel), ch.bookings, ch.nights, csvAmount(ch.rent), csvAmount(ch.cleaningFees), csvAmount(ch.channelFees), "", ""]);
    rows.push([p.ownerName ?? c.own, p.name, c.sum, p.bookings, p.nights, csvAmount(p.rent), csvAmount(p.cleaningFees), csvAmount(p.channelFees), csvAmount(p.cleaningCosts), csvAmount(p.otherCosts)]);
  }
  const t = report.totals;
  rows.push([c.total, "", "", t.bookings, t.nights, csvAmount(t.rent), csvAmount(t.cleaningFees), csvAmount(t.channelFees), csvAmount(t.cleaningCosts), csvAmount(t.otherCosts)]);
  rows.push([], [c.costsByCategory], [c.owner, c.property, c.category, c.amount]);
  for (const p of report.rows)
    for (const [cat, amount] of Object.entries(p.costsByCategory)) rows.push([p.ownerName ?? c.own, p.name, tx.labels.category[cat as ExpenseCategory] ?? cat, csvAmount(amount ?? 0)]);
  if (report.unassignedCosts) rows.push(["", c.unassigned, "", csvAmount(report.unassignedCosts)]);
  return toCsv(rows);
}
