/**
 * Besøksbidrag og andre lokale overnattingsavgifter: regelmotor og månedsrapport per kommune.
 *
 * Regler (besøksbidragsloven og forskrift om overnattingsavgift, se kilder i levy-registry.ts):
 * - 3 % av vederlaget for overnattingen ekskl. mva. Mva kommer i tillegg.
 * - Bare opphold under 30 døgn sammenhengende.
 * - Avgift betales bare for nettene som faller innenfor perioden avgiften gjelder. Derfor regnes
 *   det per natt, med regelen som gjaldt den natten.
 * - Kanalprovisjon kan ikke trekkes fra grunnlaget (tolkningsuttalelsen).
 * - Den som selger overnattingen krever inn og betaler (§ 2-4 første ledd). Er tilbyderen ikke
 *   mva-registrert og en formidler krever inn betalingen, er formidleren ansvarlig overfor
 *   kommunen (§ 2-4 annet ledd).
 * - Mva-registrerte rapporterer og betaler med samme terminer som mva-meldingen; andre årlig
 *   innen 10. mars året etter (§ 2-4 tredje til femte ledd).
 *
 * Ren logikk uten I/O. Beløp i øre, datoer som ISO-dager.
 */
import { vatRate, type Country, type LodgingTaxRule } from "../billing/tax";
import { channelLabel, financeText } from "@/i18n/messages/app/finance";
import { monthLabel, numLabel, type UiLocale } from "./format";
import { csvAmount, toCsv, type CsvCell } from "./csv";
import { findMunicipality, isCalculated, MUNICIPALITY_LEVIES, NO_LEVY_MAX_NIGHTS, type LevyStatus, type MunicipalityLevy } from "./levy-registry";
import { addDays, termOf, vatDueDate } from "./period";
import { isRevenueBooking } from "./statement";
import type { AcctBooking, AcctProperty, ChannelId, Owner, Period } from "./types";

export type LevyKind = "percent" | "per_night" | "per_guest_night";

/** Lokal avgift verten har lagt inn selv (kommune/land vi ikke har, eller rettet startdato). */
export interface CustomLevyRule {
  id: string;
  name: string;
  /** Kommunenummer regelen gjelder. Samme nummer som en kommune i listen overstyrer listen. */
  municipalityCode: string | null;
  /** Alternativt: bare disse eiendommene. Tom = alle i kommunen. */
  propertyIds: string[];
  kind: LevyKind;
  /** percent: prosent (3 = 3 %). Ellers beløp i øre per natt / per gjest per natt. */
  value: number;
  validFrom: string;
  validTo: string | null;
  /** Gjelder bare opphold kortere enn dette. null = ingen grense. */
  maxNights: number | null;
}

/** Normalisert regel motoren regner med. */
export interface LevyRule {
  id: string;
  name: string;
  municipalityCode: string | null;
  municipality: string;
  kind: LevyKind;
  /** Andel (0.03) for percent, ellers øre. */
  value: number;
  validFrom: string;
  validTo: string | null;
  maxNights: number | null;
  source: "registry" | "custom";
  /** Norsk besøksbidrag: mva legges oppå, og formidlerregelen i § 2-4 gjelder. */
  national: boolean;
}

export type ChannelCollects = Partial<Record<ChannelId, boolean>>;

/**
 * Krever kanalen inn betalingen fra gjesten? Avgjør om formidleren kan være ansvarlig.
 * Standardverdier er forsiktige: bare kanaler som alltid tar betalingen selv. Booking.com og
 * Expedia varierer (betaling på stedet eller via kanalen), så verten må velge selv.
 */
export const DEFAULT_CHANNEL_COLLECTS: Record<ChannelId, boolean> = {
  airbnb: true,
  vrbo: true,
  booking: false,
  expedia: false,
  google: false,
  direct: false,
  other: false,
};

export interface LevyContext {
  registry?: MunicipalityLevy[];
  customRules?: CustomLevyRule[];
  channelCollects?: ChannelCollects;
  /** Er prisene på bookingene inkl. mva? */
  pricesIncludeVat: boolean;
}

const r = (n: number) => (n < 0 ? -Math.round(-n) : Math.round(n));

