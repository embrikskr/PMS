/**
 * Abonnementsplaner for verter (SaaS-fakturering via Stripe Billing).
 * Plan-id-ene matcher enum-en organizations.plan i databasen (trial | starter | pro | business).
 * Prisene er utkast og kan justeres her, ett sted, for både prisside, dashboard og Stripe-oppsett.
 */
export type PlanId = "starter" | "pro" | "business";
export type OrgPlan = PlanId | "trial";
export type BillingInterval = "month" | "year";

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  /** Pris per enhet per måned i øre, ekskl. mva. 0 = gratis. */
  pricePerUnitMonthly: number;
  /** Månedspris ved årlig betaling (to måneder gratis). */
  pricePerUnitYearlyMonthly: number;
  /** Minste antall enheter det faktureres for. */
  minUnits: number;
  /** Maks enheter, null = ubegrenset. */
  maxUnits: number | null;
  /** Plattformgebyr på direktebookinger i basispunkter (100 = 1 %). */
  directBookingFeeBps: number;
  channels: "ical" | "api";
  features: string[];
  highlighted?: boolean;
  /** Stripe lookup_key for prisene. Opprettes med scripts/stripe-setup.mjs. */
  lookupKeys: Partial<Record<BillingInterval, string>>;
}

export const TRIAL_DAYS = 14;
/** Mva på Fjordly-abonnementet (norsk selskap, tjeneste til norsk næringsdrivende). */
export const SAAS_VAT_RATE = 0.25;

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Start",
    tagline: "For deg som leier ut en hytte eller to",
    pricePerUnitMonthly: 0,
    pricePerUnitYearlyMonthly: 0,
    minUnits: 0,
    maxUnits: 3,
    directBookingFeeBps: 150,
    channels: "ical",
    features: [
      "Opptil 3 enheter",
      "Kalendersynk med iCal (Airbnb, Booking.com, Vrbo)",
      "Felles kalender og bookingoversikt",
      "Direktebooking med Vipps og kort (1,5 % gebyr)",
      "Automatisk mva og besøksbidrag",
    ],
    lookupKeys: {},
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Kanalmanager med ekte API-tilkobling",
    pricePerUnitMonthly: 149_00,
    pricePerUnitYearlyMonthly: 124_00,
    minUnits: 1,
    maxUnits: 50,
    directBookingFeeBps: 0,
    channels: "api",
    features: [
      "Alt i Start, uten enhetsgrense",
      "API-tilkobling til Airbnb, Booking.com og Vrbo (priser og tilgjengelighet)",
      "AI-svar til gjester og automatiske meldinger",
      "Direktebooking uten gebyr",
      "Renholdsplan og oppgaver",
      "Fakturaer med mva og kreditnotaer",
    ],
    highlighted: true,
    lookupKeys: { month: "fjordly_pro_unit_monthly", year: "fjordly_pro_unit_yearly" },
  },
  {
    id: "business",
    name: "Bedrift",
    tagline: "For forvaltere med eiere og team",
    pricePerUnitMonthly: 229_00,
    pricePerUnitYearlyMonthly: 191_00,
    minUnits: 5,
    maxUnits: null,
    directBookingFeeBps: 0,
    channels: "api",
    features: [
      "Alt i Pro",
      "Eierportal og eieroppgjør",
      "Flere brukere og roller",
      "Åpent API og webhooks",
      "Dynamisk prising",
      "Prioritert support på norsk",
    ],
    lookupKeys: { month: "fjordly_business_unit_monthly", year: "fjordly_business_unit_yearly" },
  },
];

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

/** Pris i øre ekskl. mva for en periode, gitt antall enheter. */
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

/** Er antall enheter innenfor planen? */
export function unitsAllowed(plan: Plan, units: number): boolean {
  return plan.maxUnits === null || units <= plan.maxUnits;
}
