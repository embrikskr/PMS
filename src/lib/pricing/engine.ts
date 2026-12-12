/**
 * Regelbasert prismotor. Ren funksjon: ingen database, ingen nettverk.
 * Gir én anbefalt pris per ledig natt med begrunnelser på norsk.
 *
 * Grunnlaget er bare det vi faktisk vet: eget belegg, hull mellom bookinger, ukedag,
 * vertens sesonger, norske helligdager og skoleferier (beregnet), tid til ankomst og
 * arrangementer verten selv har lagt inn. Ingen markedsdata eller konkurrentpriser.
 */
import { addDaysISO, diffDays, inMonthDayRange, weekday, type ISODate } from "./dates";
import { DEFAULT_HOLIDAY_PCT, HOLIDAY_KIND, HOLIDAY_LABELS, holidaysOn, profileFor } from "./holidays";
import type { PricingRules } from "./settings";

export type EngineInput = {
  today: ISODate;
  /** Antall netter frem i tid som skal prises. */
  days: number;
  basePrice: number;
  minPrice?: number | null;
  maxPrice?: number | null;
  propertyType?: string | null;
  rules: PricingRules;
  /** Nåværende pris per dato (fra kalenderen). Mangler = grunnpris. */
  currentPrices: Record<ISODate, number | null | undefined>;
  /** Netter som er opptatt (booket eller blokkert). */
  bookedNights: Set<ISODate>;
  /** Netter som er manuelt stengt – prises ikke. */
  closedNights?: Set<ISODate>;
  defaultMinStay?: number;
  /** Arrangementer og datoer verten selv har lagt inn. Motoren kjenner ingen andre arrangementer. */
  events?: HostEvent[];
};

/** Vertens egne arrangementer (konsert, messe, lokal festival …) med prisjustering. */
export type HostEvent = {
  name: string;
  from: ISODate;
  /** Til og med. */
  to: ISODate;
  adjustPct: number;
};

export type PricedNight = {
  date: ISODate;
  currentPrice: number;
  price: number;
  minStay?: number;
  reasons: string[];
};

const fmtPct = (p: number) => `${p > 0 ? "+" : ""}${Math.round(p)} %`;

export function occupancy(bookedNights: Set<ISODate>, from: ISODate, days: number): number {
  let booked = 0;
  for (let i = 0; i < days; i++) if (bookedNights.has(addDaysISO(from, i))) booked++;
  return days > 0 ? booked / days : 0;
}

/** Ledige perioder (fra, lengde) mellom to opptatte netter. */
export function findGaps(bookedNights: Set<ISODate>, from: ISODate, days: number): { start: ISODate; length: number }[] {
  const gaps: { start: ISODate; length: number }[] = [];
  let runStart: ISODate | null = null;
  let runLen = 0;
  let prevBooked = bookedNights.has(addDaysISO(from, -1));
  let runStartedAfterBooking = false;
  for (let i = 0; i <= days; i++) {
    const d = addDaysISO(from, i);
    const booked = bookedNights.has(d);
    if (!booked) {
      if (runStart === null) {
        runStart = d;
        runLen = 0;
        runStartedAfterBooking = prevBooked;
      }
      runLen++;
    } else if (runStart !== null) {
      if (runStartedAfterBooking) gaps.push({ start: runStart, length: runLen });
      runStart = null;
    }
    prevBooked = booked;
  }
  return gaps;
}