function customToRule(c: CustomLevyRule, registry: MunicipalityLevy[]): LevyRule {
  const m = findMunicipality(c.municipalityCode, registry);
  return {
    id: c.id,
    name: c.name,
    municipalityCode: c.municipalityCode,
    municipality: m?.name ?? c.name,
    kind: c.kind,
    value: c.kind === "percent" ? c.value / 100 : c.value,
    validFrom: c.validFrom,
    validTo: c.validTo,
    maxNights: c.maxNights,
    source: "custom",
    // Egen regel på en norsk kommune i listen er en retting av besøksbidraget (f.eks. startdato).
    national: Boolean(m) && c.kind === "percent",
  };
}

function registryToRule(m: MunicipalityLevy): LevyRule | null {
  if (!isCalculated(m)) return null;
  return {
    id: `no-${m.code}`,
    name: `Besøksbidrag ${m.name}`,
    municipalityCode: m.code,
    municipality: m.name,
    kind: "percent",
    value: m.rate,
    validFrom: m.validFrom!,
    validTo: m.validTo,
    maxNights: NO_LEVY_MAX_NIGHTS,
    source: "registry",
    national: true,
  };
}

/** Regler som kan gjelde en eiendom. Egne regler overstyrer listen for samme kommune. */
export function rulesForProperty(p: Pick<AcctProperty, "id" | "municipalityCode">, ctx: Pick<LevyContext, "registry" | "customRules">): LevyRule[] {
  const registry = ctx.registry ?? MUNICIPALITY_LEVIES;
  const custom = (ctx.customRules ?? []).filter((c) =>
    c.propertyIds.length ? c.propertyIds.includes(p.id) : Boolean(c.municipalityCode) && c.municipalityCode === p.municipalityCode,
  );
  if (custom.length) return custom.map((c) => customToRule(c, registry));
  const m = findMunicipality(p.municipalityCode, registry);
  const rule = m ? registryToRule(m) : null;
  return rule ? [rule] : [];
}

/** Regelen som gjelder en bestemt natt (seneste startdato vinner). */
export function ruleForNight(rules: LevyRule[], night: string): LevyRule | null {
  let best: LevyRule | null = null;
  for (const rule of rules) {
    if (rule.validFrom > night) continue;
    if (rule.validTo && night > rule.validTo) continue;
    if (!best || rule.validFrom > best.validFrom) best = rule;
  }
  return best;
}

export type LevyCollector = "channel" | "host";

/**
 * Hvem er ansvarlig for å betale inn til kommunen? Formidleren bare når tilbyderen ikke er
 * mva-registrert og kanalen krever inn betalingen (§ 2-4 annet ledd). For egne lokale regler
 * kjenner vi ikke regelverket, så verten står alltid som ansvarlig.
 */
export function levyCollector(channel: ChannelId, sellerVatRegistered: boolean, rule: Pick<LevyRule, "national">, channelCollects?: ChannelCollects): LevyCollector {
  if (!rule.national || sellerVatRegistered || channel === "direct") return "host";
  const collects = { ...DEFAULT_CHANNEL_COLLECTS, ...(channelCollects ?? {}) }[channel];
  return collects ? "channel" : "host";
}

export interface StayLevySegment {
  rule: LevyRule;
  nights: number;
  /** Grunnlag ekskl. mva for nettene i segmentet. */
  base: number;
  amount: number;
  /** Mva oppå avgiften (bare norsk besøksbidrag når selger er mva-registrert). */
  vat: number;
}

export interface StayLevy {
  /** Netter i perioden (alle, også uten avgift). */
  nightsInScope: number;
  segments: StayLevySegment[];
  base: number;
  amount: number;
  vat: number;
  /** Hvorfor det ikke ble beregnet noe (når amount er 0). */
  exempt: "long_stay" | "no_rule" | "not_started" | null;
}

/** Grunnlaget for hele oppholdet ekskl. mva: overnatting, obligatorisk rengjøring og gebyrer. */
export function stayNetBase(b: Pick<AcctBooking, "accommodation" | "cleaningFee" | "extraFees" | "checkIn">, country: Country, sellerVatRegistered: boolean, pricesIncludeVat: boolean): number {
  const gross = b.accommodation + b.cleaningFee + b.extraFees;
  if (!sellerVatRegistered || !pricesIncludeVat) return gross;
  return r(gross / (1 + vatRate(country, "accommodation", b.checkIn)));
}

