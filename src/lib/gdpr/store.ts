/**
 * Logg over eksport og sletting (tabellen gdpr_requests). I demomodus ligger loggen i minnet.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GdprRequest, GdprRequestKind } from "./export";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = SupabaseClient<any, any, any>;

type DemoState = { log: GdprRequest[] };
const g = globalThis as unknown as { __fjordlyGdpr?: DemoState };

export function demoState(): DemoState {
  if (!g.__fjordlyGdpr) g.__fjordlyGdpr = { log: [] };
  return g.__fjordlyGdpr;
}

export interface LogInput {
  organizationId: string;
  kind: GdprRequestKind;
  guestId: string | null;
  requestedBy: string | null;
  requestedByEmail: string | null;
  /** Bare tall og tekniske opplysninger, aldri persondata om gjesten. */
  details?: Record<string, unknown>;
}

/** Skriver en linje i loggen. db = null i demomodus. Kaster hvis databasen avviser (da skal handlingen stoppe). */
export async function logGdprRequest(db: AnyDb | null, input: LogInput): Promise<void> {
  if (!db) {
    demoState().log.unshift({
      id: `gdpr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      organizationId: input.organizationId,
      kind: input.kind,
      guestId: input.guestId,
      requestedBy: input.requestedBy,
      requestedByEmail: input.requestedByEmail,
      details: input.details ?? {},
      createdAt: new Date().toISOString(),
    });
    return;
  }
  const { error } = await db.from("gdpr_requests").insert({
    organization_id: input.organizationId,
    kind: input.kind,
    guest_id: input.guestId,
    requested_by: input.requestedBy,
    requested_by_email: input.requestedByEmail,
    details: input.details ?? {},
  });
  if (error) throw new Error(`Kunne ikke logge forespørselen: ${error.message}`);
}

export async function listGdprRequests(db: AnyDb | null, organizationId: string): Promise<GdprRequest[]> {
  if (!db) return demoState().log.filter((r) => r.organizationId === organizationId);
  const { data, error } = await db.from("gdpr_requests").select("*").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    organizationId: r.organization_id,
    kind: r.kind,
    guestId: r.guest_id,
    requestedBy: r.requested_by,
    requestedByEmail: r.requested_by_email,
    details: r.details ?? {},
    createdAt: r.created_at,
  }));
}
