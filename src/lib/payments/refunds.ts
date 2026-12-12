/**
 * Refusjon ved avbestilling, regnet ut på serveren fra avbestillingsregelen som gjaldt for
 * betalingen. Skadegebyret refunderes ikke. Rene funksjoner, dekket av tester.
 */
import { CANCELLATION_POLICIES, DEFAULT_POLICY_ID, refundFor, type CancellationPolicy } from "./policies";
import type { Payment } from "./types";

export interface PolicyRefund {
  policy: CancellationPolicy;
  daysBefore: number;
  pct: number;
  /** Skadegebyr som holdes utenfor (øre). */
  nonRefundable: number;
  /** Det regelen gir totalt for denne betalingen (øre), før tidligere refusjoner. */
  entitled: number;
  /** Det som gjenstår å refundere etter regelen (øre). */
  amount: number;
  /** Det meste som kan refunderes i det hele tatt (trukket minus refundert). */
  maxRefundable: number;
}

/** YYYY-MM-DD som lokal dato, slik refundFor() regner dager. */
export function dayToDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Dagens dato der verten er (norsk tid), uavhengig av serverens tidssone. */
export function todayInOslo(now: Date = new Date()): Date {
  const iso = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return dayToDate(iso);
}

export function computePolicyRefund(args: {
  policy: CancellationPolicy;
  captured: number;
  refunded: number;
  damageFee?: number;
  checkIn: string;
  today: Date;
}): PolicyRefund {
  const nonRefundable = Math.max(0, Math.min(args.damageFee ?? 0, args.captured));
  const base = args.captured - nonRefundable;
  const r = refundFor(args.policy, { paid: base, checkIn: dayToDate(args.checkIn), today: args.today });
  const maxRefundable = Math.max(0, args.captured - args.refunded);
  return {
    policy: args.policy,
    daysBefore: r.daysBefore,
    pct: r.pct,
    nonRefundable,
    entitled: r.amount,
    amount: Math.max(0, Math.min(r.amount - args.refunded, maxRefundable)),
    maxRefundable,
  };
}

/** Regelen som ble lagret på betalingen ved kjøp, ellers `fallback` (gjeldende regel for eiendommen). */
export function policyForPayment(payment: Pick<Payment, "cancellationPolicyId">, fallback?: CancellationPolicy): CancellationPolicy {
  const id = payment.cancellationPolicyId;
  return (id && CANCELLATION_POLICIES[id]) || fallback || CANCELLATION_POLICIES[DEFAULT_POLICY_ID];
}

export function policyRefundForPayment(payment: Payment, today: Date = todayInOslo(), fallback?: CancellationPolicy): PolicyRefund {
  return computePolicyRefund({
    policy: policyForPayment(payment, fallback),
    captured: payment.capturedAmount,
    refunded: payment.refundedAmount,
    damageFee: payment.protection?.damageFee ?? 0,
    checkIn: payment.stay.checkIn,
    today,
  });
}