/**
 * Avgift for et opphold, eventuelt bare nettene innenfor en periode. Regnes per natt med regelen
 * som gjaldt den natten, så satsendringer og startdato midt i et opphold blir riktige.
 */
export function computeStayLevy(
  b: Pick<AcctBooking, "accommodation" | "cleaningFee" | "extraFees" | "checkIn" | "checkOut" | "nights" | "guests">,
  property: Pick<AcctProperty, "id" | "municipalityCode" | "country">,
  sellerVatRegistered: boolean,
  ctx: LevyContext,
  period?: Pick<Period, "from" | "to">,
): StayLevy {
  const rules = rulesForProperty(property, ctx);
  const totalNights = Math.max(1, b.nights);
  const netBase = stayNetBase(b, property.country, sellerVatRegistered, ctx.pricesIncludeVat);
  const perNight = netBase / totalNights;
  const guests = Math.max(1, b.guests ?? 1);

  const byRule = new Map<string, { rule: LevyRule; nights: number }>();
  let nightsInScope = 0;
  let longStay = false;
  let before = false;
  for (let i = 0; i < totalNights; i++) {
    const night = addDays(b.checkIn, i);
    if (period && (night < period.from || night >= period.to)) continue;
    nightsInScope++;
    const rule = ruleForNight(rules, night);
    if (!rule) {
      if (rules.some((x) => x.validFrom > night)) before = true;
      continue;
    }
    if (rule.maxNights !== null && totalNights >= rule.maxNights) {
      longStay = true;
      continue;
    }
    const cur = byRule.get(rule.id) ?? { rule, nights: 0 };
    cur.nights++;
    byRule.set(rule.id, cur);
  }

  const segments: StayLevySegment[] = [...byRule.values()].map(({ rule, nights }) => {
    const base = r(perNight * nights);
    const amount = Math.max(0, rule.kind === "percent" ? r(perNight * nights * rule.value) : rule.kind === "per_night" ? rule.value * nights : rule.value * nights * guests);
    const vat = rule.national && sellerVatRegistered ? r(amount * vatRate(property.country, "lodging_tax", b.checkIn)) : 0;
    return { rule, nights, base, amount, vat };
  });
  const amount = segments.reduce((s, x) => s + x.amount, 0);
  return {
    nightsInScope,
    segments,
    base: segments.reduce((s, x) => s + x.base, 0),
    amount,
    vat: segments.reduce((s, x) => s + x.vat, 0),
    exempt: amount > 0 || segments.length ? null : longStay ? "long_stay" : before ? "not_started" : "no_rule",
  };
}

// ---------------------------------------------------------------------------
// Månedsrapport per kommune, alle kanaler
// ---------------------------------------------------------------------------

export interface LevyChannelRow {
  channel: ChannelId;
  stays: number;
  nights: number;
  base: number;
  amount: number;
  /** Kanalen er ansvarlig for innbetaling. */
  channelResponsible: number;
  /** Verten skal rapportere og betale inn. */
  hostPays: number;
}

export interface LevyStayLine {
  bookingId: string;
  code: string;
  propertyName: string;
  ownerName: string | null;
  guestName: string;
  channel: ChannelId;
  checkIn: string;
  checkOut: string;
  /** Netter med avgift i måneden. */
  nights: number;
  ruleName: string;
  rateLabel: string;
  /** Satsen som tall, så visningen kan skrive den på leserens språk. */
  rate?: { kind: LevyKind; value: number };
  base: number;
  amount: number;
  vat: number;
  collector: LevyCollector;
}

export interface LevyMunicipalityRow {
  key: string;
  municipalityCode: string | null;
  municipality: string;
  ruleName: string;
  rateLabel: string;
  /** Satsen som tall, så visningen kan skrive den på leserens språk. */
  rate?: { kind: LevyKind; value: number };
  source: "registry" | "custom";
  status: LevyStatus | null;
  startConfirmed: boolean;
  stays: number;
  nights: number;
  base: number;
  amount: number;
  vat: number;
  channelResponsible: number;
  hostPays: number;
  /** Mva på delen verten betaler inn. */
  hostVat: number;
  channels: LevyChannelRow[];
  lines: LevyStayLine[];
}

