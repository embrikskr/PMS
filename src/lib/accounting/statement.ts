import type { Country } from "../billing/tax";
import { managementFeeVatRate } from "./accounts";
import { addDays, daysBetween, inPeriod, nightsInPeriod } from "./period";
import type {
  AcctBooking,
  AcctExpense,
  AcctProperty,
  Owner,
  OwnerAgreement,
  OwnerStatement,
  Period,
  Recognition,
  StatementBookingLine,
  StatementExpenseLine,
} from "./types";

const r = (n: number) => (n < 0 ? -Math.round(-n) : Math.round(n));

/** Bookinger som gir inntekt (ikke avbestilte, forespørsler, blokkeringer eller eieropphold). */
export function isRevenueBooking(b: AcctBooking): boolean {
  return b.kind === "reservation" && b.status !== "cancelled" && b.status !== "inquiry";
}

/** Andel av bookingen som hører til perioden etter avtalens regel. */
export function recognizedShare(b: AcctBooking, period: Period, recognition: Recognition): { share: number; nights: number } {
  if (recognition === "checkin") return inPeriod(b.checkIn, period) ? { share: 1, nights: b.nights } : { share: 0, nights: 0 };
  if (recognition === "checkout") {
    // Utsjekk på første dag i neste måned hører til måneden oppholdet sluttet i.
    const lastNight = addDays(b.checkOut, -1);
    return inPeriod(lastNight, period) ? { share: 1, nights: b.nights } : { share: 0, nights: 0 };
  }
  const nights = nightsInPeriod(b.checkIn, b.checkOut, period);
  const total = Math.max(1, daysBetween(b.checkIn, b.checkOut));
  return { share: nights / total, nights };
}

/** Beregner én bookinglinje i et eieroppgjør. */
export function bookingLine(
  b: AcctBooking,
  property: AcctProperty,
  a: OwnerAgreement,
  managerVatRegistered: boolean,
  share = 1,
  nights = b.nights,
  country: Country = "NO",
): StatementBookingLine {
  const accommodation = r(b.accommodation * share);
  const cleaningFee = r(b.cleaningFee * share);
  const extraFees = r(b.extraFees * share);
  const fee = r(b.channelFee * share);

  const revenue = accommodation + extraFees + (a.cleaningFeeTo === "owner" ? cleaningFee : 0);
  const channelFee = a.channelFeesBorneBy === "owner" ? fee : 0;

  let base: number;
  switch (a.commissionBase) {
    case "accommodation":
      base = accommodation;
      break;
    case "accommodation_cleaning":
      base = accommodation + cleaningFee;
      break;
    case "gross":
      base = accommodation + cleaningFee + extraFees;
      break;
    case "net_of_channel_fees":
      base = accommodation + cleaningFee + extraFees - fee;
      break;
  }
  base = Math.max(0, base);
  const commission = r((base * a.commissionPercent) / 100);
  const commissionVat = managerVatRegistered ? r(commission * managementFeeVatRate(country, b.checkOut)) : 0;

  return {
    bookingId: b.id,
    code: b.code,
    propertyId: property.id,
    propertyName: property.nickname,
    guestName: b.guestName,
    channel: b.channel,
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    nights,
    share,
    accommodation,
    cleaningFee,
    extraFees,
    revenue,
    channelFee,
    commissionBase: base,
    commission,
    commissionVat,
    net: revenue - channelFee - commission - commissionVat,
  };
}

export function expenseLine(e: AcctExpense, propertyName: string, a: OwnerAgreement, managerVatRegistered: boolean, country: Country = "NO"): StatementExpenseLine {
  const markupNet = r((e.amount * a.expenseMarkupPercent) / 100);
  const markup = managerVatRegistered ? markupNet + r(markupNet * managementFeeVatRate(country, e.date)) : markupNet;
  return {
    expenseId: e.id,
    date: e.date,
    propertyName,
    description: e.description,
    category: e.category,
    amount: e.amount,
    markup,
    total: e.amount + markup,
  };
}

export interface StatementInput {
  owner: Owner;
  period: Period;
  properties: AcctProperty[];
  bookings: AcctBooking[];
  expenses: AcctExpense[];
  managerVatRegistered: boolean;
  /** Forvalterens land: avgjør mva-sats på honoraret. Standard Norge. */
  country?: Country;
  status?: OwnerStatement["status"];
}

export function computeOwnerStatement(input: StatementInput): OwnerStatement {
  const { owner, period, managerVatRegistered } = input;
  const a = owner.agreement;
  const props = input.properties.filter((p) => p.ownerId === owner.id);
  const byId = new Map(props.map((p) => [p.id, p]));

  const bookings: StatementBookingLine[] = [];
  for (const b of input.bookings) {
    const p = byId.get(b.propertyId);
    if (!p || !isRevenueBooking(b)) continue;
    const { share, nights } = recognizedShare(b, period, a.recognition);
    if (share <= 0) continue;
    bookings.push(bookingLine(b, p, a, managerVatRegistered, share, nights, input.country));
  }
  bookings.sort((x, y) => (x.checkIn < y.checkIn ? -1 : x.checkIn > y.checkIn ? 1 : 0));

  const expenses: StatementExpenseLine[] = input.expenses
    .filter((e) => e.billableToOwner && e.propertyId && byId.has(e.propertyId) && inPeriod(e.date, period))
    .map((e) => expenseLine(e, byId.get(e.propertyId!)!.nickname, a, managerVatRegistered, input.country))
    .sort((x, y) => (x.date < y.date ? -1 : 1));

  const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + f(x), 0);
  const revenue = sum(bookings, (l) => l.revenue);
  const channelFees = sum(bookings, (l) => l.channelFee);
  const commission = sum(bookings, (l) => l.commission);
  const commissionVat = sum(bookings, (l) => l.commissionVat);
  const monthlyFee = props.length > 0 && period.from >= a.validFrom.slice(0, 7) + "-01" ? a.monthlyFee : 0;
  const monthlyFeeVat = managerVatRegistered ? r(monthlyFee * managementFeeVatRate(input.country ?? "NO", period.from)) : 0;
  const expenseTotal = sum(expenses, (e) => e.total);
  const payout = revenue - channelFees - commission - commissionVat - monthlyFee - monthlyFeeVat - expenseTotal;

  const day = Math.min(28, Math.max(1, a.payoutDay));
  const payoutDate = `${period.to.slice(0, 7)}-${String(day).padStart(2, "0")}`;

  return {
    id: `${owner.id}:${period.from}`,
    ownerId: owner.id,
    ownerName: owner.name,
    period,
    propertyIds: props.map((p) => p.id),
    bookings,
    expenses,
    totals: {
      nights: sum(bookings, (l) => l.nights),
      bookings: bookings.length,
      revenue,
      channelFees,
      commission,
      commissionVat,
      monthlyFee,
      monthlyFeeVat,
      expenses: expenseTotal,
      payout,
    },
    payoutDate,
    status: input.status ?? "draft",
  };
}
