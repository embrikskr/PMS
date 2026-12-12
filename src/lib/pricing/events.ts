import "server-only";

/**
 * Vertens egne arrangementer og datoer for prising (konsert, messe, lokal festival …).
 * Lagres i pricing_events når Supabase er satt opp, ellers i minnet (demo).
 */
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { HostEvent } from "./engine";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const PricingEventInput = z
  .object({
    name: z.string().trim().min(1, "Gi arrangementet et navn.").max(80),
    from: isoDate,
    to: isoDate,
    adjustPct: z.number().min(-80, "Justeringen må være mellom −80 % og +300 %.").max(300, "Justeringen må være mellom −80 % og +300 %."),
    /** Tom = gjelder alle eiendommer. */
    propertyId: z.string().min(1).max(100).nullable().optional(),
  })
  .refine((e) => e.from <= e.to, { message: "Sluttdato må være etter startdato." });
export type PricingEventInput = z.infer<typeof PricingEventInput>;

export interface PricingEvent extends HostEvent {
  id: string;
  propertyId: string | null;
}

type Row = { id: string; property_id: string | null; name: string; starts_on: string; ends_on: string; adjust_pct: number | string };
const fromRow = (r: Row): PricingEvent => ({ id: r.id, propertyId: r.property_id, name: r.name, from: r.starts_on, to: r.ends_on, adjustPct: Number(r.adjust_pct) });

const g = globalThis as unknown as { __pricingEvents?: Map<string, PricingEvent[]> };
const memory: Map<string, PricingEvent[]> = (g.__pricingEvents ??= new Map());

export interface PricingEventStore {
  list(): Promise<PricingEvent[]>;
  add(input: PricingEventInput): Promise<PricingEvent>;
  remove(id: string): Promise<void>;
}

/** I minnet, per organisasjon. Nullstilles ved omstart. */
export function memoryEventStore(orgId: string): PricingEventStore {
  const list = () => memory.get(orgId) ?? [];
  return {
    async list() {
      return [...list()].sort((a, b) => a.from.localeCompare(b.from));
    },
    async add(input) {
      const e: PricingEvent = { id: randomUUID(), propertyId: input.propertyId ?? null, name: input.name, from: input.from, to: input.to, adjustPct: input.adjustPct };
      memory.set(orgId, [...list(), e]);
      return e;
    },
    async remove(id) {
      memory.set(orgId, list().filter((e) => e.id !== id));
    },
  };
}

export function supabaseEventStore(db: Db, orgId: string, userId?: string | null): PricingEventStore {
  return {
    async list() {
      const { data, error } = await db
        .from("pricing_events")
        .select("id, property_id, name, starts_on, ends_on, adjust_pct")
        .eq("organization_id", orgId)
        .order("starts_on");
      if (error) throw new Error(`Kunne ikke hente arrangementer: ${error.message}`);
      return ((data ?? []) as Row[]).map(fromRow);
    },
    async add(input) {
      const { data, error } = await db
        .from("pricing_events")
        .insert({ organization_id: orgId, property_id: input.propertyId ?? null, name: input.name, starts_on: input.from, ends_on: input.to, adjust_pct: input.adjustPct, created_by: userId ?? null })
        .select("id, property_id, name, starts_on, ends_on, adjust_pct")
        .single();
      if (error) throw new Error(`Kunne ikke lagre arrangementet: ${error.message}`);
      return fromRow(data as Row);
    },
    async remove(id) {
      const { error } = await db.from("pricing_events").delete().eq("organization_id", orgId).eq("id", id);
      if (error) throw new Error(`Kunne ikke slette arrangementet: ${error.message}`);
    },
  };
}

/** Arrangementene som gjelder en eiendom (egne + de som gjelder alle), fra og med en dato. */
export function eventsFor(events: PricingEvent[], propertyId: string | null | undefined, fromDate?: string): HostEvent[] {
  return events
    .filter((e) => (!e.propertyId || e.propertyId === propertyId) && (!fromDate || e.to >= fromDate))
    .map(({ name, from, to, adjustPct }) => ({ name, from, to, adjustPct }));
}