export interface LevyMonthReport {
  period: Period;
  rows: LevyMunicipalityRow[];
  totals: { stays: number; nights: number; base: number; amount: number; vat: number; channelResponsible: number; hostPays: number };
  /** Opphold i kommuner der avgiften er søkt/godkjent, men ikke trådt i kraft (beregnes ikke). */
  notInForce: { municipalityCode: string; municipality: string; status: LevyStatus; validFrom: string | null; stays: number; nights: number }[];
  /** Opphold på 30 netter eller mer i kommuner med avgift. */
  longStays: number;
  /** Opphold i perioden uten noen avgiftsregel. */
  noRuleStays: number;
  /** Norske eiendommer med opphold i perioden som mangler kommune. */
  missingMunicipality: { propertyId: string; name: string }[];
}

export interface LevyReportInput {
  properties: AcctProperty[];
  bookings: AcctBooking[];
  owners: Owner[];
  /** Er organisasjonen mva-registrert? */
  orgVatRegistered: boolean;
}

export function rateLabel(rule: Pick<LevyRule, "kind" | "value">): string {
  if (rule.kind === "percent") return `${(rule.value * 100).toLocaleString("nb-NO", { maximumFractionDigits: 2 })} %`;
  const amount = (rule.value / 100).toLocaleString("nb-NO", { maximumFractionDigits: 2 });
  return rule.kind === "per_night" ? `${amount} per natt` : `${amount} per gjest per natt`;
}

/** Hvem selger overnattingen (samme regel som i reports.seller). */
function sellerOf(input: LevyReportInput, p: AcctProperty): { vatRegistered: boolean; ownerName: string | null } {
  const owner = p.ownerId ? input.owners.find((o) => o.id === p.ownerId) ?? null : null;
  if (!owner || owner.agreement.model === "principal") return { vatRegistered: input.orgVatRegistered, ownerName: null };
  return { vatRegistered: owner.vatRegistered, ownerName: owner.name };
}

