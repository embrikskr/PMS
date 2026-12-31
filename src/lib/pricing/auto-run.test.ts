import { afterEach, describe, expect, it, vi } from "vitest";
import { runAutoPricing, type Db } from "./service";

vi.mock("./market", () => ({ getAreaData: async () => null }));
vi.mock("@/lib/channels/service", () => ({ createChannelService: () => ({}), pushAvailabilityForUnit: async () => [] }));

/** Liten etterligning av databasen: nok til at prisjobben går hele veien for hver enhet. */
function fakeDb(count: number) {
  const state = { active: 0, peak: 0, priced: [] as string[] };
  const units = Array.from({ length: count }, (_, i) => ({ id: `u${i}`, name: `Hytte ${i}`, property_id: `p${i}`, organization_id: "o" }));
  const property = { id: "p", name: "Hytte", type: "cabin", city: "Trysil", country: "Norge", currency: "NOK", base_price: 2000, min_nights: 2, bedrooms: 3 };
  const pending = new Map<string, Record<string, unknown>[]>();
  const from = (table: string) => {
    const eq: Record<string, unknown> = {};
    let op = "select";
    let payload: unknown;
    let single = false;
    const run = async () => {
      const unit = eq.unit_id as string;
      if (table === "bookings") {
        state.peak = Math.max(state.peak, ++state.active);
        await new Promise((r) => setTimeout(r, 2));
        state.active--;
        return { data: [], error: null };
      }
      if (table === "units") return { data: single ? units.find((u) => u.id === (eq.id as string)) : units, error: null };
      if (table === "properties") return { data: property, error: null };
      // u0 er kjørt sist, resten aldri.
      if (table === "pricing_settings" && op === "select" && !single) return { data: [{ unit_id: "u0", mode: "auto", last_run_at: "2027-01-09" }], error: null };
      if (table === "price_suggestions" && op === "insert") {
        const rows = (payload as { unit_id: string }[]).map((r, i) => ({ id: `${r.unit_id}-${i}`, ...r }));
        pending.set(rows[0].unit_id, rows);
      }
      if (table === "price_suggestions" && op === "select") return { data: pending.get(unit) ?? [], error: null };
      if (table === "unit_calendar" && op === "upsert") state.priced.push((payload as { unit_id: string }[])[0].unit_id);
      return { data: single ? null : [], error: null };
    };
    const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => run().then(ok, bad) };
    for (const m of ["in", "gte", "gt", "lt", "lte", "order", "limit"]) q[m] = () => q;
    q.eq = (k: string, v: unknown) => ((eq[k] = v), q);
    q.select = () => q;
    q.maybeSingle = () => ((single = true), q);
    for (const m of ["insert", "update", "upsert", "delete"]) q[m] = (p: unknown) => ((op = m), (payload = p), q);
    return q;
  };
  return { db: { from } as unknown as Db, state };
}

describe("nattlig prisjobb med mange hytter", () => {
  afterEach(() => vi.restoreAllMocks());

  it("priser alle 120, flere samtidig, men aldri mer enn grensen", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { db, state } = fakeDb(120);
    const res = await runAutoPricing(db, new Date("2027-01-10T02:00:00Z"));
    expect(res).toHaveLength(120);
    expect(res.filter((r) => !r.ok)).toEqual([]);
    expect(new Set(state.priced).size).toBe(120);
    expect(state.peak).toBeGreaterThan(2);
    expect(state.peak).toBeLessThanOrEqual(12); // to bookingoppslag per enhet
    expect(res.at(-1)!.unitId === "u0" || res.slice(-6).some((r) => r.unitId === "u0")).toBe(true);
  });

  it("sier fra om enheter den ikke rakk", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { db, state } = fakeDb(5);
    const res = await runAutoPricing(db, new Date("2027-01-10T02:00:00Z"), { budgetMs: -1 });
    expect(res.every((r) => !r.ok && r.error?.includes("Rakk ikke"))).toBe(true);
    expect(state.priced).toEqual([]);
  });
});
