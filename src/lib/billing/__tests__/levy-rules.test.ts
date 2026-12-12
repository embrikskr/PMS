import { describe, expect, it } from "vitest";
import type { CustomLevyRule } from "@/lib/accounting/visitor-levy";
import { isCalculated, MUNICIPALITY_LEVIES } from "@/lib/accounting/levy-registry";
import { mergeLevyRules } from "../levy-rules";
import { planIsMissing, normalizeOrgPlan } from "../plans";
import { subscriptionMissing, subscriptionState } from "../subscriptions";
import { defaultLodgingTaxRules, findLodgingTaxRule, quoteStay } from "../tax";
import type { Subscription } from "@/lib/payments/types";

const base = { country: "NO" as const, nights: 3, vatRegistered: true, pricesIncludeVat: true, lines: [{ kind: "accommodation" as const, description: "3 netter", amount: 3360_00 }] };
const custom = (over: Partial<CustomLevyRule>): CustomLevyRule => ({ id: "c1", name: "Egen regel", municipalityCode: "1860", propertyIds: [], kind: "percent", value: 3, validFrom: "2027-06-01", validTo: null, maxNights: 30, ...over });

describe("besøksbidrag i gjestens pris følger kommuneregisteret", () => {
  it("bruker alle kommuner registeret beregner, ikke en fast liste", () => {
    const codes = defaultLodgingTaxRules().map((r) => r.municipalityCode).sort();
    expect(codes).toEqual(MUNICIPALITY_LEVIES.filter(isCalculated).map((m) => m.code).sort());
    // Lyngen står i registeret med startdato og var ikke i den gamle listen på tre.
    expect(codes).toContain("5536");
    const q = quoteStay({ ...base, checkIn: "2027-02-10", municipalityCode: "5536" });
    expect(q.lodgingTax?.rule.municipality).toBe("Lyngen");
    expect(q.lodgingTax?.amount).toBe(90_00);
  });

  it("godkjent kommune uten kjent startdato, og kommuner som bare har søkt, belastes ikke", () => {
    expect(quoteStay({ ...base, checkIn: "2027-08-10", municipalityCode: "1860" }).lodgingTax).toBeNull(); // Vestvågøy
    expect(quoteStay({ ...base, checkIn: "2027-08-10", municipalityCode: "1804" }).lodgingTax).toBeNull(); // Bodø
    expect(findLodgingTaxRule("5501", "2026-12-31", 3)).toBeNull();
  });

  it("vertens egne kommuneregler legges oppå registeret og følger datoene sine", () => {
    // Egen startdato for en kommune uten dato i registeret.
    const rules = mergeLevyRules([custom({})], "2027-08-10");
    expect(quoteStay({ ...base, checkIn: "2027-08-10", municipalityCode: "1860", lodgingTaxRules: rules }).lodgingTax?.amount).toBe(90_00);
    expect(quoteStay({ ...base, checkIn: "2027-05-10", municipalityCode: "1860", lodgingTaxRules: mergeLevyRules([custom({})], "2027-05-10") }).lodgingTax).toBeNull();
    // Egen regel overstyrer registeret for kommunen (rettet startdato), også når den ikke gjelder ennå.
    const tromso = [custom({ municipalityCode: "5501", validFrom: "2027-04-01" })];
    expect(mergeLevyRules(tromso, "2027-02-01").some((r) => r.municipalityCode === "5501")).toBe(false);
    expect(mergeLevyRules(tromso, "2027-04-02").find((r) => r.municipalityCode === "5501")?.effectiveFrom).toBe("2027-04-01");
    // Utløpt egen regel gir ingen avgift.
    expect(mergeLevyRules([custom({ municipalityCode: "5501", validFrom: "2027-01-01", validTo: "2027-03-31" })], "2027-05-01").some((r) => r.municipalityCode === "5501")).toBe(false);
    // Regler for enkelteiendommer og kronebeløp tas ikke med i gjestens pris; registeret gjelder som før.
    const other = mergeLevyRules([custom({ propertyIds: ["p1"], municipalityCode: "5501" }), custom({ id: "c2", kind: "per_night", municipalityCode: "9999" })], "2027-02-01");
    expect(other.map((r) => r.municipalityCode).sort()).toEqual(defaultLodgingTaxRules().map((r) => r.municipalityCode).sort());
  });
});

describe("abonnement mangler", () => {
  const sub = (over: Partial<Subscription>): Subscription => ({ organizationId: "o", stripeCustomerId: null, stripeSubscriptionId: null, plan: "trial", interval: "month", status: "incomplete", units: 0, currentPeriodEnd: null, cancelAtPeriodEnd: false, trialEndsAt: null, offerId: null, directBookingFeeBps: null, updatedAt: "2026-12-12T00:00:00Z", ...over });

  it("null, none, trial og ukjent plan betyr ingen plan, aldri gratis prøve", () => {
    for (const p of [null, undefined, "none", "trial", "free", ""]) {
      expect(planIsMissing(p)).toBe(true);
      expect(normalizeOrgPlan(p)).toBe("trial");
    }
    for (const p of ["starter", "pro", "business"]) expect(planIsMissing(p)).toBe(false);
  });

  it("databasens gamle standard (trialing uten Stripe-abonnement) vises som manglende abonnement", () => {
    expect(subscriptionState(sub({ plan: "trial", status: "trialing", trialEndsAt: "2027-01-01T00:00:00Z" }))).toBe("none");
    expect(subscriptionState(sub({ plan: "starter", status: "trialing" }))).toBe("none");
    expect(subscriptionState(sub({ plan: "none" as never, status: "active" }))).toBe("none");
    expect(subscriptionMissing(sub({ plan: "trial", status: "trialing" }))).toBe(true);
    expect(subscriptionMissing(sub({ plan: "starter", status: "canceled" }))).toBe(true);
    expect(subscriptionMissing(sub({ plan: "starter", status: "active", stripeSubscriptionId: "sub_1" }))).toBe(false);
    expect(subscriptionMissing(sub({ plan: "starter", status: "past_due", stripeSubscriptionId: "sub_1" }))).toBe(false);
  });
});
