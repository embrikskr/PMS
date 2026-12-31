import { describe, expect, it } from "vitest";
import type { PriceChange } from "@/lib/pricing/changelog";
import { groupAutoChanges, updateLocks } from "./auto-changes";
import { pendingChanges } from "./client";

const c = (night: string, newPrice: number, extra: Partial<PriceChange> = {}): PriceChange => ({
  id: night + newPrice,
  propertyId: "a",
  night,
  oldPrice: 5000,
  newPrice,
  oldMinStay: null,
  newMinStay: null,
  reasons: ["NEON-festival"],
  source: "auto",
  changedAt: "2026-12-14T10:00:00Z",
  ...extra,
});

describe("automatiske prisendringer", () => {
  it("slår sammen netter på rad med samme pris", () => {
    const g = groupAutoChanges([c("2026-12-19", 6550), c("2026-12-20", 6550, { oldPrice: 5200 }), c("2026-12-22", 6550), c("2026-12-23", 4800)], { today: "2026-12-14" });
    expect(g.map((x) => [x.from, x.to, x.newPrice])).toEqual([
      ["2026-12-19", "2026-12-20", 6550],
      ["2026-12-22", "2026-12-22", 6550],
      ["2026-12-23", "2026-12-23", 4800],
    ]);
    expect([g[0].oldMin, g[0].oldMax]).toEqual([5000, 5200]);
    expect(g[0].reasons).toEqual(["NEON-festival"]);
  });

  it("viser ikke netter verten har endret selv etterpå, passerte netter eller det som er sett", () => {
    const log = [c("2026-12-19", 5000, { source: "manual", changedAt: "2026-12-14T11:00:00Z" }), c("2026-12-19", 6550), c("2026-12-10", 6000), c("2026-12-21", 6000, { source: "cron" })];
    expect(groupAutoChanges(log, { today: "2026-12-14" }).map((x) => x.from)).toEqual(["2026-12-21"]);
    expect(groupAutoChanges(log, { today: "2026-12-14", since: "2026-12-14T12:00:00Z" })).toEqual([]);
  });

  it("låser og låser opp netter, og rydder bort passerte", () => {
    const l = updateLocks({ a: ["2026-12-01", "2026-12-20"], b: ["2026-12-02"] }, "a", ["2026-12-21", "2026-12-20"], [], "2026-12-14");
    expect(l).toEqual({ a: ["2026-12-20", "2026-12-21"] });
    expect(updateLocks(l, "a", [], ["2026-12-20", "2026-12-21"], "2026-12-14")).toEqual({});
  });

  it("automatisk prising bruker alle endringer, store og små", () => {
    const n = (date: string, price: number, currentPrice: number, minStay?: number) => ({ date, price, currentPrice, minStay, changed: true, reasons: [] });
    const out = pendingChanges({ a: n("a", 1000, 1000), b: n("b", 1500, 1000), c: n("c", 1050, 1000), d: n("d", 1000, 1000, 3) });
    expect(out.map((x) => x.date)).toEqual(["b", "c", "d"]);
  });
});
