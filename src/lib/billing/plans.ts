/**
 * Abonnementsplaner for verter (SaaS-fakturering via Stripe Billing).
 *
 * Prismodell (bestemt av Embrik 12.12.2026): bare små verter (1–3 enheter) ser fast pris og kan
 * kjøpe selv. Større kunder får et eget tilbud per bedrift, som Fjordly-admin setter
 * (se offers.ts). Plan-id-ene matcher enum-en organizations.plan (trial | starter | pro | business).
 * Prisene er utkast og justeres her, ett sted.
 */
export type PlanId = "starter" | "pro" | "business";
export type OrgPlan = PlanId | "trial";
export type BillingInterval = "month" | "year";

/** Over dette antallet enheter vises ingen pris; kunden ber om tilbud. */
export const SELF_SERVE_MAX_UNITS = 3;

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  /** Kan kjøpes selv med fast pris (bare for opptil SELF_SERVE_MAX_UNITS enheter). */
  selfServe: boolean;
  /** Pris per enhet per måned i øre, ekskl. mva. 0 = gratis. Kun for selvbetjente planer. */
  pricePerUnitMonthly: number;
  /** Månedspris ved årlig betaling (to måneder gratis). */
  pricePerUnitYearlyMonthly: number;
  minUnits: number;
  /** Maks enheter, null = ubegrenset. */
  maxUnits: number | null;
  /** Plattformgebyr på direktebookinger i basispunkter (100 = 1 %). Tilbud kan overstyre.
   *  Embrik 12.12.2026: Start 1 %, Proff 0,5 %, Byrå 0 %, kortgebyr kommer i tillegg. */
  directBookingFeeBps: number;
  channels: "ical" | "api";
  features: string[];
  highlighted?: boolean;
  /** Stripe lookup_key for faste priser. Opprettes med scripts/stripe-setup.mjs. */
  lookupKeys: Partial<Record<BillingInterval, string>>;
}

/** Ingen gratis prøveperiode (Embrik 2026-12-12: betalt fra første kunde). Sett over 0 for å slå den på igjen. */
export const TRIAL_DAYS = 0;
/** Mva på Fjordly-abonnementet (norsk selskap, tjeneste til norsk næringsdrivende). */
export const SAAS_VAT_RATE = 0.25;

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Start",
    tagline: "Gratis for deg som leier ut en hytte eller to",
    selfServe: true,
    pricePerUnitMonthly: 0,
    pricePerUnitYearlyMonthly: 0,
    minUnits: 0,
    maxUnits: SELF_SERVE_MAX_UNITS,
    directBookingFeeBps: 100,
    channels: "ical",
    features: [
      "1–3 enheter",
      "Kalendersynk med iCal (Airbnb, Booking.com, Vrbo)",
      "Felles kalender og bookingoversikt",
      "Direktebooking med Vipps og kort (1 % gebyr + kortgebyr)",
      "Automatisk mva og besøksbidrag",
    ],
    lookupKeys: {},
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Kanalmanager med ekte API-tilkobling",
    selfServe: true,
    pricePerUnitMonthly: 149_00,
    pricePerUnitYearlyMonthly: 124_00,
    minUnits: 1,
    maxUnits: SELF_SERVE_MAX_UNITS,
    directBookingFeeBps: 100,
    channels: "api",
    features: [
      "1–3 enheter",
      "API-tilkobling til Airbnb, Booking.com og Vrbo (priser og tilgjengelighet)",
      "AI-svar til gjester og automatiske meldinger",
      "Direktebooking med 1 % gebyr + kortgebyr",
      "Renholdsplan, oppgaver og fakturaer med mva",
    ],
    highlighted: true,
    lookupKeys: { month: "fjordly_pro_unit_monthly", year: "fjordly_pro_unit_yearly" },
  },
  {
    id: "business",
    name: "Bedrift",
    tagline: "For 4 enheter eller flere, med pris tilpasset dere",
    selfServe: false,
    pricePerUnitMonthly: 0,
    pricePerUnitYearlyMonthly: 0,
    minUnits: SELF_SERVE_MAX_UNITS + 1,
    maxUnits: null,
    // Proff: 0,5 %. Byrå får 0 % via tilbudet (billing_offers.direct_booking_fee_bps).
    directBookingFeeBps: 50,
    channels: "api",
    features: [
      "Alt i Pro, uten enhetsgrense",
      "Eierportal og eieroppgjør",
      "Flere brukere og roller",
      "Åpent API og webhooks",
      "Dynamisk prising",
      "Egen kontaktperson og hjelp med oppstart",
    ],
    lookupKeys: {},
  },
];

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