/** Månedsrapport: nettene som faller i måneden, per kommune og kanal. */
export function computeLevyMonthReport(input: LevyReportInput, period: Period, ctx: LevyContext): LevyMonthReport {
  const registry = ctx.registry ?? MUNICIPALITY_LEVIES;
  const propById = new Map(input.properties.map((p) => [p.id, p]));
  const rows = new Map<string, LevyMunicipalityRow>();
  const notInForce = new Map<string, LevyMonthReport["notInForce"][number]>();
  const missing = new Map<string, { propertyId: string; name: string }>();
  let longStays = 0;
  let noRuleStays = 0;

  for (const b of input.bookings) {
    const p = propById.get(b.propertyId);
    if (!p || !isRevenueBooking(b)) continue;
    if (b.checkOut <= period.from || b.checkIn >= period.to) continue;
    const seller = sellerOf(input, p);
    const levy = computeStayLevy(b, p, seller.vatRegistered, ctx, period);
    if (levy.nightsInScope === 0) continue;

    if (!levy.segments.length) {
      if (levy.exempt === "long_stay") longStays++;
      else {
        noRuleStays++;
        const m = findMunicipality(p.municipalityCode, registry);
        const hasCustom = rulesForProperty(p, ctx).some((x) => x.source === "custom");
        if (m && !hasCustom && m.status !== "declined") {
          const cur = notInForce.get(m.code) ?? { municipalityCode: m.code, municipality: m.name, status: m.status, validFrom: m.validFrom, stays: 0, nights: 0 };
          cur.stays++;
          cur.nights += levy.nightsInScope;
          notInForce.set(m.code, cur);
        } else if (!p.municipalityCode && p.country === "NO") {
          missing.set(p.id, { propertyId: p.id, name: p.nickname });
        }
      }
      continue;
    }

    for (const seg of levy.segments) {
      const rule = seg.rule;
      const key = `${rule.municipalityCode ?? "egen"}:${rule.id}`;
      const m = rule.source === "registry" ? findMunicipality(rule.municipalityCode, registry) : null;
      const row =
        rows.get(key) ??
        ({
          key,
          municipalityCode: rule.municipalityCode,
          municipality: rule.municipality,
          ruleName: rule.name,
          rateLabel: rateLabel(rule),
          rate: { kind: rule.kind, value: rule.value },
          source: rule.source,
          status: m?.status ?? null,
          startConfirmed: rule.source === "custom" ? true : Boolean(m?.startConfirmed),
          stays: 0,
          nights: 0,
          base: 0,
          amount: 0,
          vat: 0,
          channelResponsible: 0,
          hostPays: 0,
          hostVat: 0,
          channels: [],
          lines: [],
        } satisfies LevyMunicipalityRow);
      const collector = levyCollector(b.channel, seller.vatRegistered, rule, ctx.channelCollects);
      row.stays++;
      row.nights += seg.nights;
      row.base += seg.base;
      row.amount += seg.amount;
      row.vat += seg.vat;
      if (collector === "channel") row.channelResponsible += seg.amount;
      else {
        row.hostPays += seg.amount;
        row.hostVat += seg.vat;
      }
      let ch = row.channels.find((c) => c.channel === b.channel);
      if (!ch) {
        ch = { channel: b.channel, stays: 0, nights: 0, base: 0, amount: 0, channelResponsible: 0, hostPays: 0 };
        row.channels.push(ch);
      }
      ch.stays++;
      ch.nights += seg.nights;
      ch.base += seg.base;
      ch.amount += seg.amount;
      if (collector === "channel") ch.channelResponsible += seg.amount;
      else ch.hostPays += seg.amount;
      row.lines.push({
        bookingId: b.id,
        code: b.code,
        propertyName: p.nickname,
        ownerName: seller.ownerName,
        guestName: b.guestName,
        channel: b.channel,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        nights: seg.nights,
        ruleName: rule.name,
        rateLabel: rateLabel(rule),
        rate: { kind: rule.kind, value: rule.value },
        base: seg.base,
        amount: seg.amount,
        vat: seg.vat,
        collector,
      });
      rows.set(key, row);
    }
  }

  const list = [...rows.values()].sort((a, b) => b.amount - a.amount || a.municipality.localeCompare(b.municipality, "nb"));
  for (const row of list) {
    row.channels.sort((a, b) => b.amount - a.amount);
    row.lines.sort((a, b) => (a.checkIn < b.checkIn ? -1 : a.checkIn > b.checkIn ? 1 : a.code.localeCompare(b.code)));
  }
  const sum = (f: (x: LevyMunicipalityRow) => number) => list.reduce((s, x) => s + f(x), 0);
  return {
    period,
    rows: list,
    totals: {
      stays: sum((x) => x.stays),
      nights: sum((x) => x.nights),
      base: sum((x) => x.base),
      amount: sum((x) => x.amount),
      vat: sum((x) => x.vat),
      channelResponsible: sum((x) => x.channelResponsible),
      hostPays: sum((x) => x.hostPays),
    },
    notInForce: [...notInForce.values()].sort((a, b) => a.municipality.localeCompare(b.municipality, "nb")),
    longStays,
    noRuleStays,
    missingMunicipality: [...missing.values()],
  };
}

export const COLLECTOR_LABEL: Record<LevyCollector, string> = {
  channel: "Kanalen er ansvarlig",
  host: "Du betaler inn",
};

