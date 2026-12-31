/**
 * Regelbasert prismotor. Ren funksjon: ingen database, ingen nettverk.
 * Gir én anbefalt pris per ledig natt med begrunnelser. Begrunnelsene er på norsk som standard
 * (det er de som lagres og sendes til AI); `locale` gir dem på dashbordspråket for visning.
 *
 * Grunnlaget er bare det vi faktisk vet: eget belegg, hull mellom bookinger, ukedag,
 * vertens sesonger, norske helligdager og skoleferier (beregnet), tid til ankomst,
 * arrangementer verten selv har lagt inn og hotellbelegget i området per måned (SSB).
 * Ingen konkurrentpriser for korttidsutleie.
 */
import { addDaysISO, diffDays, inMonthDayRange, weekday, type ISODate } from "./dates";
import type { Locale } from "@/i18n/config";
import { pricingText } from "@/i18n/messages/app/pricing";
import { DEFAULT_HOLIDAY_PCT, HOLIDAY_KIND, holidaysOn, profileFor } from "./holidays";
import type { PricingRules } from "./settings";
import { demandIndexOn, type AreaDemand } from "./market/area";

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
  /** Netter som er manuelt stengt, eller som verten har låst med egen pris – prises ikke. */
  closedNights?: Set<ISODate>;
  defaultMinStay?: number;
  /** Minimum netter som står i kalenderen nå per dato. Mangler = defaultMinStay. */
  currentMinStays?: Record<ISODate, number | null | undefined>;
  /** Arrangementer og datoer verten selv har lagt inn. Motoren kjenner ingen andre arrangementer. */
  events?: HostEvent[];
  /** Etterspørsel i området per måned (SSB). Mangler = ingen områdejustering. */
  area?: AreaDemand | null;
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

export function priceNights(input: EngineInput, locale: Locale = "nb"): PricedNight[] {
  const { rules, today } = input;
  const t = pricingText[locale].engine;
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

    if (rules.weekendNights.includes(weekday(date))) apply(rules.weekendUpliftPct, t.weekend);

    // Høytider: bruk den største, ikke stable flere.
    const hol = holidaysOn(date)
      .map((k) => ({ k, p: holidayPct[k] ?? 0 }))
      .sort((a, b) => Math.abs(b.p) - Math.abs(a.p))[0];
    if (hol) apply(hol.p, `${t.holidays[hol.k]} (${t.kind[HOLIDAY_KIND[hol.k]]})`);

    // Vertens egne arrangementer: største justering gjelder hvis flere overlapper.
    const ev = (input.events ?? [])
      .filter((e) => date >= e.from && date <= e.to && e.adjustPct)
      .sort((a, b) => Math.abs(b.adjustPct) - Math.abs(a.adjustPct))[0];
    if (ev) apply(ev.adjustPct, `${ev.name} (${t.ownEvent})`);

    let ownSeason = false;
    let ownSeasonPct = 0;
    for (const s of rules.seasons) {
      if (inMonthDayRange(date, s.from, s.to)) {
        ownSeason = true;
        ownSeasonPct = Math.max(ownSeasonPct, s.adjustPct);
        apply(s.adjustPct, s.name || t.season);
      }
    }
    let areaIdx: number | null = null;

    // Områdets sesong (SSB): bare når verten ikke har lagt inn egen sesong for datoen.
    const areaRule = rules.area ?? { enabled: true, strengthPct: 50, maxAdjustPct: 25 };
    if (input.area && areaRule.enabled && !ownSeason) {
      const idx = demandIndexOn(input.area.months, date);
      areaIdx = idx;
      if (idx != null) {
        const raw = (idx - 1) * areaRule.strengthPct;
        const adj = Math.round(Math.max(-areaRule.maxAdjustPct, Math.min(areaRule.maxAdjustPct, raw)));
        if (Math.abs(adj) >= 2) {
          const m = input.area.months[Number(date.slice(5, 7)) - 1];
          apply(adj, t.area(input.area.regionName, m?.occupancyPct ?? null, input.area.annualOccupancyPct));
        }
      }
    }

    const lead = diffDays(date, today);
    if (lead < rules.lastMinute.days && rules.lastMinute.discountPct > 0) {
      apply(-rules.lastMinute.discountPct, t.lastMinute(lead));
    } else if (lead >= rules.farOut.days) {
      apply(rules.farOut.upliftPct, t.farOut);
    }

    if (lead < 60 && Math.abs(occAdjust) >= 1) {
      apply(occAdjust, t.occupancy(Math.round(occ * 100), rules.occupancy.targetPct));
    }

    const gapLen = orphan.get(date);
    if (gapLen) apply(-rules.orphanGaps.discountPct, t.gap(gapLen));

    // Anbefalt minimum netter.
    const def = input.defaultMinStay ?? 1;
    let rec = def;
    let why: keyof typeof t.minStayWhy | null = null;
    const ms = rules.minStay;
    if (ms?.enabled) {
      const high = (hol && hol.p >= 15) || ownSeasonPct >= 15 || (!ownSeason && areaIdx != null && areaIdx >= ms.highSeasonIndex);
      if (high && ms.highSeasonNights > rec) {
        rec = ms.highSeasonNights;
        why = "highSeason";
      } else if (rules.weekendNights.includes(weekday(date)) && ms.weekendNights > rec) {
        rec = ms.weekendNights;
        why = "weekend";
      }
      if (lead < ms.lastMinuteDays && rec > ms.lastMinuteNights) {
        rec = ms.lastMinuteNights;
        why = "lastMinute";
      }
    }
    if (gapLen && rec > gapLen) {
      rec = gapLen;
      why = "gap";
    }
    const currentMin = input.currentMinStays?.[date] ?? def;
    const minStay = rec !== currentMin && (why || rec === def) ? rec : undefined;

    const current = Number(input.currentPrices[date] ?? input.basePrice);
    let price = round(input.basePrice * multiplier);
    const step = rules.maxChangePct / 100;
    if (current > 0 && Math.abs(price - current) > current * step) {
      price = round(price > current ? current * (1 + step) : current * (1 - step));
      reasons.push(t.limitedChange(rules.maxChangePct));
    }
    if (price < lo) {
      price = round(lo);
      reasons.push(t.minPrice);
    } else if (price > hi) {
      price = round(hi);
      reasons.push(t.maxPrice);
    }

    if (!reasons.length) reasons.push(t.base);
    if (minStay != null) reasons.push(t.minStay(minStay, why ? t.minStayWhy[why] : t.minStayWhy.standard));
    out.push({ date, currentPrice: current, price, minStay, reasons });
  }
  return out;
}

/**
 * De samme nettene med regelbegrunnelsene på et annet språk, for visning i dashbordet.
 * Priser og rekkefølge er uendret. Begrunnelser som er lagt til etter regelmotoren (AI) beholdes som de er.
 */
export function localizeReasons(nights: PricedNight[], input: EngineInput, locale: Locale): PricedNight[] {
  if (locale === "nb") return nights;
  const localized = new Map(priceNights(input, locale).map((n) => [n.date, n.reasons]));
  return nights.map((n) => {
    const own = localized.get(n.date);
    return own ? { ...n, reasons: [...own, ...n.reasons.slice(own.length)] } : n;
  });
}
