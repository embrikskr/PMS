import { ACCOUNT_NAMES, inputVatCode, VAT_CODES } from "./accounts";
import { addDays, inPeriod, monthPeriod } from "./period";
import { checkedOutIn, quoteBooking, seller, type AccountingData } from "./reports";
import { bookingLine, computeOwnerStatement, expenseLine, isRevenueBooking } from "./statement";
import type { JournalEntry, JournalLine, Period } from "./types";

/**
 * Lager bilag (hovedbokposteringer) for en periode:
 * - én per booking med utsjekk i perioden
 * - én per utgift
 * - månedlig honorar per eier
 * - forslag til utbetaling til eier (avstemmes mot bank)
 *
 * Beløp på linjene er brutto med fortegn (debet +, kredit −). Linjer med mva-kode er inkl. mva;
 * eksporten splitter ut mva-linjen når målsystemet ønsker det.
 */
export function buildJournal(data: AccountingData, period: Period, startVoucher = 1): JournalEntry[] {
  const { settings } = data;
  const acc = settings.accounts;
  const entries: Omit<JournalEntry, "voucher">[] = [];
  const propById = new Map(data.properties.map((p) => [p.id, p]));
  const vat = settings.vatRegistered;

  // --- Bookinger ---
  for (const b of data.bookings) {
    const p = propById.get(b.propertyId);
    if (!p || !isRevenueBooking(b) || !checkedOutIn(b, period)) continue;
    const s = seller(data, p);
    // Bokføres på utsjekkdato, eller siste dag i perioden når utsjekk er dagen etter.
    const date = b.checkOut < period.to ? b.checkOut : addDays(period.to, -1);
    const lines: JournalLine[] = [];
    const dept = p.nickname;
    const q = quoteBooking(b, p, s.vatRegistered, settings.pricesIncludeVat, data.lodgingTaxRules);
    const lodging = q.lines.find((l) => l.kind === "lodging_tax");

    if (s.isOrg) {
      const domestic = p.country === "NO";
      const code = vat && domestic ? "33" : undefined;
      if (b.accommodation + b.extraFees) lines.push({ account: acc.accommodationRevenue, amount: -(b.accommodation + b.extraFees), vatCode: code, department: dept });
      if (b.cleaningFee) lines.push({ account: acc.cleaningRevenue, amount: -b.cleaningFee, vatCode: code, department: dept });
      if (!domestic && b.taxes) lines.push({ account: acc.accommodationRevenue, amount: -b.taxes, description: "Utenlandsk mva/avgift", department: dept });
      if (lodging) lines.push({ account: acc.lodgingTaxPayable, amount: -lodging.gross, vatCode: code, description: "Besøksbidrag", department: dept });
      if (b.channelFee) lines.push({ account: acc.channelCommission, amount: b.channelFee, description: "Kanalprovisjon", department: dept });
    } else {
      const owner = s.owner!;
      const a = owner.agreement;
      const l = bookingLine(b, p, a, vat, 1, b.nights, settings.country);
      const commissionGross = l.commission + l.commissionVat;
      if (commissionGross) lines.push({ account: acc.managementFeeRevenue, amount: -commissionGross, vatCode: vat ? "3" : undefined, description: `Honorar ${a.commissionPercent} %`, department: dept });
      if (a.cleaningFeeTo === "manager" && b.cleaningFee) lines.push({ account: acc.cleaningRevenue, amount: -b.cleaningFee, vatCode: vat ? "3" : undefined, department: dept });
      lines.push({ account: acc.ownerPayable, amount: -l.net, description: `Til eier ${owner.name}`, department: dept });
      if (lodging) lines.push({ account: acc.lodgingTaxPayable, amount: -lodging.gross, description: "Besøksbidrag (eier er selger)", department: dept });
      if (a.channelFeesBorneBy === "manager" && b.channelFee) lines.push({ account: acc.channelCommission, amount: b.channelFee, description: "Kanalprovisjon", department: dept });
    }
    // Kundefordring på kanal/gjest = det som gjenstår for å balansere (gjestens betaling minus provisjon kanalen trekker).
    const rest = -lines.reduce((s2, x) => s2 + x.amount, 0);
    lines.unshift({ account: acc.receivable, amount: rest, description: b.channel, department: dept });
    entries.push({ date, description: `${b.code} ${b.guestName} (${p.nickname})`, kind: "booking", sourceId: b.id, lines });
  }

  // --- Utgifter ---
  for (const e of data.expenses) {
    if (!inPeriod(e.date, period)) continue;
    const p = e.propertyId ? propById.get(e.propertyId) : undefined;
    const dept = p?.nickname;
    const lines: JournalLine[] = [];
    const owner = p?.ownerId ? data.owners.find((o) => o.id === p.ownerId) : undefined;
    if (e.billableToOwner && owner) {
      const l = expenseLine(e, p!.nickname, owner.agreement, vat, settings.country);
      lines.push({ account: acc.ownerPayable, amount: e.amount, description: `Utlegg for ${owner.name}`, department: dept });
      if (l.markup) {
        lines.push({ account: acc.ownerPayable, amount: l.markup, description: "Påslag utlegg", department: dept });
        lines.push({ account: acc.managementFeeRevenue, amount: -l.markup, vatCode: vat ? "3" : undefined, description: "Påslag utlegg", department: dept });
      }
    } else {
      const base = e.amount - e.vatAmount;
      const code = vat && e.vatAmount > 0 ? inputVatCode(base > 0 ? e.vatAmount / base : 0.25) : undefined;
      lines.push({ account: acc.expense[e.category], amount: e.amount, vatCode: code, department: dept });
    }
    lines.push({ account: acc.supplierPayable, amount: -e.amount, description: e.vendor, department: dept });
    entries.push({ date: e.date, description: e.description, kind: "expense", sourceId: e.id, lines });
  }

  // --- Månedshonorar og utbetaling til eiere ---
  const months = monthsIn(period);
  for (const owner of data.owners) {
    for (const m of months) {
      const st = computeOwnerStatement({ owner, period: m, properties: data.properties, bookings: data.bookings, expenses: data.expenses, managerVatRegistered: vat, country: settings.country });
      const fee = st.totals.monthlyFee + st.totals.monthlyFeeVat;
      if (fee) {
        entries.push({
          date: addDays(m.to, -1),
          description: `Fast månedshonorar ${owner.name} ${m.label}`,
          kind: "owner_settlement",
          sourceId: st.id,
          lines: [
            { account: acc.ownerPayable, amount: fee },
            { account: acc.managementFeeRevenue, amount: -fee, vatCode: vat ? "3" : undefined },
          ],
        });
      }
    }
    // Utbetaling for oppgjør med utbetalingsdato i perioden (forrige måneds oppgjør).
    const [y, mo] = period.from.split("-").map(Number);
    const prev = mo === 1 ? monthPeriod(y - 1, 12) : monthPeriod(y, mo - 1);
    for (const m of [prev, ...months]) {
      const st = computeOwnerStatement({ owner, period: m, properties: data.properties, bookings: data.bookings, expenses: data.expenses, managerVatRegistered: vat, country: settings.country });
      if (st.totals.payout > 0 && inPeriod(st.payoutDate, period)) {
        entries.push({
          date: st.payoutDate,
          description: `Utbetaling til ${owner.name}, oppgjør ${m.label}`,
          kind: "owner_payout",
          sourceId: st.id,
          lines: [
            { account: acc.ownerPayable, amount: st.totals.payout },
            { account: acc.bank, amount: -st.totals.payout, description: owner.bankAccount ?? undefined },
          ],
        });
      }
    }
  }

  return entries
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((e, i) => ({ ...e, voucher: startVoucher + i }));
}