/** CSV med én linje per opphold og sum per kommune og kanal, på leserens språk. Tallformatet er det samme på alle språk. */
export function levyReportCsv(report: LevyMonthReport, currency: string, locale: UiLocale = "nb"): string {
  const tx = financeText[locale];
  const c = tx.csv;
  // Satsen skrives på språket når vi har den som tall, ellers som den norske merkelappen.
  const rate = (r: { rate?: { kind: LevyKind; value: number }; rateLabel: string }) =>
    r.rate && locale !== "nb" ? tx.report.rate(r.rate.kind, numLabel(r.rate.kind === "percent" ? r.rate.value * 100 : r.rate.value / 100, 2, locale)) : r.rateLabel;
  const rows: CsvCell[][] = [
    [c.levyTitle(locale === "nb" ? report.period.label : monthLabel(report.period.from, locale))],
    [c.levyNote(currency)],
    [],
    [c.munNo, c.municipality, c.rule, c.rate, c.channel, c.stays, c.nights, c.baseExVat, c.levy, c.channelResponsible, c.youPay],
  ];
  for (const m of report.rows) {
    for (const ch of m.channels) {
      rows.push([m.municipalityCode ?? "", m.municipality, m.ruleName, rate(m), channelLabel(tx, ch.channel), ch.stays, ch.nights, csvAmount(ch.base), csvAmount(ch.amount), csvAmount(ch.channelResponsible), csvAmount(ch.hostPays)]);
    }
    rows.push([m.municipalityCode ?? "", m.municipality, m.ruleName, rate(m), c.sum, m.stays, m.nights, csvAmount(m.base), csvAmount(m.amount), csvAmount(m.channelResponsible), csvAmount(m.hostPays)]);
  }
  rows.push(["", c.total, "", "", "", report.totals.stays, report.totals.nights, csvAmount(report.totals.base), csvAmount(report.totals.amount), csvAmount(report.totals.channelResponsible), csvAmount(report.totals.hostPays)]);
  rows.push([], [c.details], [c.munNo, c.municipality, c.booking, c.property, c.ownerSeller, c.channel, c.checkIn, c.checkOut, c.nightsInMonth, c.rate, c.baseExVat, c.levy, c.levyVat, c.responsible]);
  for (const m of report.rows)
    for (const l of m.lines)
      rows.push([m.municipalityCode ?? "", m.municipality, l.code, l.propertyName, l.ownerName ?? "", channelLabel(tx, l.channel), l.checkIn, l.checkOut, l.nights, rate(l), csvAmount(l.base), csvAmount(l.amount), csvAmount(l.vat), tx.labels.collector[l.collector]]);
  if (report.notInForce.length) {
    rows.push([], [c.notInForce], [c.munNo, c.municipality, c.status, c.stays, c.nights]);
    for (const n of report.notInForce) rows.push([n.municipalityCode, n.municipality, tx.labels.levyStatus[n.status], n.stays, n.nights]);
  }
  return toCsv(rows);
}

/**
 * Frist for rapportering og innbetaling av norsk besøksbidrag for en måned:
 * mva-registrerte følger mva-terminen, andre betaler årlig innen 10. mars året etter.
 */
export function levyDueDate(period: Pick<Period, "from">, vatRegistered: boolean): string {
  if (!vatRegistered) return `${Number(period.from.slice(0, 4)) + 1}-03-10`;
  const t = termOf(period.from);
  return vatDueDate(t.year, t.term);
}

/**
 * Regler i formatet betalingsmotoren (billing/tax quoteStay) bruker, så bokføringen og
 * gjestens pris bygger på samme kommuneliste. Bare prosentregler med kjent startdato.
 */
export function lodgingTaxRules(ctx: Pick<LevyContext, "registry" | "customRules"> = {}): LodgingTaxRule[] {
  const registry = ctx.registry ?? MUNICIPALITY_LEVIES;
  const overridden = new Set((ctx.customRules ?? []).filter((c) => !c.propertyIds.length && c.municipalityCode).map((c) => c.municipalityCode!));
  const out: LodgingTaxRule[] = [];
  for (const m of registry) {
    if (!isCalculated(m) || overridden.has(m.code)) continue;
    out.push({ municipalityCode: m.code, municipality: m.name, rate: m.rate, effectiveFrom: m.validFrom!, maxNights: NO_LEVY_MAX_NIGHTS });
  }
  for (const c of ctx.customRules ?? []) {
    if (c.kind !== "percent" || c.propertyIds.length || !c.municipalityCode) continue;
    if (out.some((x) => x.municipalityCode === c.municipalityCode)) continue;
    out.push({ municipalityCode: c.municipalityCode, municipality: findMunicipality(c.municipalityCode, registry)?.name ?? c.name, rate: c.value / 100, effectiveFrom: c.validFrom, maxNights: c.maxNights ?? 100_000 });
  }
  return out;
}
