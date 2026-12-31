/**
 * Regelbasert prismotor. Ren funksjon: ingen database, ingen nettverk.
 * Gir én anbefalt pris per ledig natt med begrunnelser. Begrunnelsene er på norsk som standard
 * (det er de som lagres og sendes til AI); `locale` gir dem på dashbordspråket for visning.
 *
 * Grunnlaget er bare det vi faktisk vet: eget belegg, hull mellom bookinger, ukedag,
 * vertens sesonger, norske helligdager og skoleferier (beregnet), tid til ankomst,
 * arrangementer verten selv har lagt inn, hotellbelegget i området per måned (SSB), skisesongen og
 * medianprisen per måned for en gruppe sammenlignbare boliger når vi har den (market/comps.ts).
 */
import { addDaysISO, diffDays, inMonthDayRange, weekday, type ISODate } from "./dates";
import type { Locale } from "@/i18n/config";
import { pricingText } from "@/i18n/messages/app/pricing";
import { DEFAULT_HOLIDAY_PCT, HOLIDAY_KIND, holidaysOn, profileFor } from "./holidays";
import type { PricingRules } from "./settings";
import { demandIndexOn, type AreaDemand } from "./market/area";
import type { CompData } from "./market/comps";
import { skiSeasonOn, skiStatusOn, type SkiDestination } from "./market/ski";
import { winterBreaksOn } from "./winter-breaks";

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
  /** Skidestinasjonen eiendommen hører til. Mangler = ingen skisesong og ingen utenlandske vinterferier. */
  ski?: SkiDestination | null;
  /** Samletall for sammenlignbare boliger. Går foran hotellbelegget. */
  comps?: CompData | null;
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

  const areaRule = rules.area;
  const compsRule = rules.comps;
  const skiRule = rules.ski;
  const foreign = rules.foreignBreaks;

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

    // Høytider og vinterferier i nabolandene: bruk den største, ikke stable flere.
    const candidates = holidaysOn(date).map((k) => ({ p: holidayPct[k] ?? 0, label: `${t.holidays[k]} (${t.kind[HOLIDAY_KIND[k]]})` }));
    if (input.ski && foreign.enabled) {
      const breaks = winterBreaksOn(date).map((b) => ({ country: b.country, p: Math.round(foreign[b.country] * b.weight) })).filter((b) => b.p);
      if (breaks.length) candidates.push({ p: Math.max(...breaks.map((b) => b.p)), label: t.foreignBreak([...new Set(breaks.map((b) => t.countries[b.country]))].join(", ")) });
    }
    const hol = candidates.sort((a, b) => Math.abs(b.p) - Math.abs(a.p))[0];
    if (hol) apply(hol.p, hol.label);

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

    // Sesongen i markedet, bare når verten ikke har lagt inn egen sesong for datoen.
    // Prisene for sammenlignbare boliger brukes først, ellers hotellbelegget i området (SSB).
    const skiStatus = input.ski && skiRule.enabled ? skiStatusOn(input.ski, date) : null;
    if (!ownSeason) {
      const month = Number(date.slice(5, 7)) - 1;
      const comps = input.comps && compsRule.enabled ? input.comps : null;
      const area = !comps && input.area && areaRule.enabled ? input.area : null;
      const rule = comps ? compsRule : areaRule;
      const idx = comps ? demandIndexOn(comps.months, date) : area ? demandIndexOn(area.months, date) : null;
      if (idx != null) {
        const adj = Math.round(Math.max(-rule.maxAdjustPct, Math.min(rule.maxAdjustPct, (idx - 1) * rule.strengthPct)));
        if (skiStatus === "closed" && adj > 0) {
          // Månedstallene skiller ikke mellom før og etter at heisene stenger.
          reasons.push(t.skiClosed(input.ski!.name));
        } else {
          areaIdx = idx;
          if (Math.abs(adj) >= 2) {
            if (comps) apply(adj, t.comps(comps.group.destination, comps.months[month]?.medianRate ?? null, comps.annualRate, comps.source === "example"));
            else if (area) apply(adj, t.area(area.regionName, area.months[month]?.occupancyPct ?? null, area.annualOccupancyPct));
          }
        }
      } else if (skiStatus === "open") {
        apply(skiRule.seasonPct, t.skiSeason(input.ski!.name, skiSeasonOn(input.ski!, date).close));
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