function monthsIn(p: Period): Period[] {
  const out: Period[] = [];
  let [y, m] = p.from.split("-").map(Number);
  for (;;) {
    const mp = monthPeriod(y, m);
    if (mp.from >= p.to) break;
    out.push(mp);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

/** Sjekk at hvert bilag går i null. */
export function unbalanced(entries: JournalEntry[]): JournalEntry[] {
  return entries.filter((e) => e.lines.reduce((s, l) => s + l.amount, 0) !== 0);
}

/** Splitter en linje med mva-kode i netto + mva-linje. */
export function splitVat(line: JournalLine, outputVatAccount: string, inputVatAccount: string): JournalLine[] {
  if (!line.vatCode) return [line];
  const def = VAT_CODES[line.vatCode];
  if (!def) return [line];
  const net = Math.round(line.amount / (1 + def.rate));
  const v = line.amount - net;
  return [
    { ...line, amount: net },
    { account: def.direction === "output" ? outputVatAccount : inputVatAccount, amount: v, vatCode: line.vatCode, description: `Mva ${line.vatCode}`, department: line.department },
  ];
}

/** Saldo per konto, med mva splittet ut. */
export function trialBalance(entries: JournalEntry[], outputVatAccount: string, inputVatAccount: string) {
  const map = new Map<string, number>();
  for (const e of entries)
    for (const l of e.lines)
      for (const x of splitVat(l, outputVatAccount, inputVatAccount)) map.set(x.account, (map.get(x.account) ?? 0) + x.amount);
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([account, balance]) => ({ account, name: ACCOUNT_NAMES[account] ?? "", balance }));
}
