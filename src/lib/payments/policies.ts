import type { GuestLang } from "@/lib/guest-lang";

/**
 * Avbestillingsregler for direktebookinger. Én standard per organisasjon, kan overstyres per eiendom.
 * Kontrakt mellom betaling (lagring, refusjon) og bookingsiden (vises før betaling):
 *   getCancellationPolicy(orgId, propertyId) → regelen som gjelder
 *   describePolicy(policy, lang)             → linjer gjesten ser før betaling
 *   refundFor(policy, {...})                 → hva som refunderes ved avbestilling
 * Lagringen (per organisasjon/eiendom) ligger i policy-store.ts.
 */
export type CancellationPolicyId = "fleksibel" | "moderat" | "streng" | "ingen_refusjon";

export interface CancellationTier {
  /** Gjelder når det er minst så mange hele dager igjen til innsjekk. */
  minDaysBefore: number;
  refundPct: number;
}

export interface CancellationPolicy {
  id: CancellationPolicyId;
  name: string;
  /** Sortert synkende på minDaysBefore. Færre dager enn siste trinn gir 0 %. */
  tiers: CancellationTier[];
}

export const CANCELLATION_POLICIES: Record<CancellationPolicyId, CancellationPolicy> = {
  fleksibel: { id: "fleksibel", name: "Fleksibel", tiers: [{ minDaysBefore: 1, refundPct: 100 }] },
  moderat: { id: "moderat", name: "Moderat", tiers: [{ minDaysBefore: 14, refundPct: 100 }, { minDaysBefore: 7, refundPct: 50 }] },
  streng: { id: "streng", name: "Streng", tiers: [{ minDaysBefore: 30, refundPct: 100 }, { minDaysBefore: 14, refundPct: 50 }] },
  ingen_refusjon: { id: "ingen_refusjon", name: "Ingen refusjon", tiers: [] },
};

export const DEFAULT_POLICY_ID: CancellationPolicyId = "moderat";

export function isPolicyId(v: unknown): v is CancellationPolicyId {
  return typeof v === "string" && v in CANCELLATION_POLICIES;
}

function startOfDay(d: Date) {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

export function refundFor(policy: CancellationPolicy, opts: { paid: number; checkIn: Date; today: Date }) {
  const daysBefore = Math.floor((startOfDay(opts.checkIn) - startOfDay(opts.today)) / 86_400_000);
  const tier = [...policy.tiers].sort((a, b) => b.minDaysBefore - a.minDaysBefore).find((t) => daysBefore >= t.minDaysBefore);
  const pct = tier?.refundPct ?? 0;
  return { daysBefore, pct, amount: Math.round((opts.paid * pct) / 100) };
}

const T: Record<GuestLang, { full: (d: number) => string; part: (p: number, from: number, to: number) => string; none: (d: number) => string; never: string }> = {
  nb: { full: (d) => `Full refusjon ved avbestilling senest ${d} ${d === 1 ? "dag" : "dager"} før innsjekk.`, part: (p, f, t) => `${p} % refusjon ved avbestilling ${f}–${t} dager før innsjekk.`, none: (d) => `Ingen refusjon ved avbestilling mindre enn ${d} ${d === 1 ? "dag" : "dager"} før innsjekk.`, never: "Bookingen kan ikke refunderes." },
  en: { full: (d) => `Full refund if you cancel at least ${d} ${d === 1 ? "day" : "days"} before check-in.`, part: (p, f, t) => `${p}% refund if you cancel ${f}–${t} days before check-in.`, none: (d) => `No refund if you cancel less than ${d} ${d === 1 ? "day" : "days"} before check-in.`, never: "This booking is non-refundable." },
  de: { full: (d) => `Volle Erstattung bei Stornierung bis ${d} ${d === 1 ? "Tag" : "Tage"} vor Anreise.`, part: (p, f, t) => `${p} % Erstattung bei Stornierung ${f}–${t} Tage vor Anreise.`, none: (d) => `Keine Erstattung bei Stornierung weniger als ${d} ${d === 1 ? "Tag" : "Tage"} vor Anreise.`, never: "Diese Buchung ist nicht erstattungsfähig." },
  sv: { full: (d) => `Full återbetalning vid avbokning senast ${d} ${d === 1 ? "dag" : "dagar"} före incheckning.`, part: (p, f, t) => `${p} % återbetalning vid avbokning ${f}–${t} dagar före incheckning.`, none: (d) => `Ingen återbetalning vid avbokning mindre än ${d} ${d === 1 ? "dag" : "dagar"} före incheckning.`, never: "Bokningen är inte återbetalningsbar." },
  da: { full: (d) => `Fuld refusion ved afbestilling senest ${d} ${d === 1 ? "dag" : "dage"} før indtjekning.`, part: (p, f, t) => `${p} % refusion ved afbestilling ${f}–${t} dage før indtjekning.`, none: (d) => `Ingen refusion ved afbestilling mindre end ${d} ${d === 1 ? "dag" : "dage"} før indtjekning.`, never: "Bookingen kan ikke refunderes." },
  fi: { full: (d) => `Täysi hyvitys, jos peruutat viimeistään ${d} päivää ennen sisäänkirjautumista.`, part: (p, f, t) => `${p} % hyvitys, jos peruutat ${f}–${t} päivää ennen sisäänkirjautumista.`, none: (d) => `Ei hyvitystä, jos peruutat alle ${d} päivää ennen sisäänkirjautumista.`, never: "Varausta ei hyvitetä." },
};

/** Linjer gjesten ser før betaling, på gjestens språk. */
export function describePolicy(policy: CancellationPolicy, lang: GuestLang = "nb"): string[] {
  const t = T[lang];
  const tiers = [...policy.tiers].sort((a, b) => b.minDaysBefore - a.minDaysBefore);
  if (!tiers.length) return [t.never];
  const lines: string[] = [];
  tiers.forEach((tier, i) => {
    if (i === 0 && tier.refundPct === 100) lines.push(t.full(tier.minDaysBefore));
    else lines.push(t.part(tier.refundPct, tier.minDaysBefore, (tiers[i - 1]?.minDaysBefore ?? tier.minDaysBefore + 1) - 1));
  });
  lines.push(t.none(tiers[tiers.length - 1].minDaysBefore));
  return lines;
}