export function priceNights(input: EngineInput): PricedNight[] {
  const { rules, today } = input;
  const profile = profileFor(input.propertyType);
  const holidayPct = { ...DEFAULT_HOLIDAY_PCT[profile], ...rules.holidays };
  const occ = occupancy(input.bookedNights, today, rules.occupancy.windowDays);
  const occDiff = occ * 100 - rules.occupancy.targetPct;
  const occAdjust = Math.max(-rules.occupancy.maxAdjustPct, Math.min(rules.occupancy.maxAdjustPct, occDiff * 0.5));

  const orphan = new Map<ISODate, number>();
  if (rules.orphanGaps.enabled) {
    for (const gap of findGaps(input.bookedNights, today, input.days)) {
      if (gap.length <= rules.orphanGaps.maxGapNights) {
        for (let i = 0; i < gap.length; i++) orphan.set(addDaysISO(gap.start, i), gap.length);
      }
    }
  }

  const lo = input.minPrice ?? input.basePrice * 0.4;
  const hi = input.maxPrice ?? input.basePrice * 4;
  const round = (n: number) => Math.max(rules.roundTo, Math.round(n / rules.roundTo) * rules.roundTo);

  const out: PricedNight[] = [];
  for (let i = 0; i < input.days; i++) {
    const date = addDaysISO(today, i);
    if (input.bookedNights.has(date) || input.closedNights?.has(date)) continue;

    const reasons: string[] = [];
    let multiplier = 1;
    const apply = (p: number, label: string) => {
      if (!p) return;
      multiplier *= 1 + p / 100;
      reasons.push(`${label} ${fmtPct(p)}`);
    };

    if (rules.weekendNights.includes(weekday(date))) apply(rules.weekendUpliftPct, "Helg");

    // Høytider: bruk den største, ikke stable flere.
    const hol = holidaysOn(date)
      .map((k) => ({ k, p: holidayPct[k] ?? 0 }))
      .sort((a, b) => Math.abs(b.p) - Math.abs(a.p))[0];
    if (hol) apply(hol.p, `${HOLIDAY_LABELS[hol.k]} (${HOLIDAY_KIND[hol.k]})`);

    // Vertens egne arrangementer: største justering gjelder hvis flere overlapper.
    const ev = (input.events ?? [])
      .filter((e) => date >= e.from && date <= e.to && e.adjustPct)
      .sort((a, b) => Math.abs(b.adjustPct) - Math.abs(a.adjustPct))[0];
    if (ev) apply(ev.adjustPct, `${ev.name} (eget arrangement)`);

    for (const s of rules.seasons) {
      if (inMonthDayRange(date, s.from, s.to)) apply(s.adjustPct, s.name || "Sesong");
    }

    const lead = diffDays(date, today);
    if (lead < rules.lastMinute.days && rules.lastMinute.discountPct > 0) {
      apply(-rules.lastMinute.discountPct, `Siste liten (${lead} d)`);
    } else if (lead >= rules.farOut.days) {
      apply(rules.farOut.upliftPct, "Langt frem i tid");
    }

    if (lead < 60 && Math.abs(occAdjust) >= 1) {
      apply(occAdjust, `Belegg ${Math.round(occ * 100)} % mot mål ${rules.occupancy.targetPct} %`);
    }

    let minStay: number | undefined;
    const gapLen = orphan.get(date);
    if (gapLen) {
      apply(-rules.orphanGaps.discountPct, `Hull på ${gapLen} natt${gapLen > 1 ? "er" : ""}`);
      if ((input.defaultMinStay ?? 1) > gapLen) minStay = gapLen;
    }

    const current = Number(input.currentPrices[date] ?? input.basePrice);
    let price = round(input.basePrice * multiplier);
    const step = rules.maxChangePct / 100;
    if (current > 0 && Math.abs(price - current) > current * step) {
      price = round(price > current ? current * (1 + step) : current * (1 - step));
      reasons.push(`Begrenset til ±${rules.maxChangePct} % fra nåpris`);
    }
    if (price < lo) {
      price = round(lo);
      reasons.push("Begrenset av minstepris");
    } else if (price > hi) {
      price = round(hi);
      reasons.push("Begrenset av makspris");
    }

    if (!reasons.length) reasons.push("Grunnpris");
    out.push({ date, currentPrice: current, price, minStay, reasons });
  }
  return out;
}
