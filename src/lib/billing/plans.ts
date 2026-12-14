/**
 * Abonnementsplaner for verter (SaaS-fakturering via Stripe Billing).
 *
 * Prismodell (bestemt av Embrik): Start har fast pris og kjøpes selv (1–3 enheter, 149 kr per
 * enhet per måned). Proff og Byrå har pris etter avtale: Northyhost-admin lager et tilbud per bedrift
 * (se offers.ts). Ingen gratis plan og ingen prøveperiode.
 *
 * Interne nøkler følger enum-en organizations.plan: starter = Start, pro = Proff, business = Byrå.
 * "trial" i databasen betyr bare «ingen plan valgt ennå» og vises aldri som prøveperiode.
 */
export type PlanId = "starter" | "pro" | "business";
export type OrgPlan = PlanId | "trial";
export type BillingInterval = "month" | "year";

/** Over dette antallet enheter vises ingen pris; kunden ber om tilbud. */
export const SELF_SERVE_MAX_UNITS = 3;

export interface Plan {
  id: PlanId;
  /** Navnet kunden ser. Samme som på nettsiden. */
  name: string;
  tagline: string;
  /** Kan kjøpes selv med fast pris (bare for opptil SELF_SERVE_MAX_UNITS enheter). */
  selfServe: boolean;
  /** Pris per enhet per måned i øre, ekskl. mva. Kun for selvbetjente planer. */
  pricePerUnitMonthly: number;
  /** Månedspris ved årlig betaling. Årlig betaling tilbys ikke nå (lik månedsprisen). */
  pricePerUnitYearlyMonthly: number;
  minUnits: number;
  /** Maks enheter, null = ubegrenset. */
  maxUnits: number | null;
  /** Plattformgebyr på direktebookinger i basispunkter (100 = 1 %). Tilbud kan overstyre.
   *  Start 1 %, Proff 0,5 %, Byrå 0 %. Kortgebyret til Stripe kommer i tillegg. */
  directBookingFeeBps: number;
  channels: "ical" | "api";
  features: string[];
  highlighted?: boolean;
  /** Stripe lookup_key for faste priser. Prisen opprettes automatisk første gang den trengs. */
  lookupKeys: Partial<Record<BillingInterval, string>>;
}

/** Ingen gratis prøveperiode. */
export const TRIAL_DAYS = 0;
/** Mva på abonnementet (norsk selskap, tjeneste til norsk næringsdrivende). */
export const SAAS_VAT_RATE = 0.25;

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Start",
    tagline: "For deg med 1–3 enheter",
    selfServe: true,
    pricePerUnitMonthly: 149_00,
    pricePerUnitYearlyMonthly: 149_00,
    minUnits: 1,
    maxUnits: SELF_SERVE_MAX_UNITS,
    directBookingFeeBps: 100,
    channels: "api",
    features: ["1–3 enheter", "Egen bookingside med kortbetaling", "1 % gebyr på direktebookinger, kortgebyr kommer i tillegg", "Ingen provisjon på bookinger fra kanalene"],
    highlighted: true,
    lookupKeys: { month: "fjordly_start_unit_monthly" },
  },
  {
    id: "pro",
    name: "Proff",
    tagline: "For 3–100 enheter, pris etter avtale",
    selfServe: false,
    pricePerUnitMonthly: 0,
    pricePerUnitYearlyMonthly: 0,
    minUnits: SELF_SERVE_MAX_UNITS,
    maxUnits: 100,
    directBookingFeeBps: 50,
    channels: "api",
    features: ["3–100 enheter", "Egen bookingside med kortbetaling", "0,5 % gebyr på direktebookinger, kortgebyr kommer i tillegg", "Pris tilpasset bedriften"],
    lookupKeys: {},
  },
  {
    id: "business",
    name: "Byrå",
    tagline: "For forvaltere med mange enheter, pris etter avtale",
    selfServe: false,
    pricePerUnitMonthly: 0,
    pricePerUnitYearlyMonthly: 0,
    minUnits: SELF_SERVE_MAX_UNITS,
    maxUnits: null,
    directBookingFeeBps: 0,
    channels: "api",
    features: ["3–500+ enheter", "Egen bookingside med kortbetaling", "Ingen gebyr på direktebookinger (0 %), kortgebyr kommer i tillegg", "Pris tilpasset bedriften"],
    lookupKeys: {},
  },
];

/**
 * Mangler organisasjonen abonnement? Sant for plan null, "none", "trial" eller ukjent verdi.
 * Databasen har hatt "trial" som standard og kan få null/"none": alt betyr «ingen plan valgt»,
 * aldri gratis prøveperiode. Brukes til banneret «Dere har ikke et aktivt abonnement».
 */
export function planIsMissing(plan: string | null | undefined): boolean {
  return !PLANS.some((p) => p.id === plan);
}

/** Gjør om databasens planverdi til det appen regner med ("trial" = ingen plan). */
export function normalizeOrgPlan(plan: string | null | undefined): OrgPlan {
  return planIsMissing(plan) ? "trial" : (plan as PlanId);
}

/** Navnet kunden ser for en plan-nøkkel (Start / Proff / Byrå). */
export function planName(id: string | null | undefined): string {
  return PLANS.find((p) => p.id === id)?.name ?? "Ingen plan";
}

/** Gebyr på direktebooking i basispunkter: tilbudets sats hvis satt, ellers planens. Uten plan: Start-satsen. */
export function directBookingFeeBps(plan: OrgPlan, override: number | null | undefined): number {
  if (override != null) return override;
  return (getPlan(plan) ?? getPlan("starter"))!.directBookingFeeBps;
}

/** Plattformgebyret i øre for en direktebooking på `gross` øre. */
export function applicationFeeFor(gross: number, bps: number): number {
  return Math.max(0, Math.round((gross * bps) / 10_000));
}

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

/** Pris i øre ekskl. mva for en periode, gitt antall enheter (kun selvbetjente planer). */
export function planPrice(plan: Plan, units: number, interval: BillingInterval): number {
  const billable = Math.max(plan.minUnits, units);
  if (interval === "year") return plan.pricePerUnitYearlyMonthly * billable * 12;
  return plan.pricePerUnitMonthly * billable;
}

export function planFromLookupKey(key: string | null | undefined): { plan: Plan; interval: BillingInterval } | null {
  if (!key) return null;
  for (const plan of PLANS) {
    for (const [interval, k] of Object.entries(plan.lookupKeys)) {
      if (k === key) return { plan, interval: interval as BillingInterval };
    }
  }
  return null;
}

export function unitsAllowed(plan: Plan, units: number): boolean {
  return plan.maxUnits === null || units <= plan.maxUnits;
}

/** Skal kunden se faste priser, eller be om tilbud? */
export function needsQuote(units: number): boolean {
  return units > SELF_SERVE_MAX_UNITS;
}
