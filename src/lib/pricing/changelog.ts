import "server-only";

/**
 * Logg over prisendringer (tabellen price_changes). I demomodus i minnet.
 * Én rad per natt som fikk ny pris eller nytt minimum netter.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

/** manual = verten, auto = automatisk prising kjørt fra prissiden, cron = den nattlige prisjobben. */
export type PriceChangeSource = "manual" | "auto" | "cron";

export type PriceChange = {
  id: string;
  propertyId: string;
  night: string;
  oldPrice: number | null;
  newPrice: number | null;
  oldMinStay: number | null;
  newMinStay: number | null;
  reasons: string[];
  source: PriceChangeSource;
  changedAt: string;
};

export type PriceChangeInput = Omit<PriceChange, "id" | "changedAt">;

export interface PriceChangeStore {
  list(opts?: { propertyId?: string | null; limit?: number }): Promise<PriceChange[]>;
  add(changes: PriceChangeInput[]): Promise<void>;
}

const g = globalThis as unknown as { __priceChanges?: Map<string, PriceChange[]> };
const memory: Map<string, PriceChange[]> = (g.__priceChanges ??= new Map());

export function memoryChangeStore(orgId: string): PriceChangeStore {
  return {
    async list(opts = {}) {
      const all = memory.get(orgId) ?? [];
      return all.filter((c) => !opts.propertyId || c.propertyId === opts.propertyId).slice(0, opts.limit ?? 200);
    },
    async add(changes) {
      const at = new Date().toISOString();
      const rows = changes.map((c) => ({ ...c, id: randomUUID(), changedAt: at }));
      // Nyeste først, maks 2000 i minnet.
      memory.set(orgId, [...rows, ...(memory.get(orgId) ?? [])].slice(0, 2000));
    },
  };
}

type Row = {
  id: string;
  property_id: string;
  night: string;
  old_price: number | string | null;
  new_price: number | string | null;
  old_min_stay: number | null;
  new_min_stay: number | null;
  reasons: string[] | null;
  source: PriceChangeSource;
  changed_at: string;
};
const num = (v: number | string | null) => (v == null ? null : Number(v));

export function supabaseChangeStore(db: Db, orgId: string, userId?: string | null): PriceChangeStore {
  return {
    async list(opts = {}) {
      let q = db
        .from("price_changes")
        .select("id, property_id, night, old_price, new_price, old_min_stay, new_min_stay, reasons, source, changed_at")
        .eq("organization_id", orgId)
        .order("changed_at", { ascending: false })
        .order("night")
        .limit(opts.limit ?? 200);
      if (opts.propertyId) q = q.eq("property_id", opts.propertyId);
      const { data, error } = await q;
      if (error) throw new Error(`Kunne ikke hente prisloggen: ${error.message}`);
      return ((data ?? []) as Row[]).map((r) => ({
        id: r.id,
        propertyId: r.property_id,
        night: r.night,
        oldPrice: num(r.old_price),
        newPrice: num(r.new_price),
        oldMinStay: r.old_min_stay,
        newMinStay: r.new_min_stay,
        reasons: r.reasons ?? [],
        source: r.source,
        changedAt: r.changed_at,
      }));
    },
    async add(changes) {
      if (!changes.length) return;
      const rows = changes.map((c) => ({
        organization_id: orgId,
        property_id: c.propertyId,
        night: c.night,
        old_price: c.oldPrice,
        new_price: c.newPrice,
        old_min_stay: c.oldMinStay,
        new_min_stay: c.newMinStay,
        reasons: c.reasons.slice(0, 20).map((r) => r.slice(0, 200)),
        source: c.source,
        changed_by: userId && userId !== "demo" ? userId : null,
      }));
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await db.from("price_changes").insert(rows.slice(i, i + 500));
        if (error) throw new Error(`Kunne ikke lagre prisloggen: ${error.message}`);
      }
    },
  };
}
