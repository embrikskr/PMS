/** Databasehjelp for API-et. Alle oppslag går gjennom `orgTable`, som alltid avgrenser til kundens organisasjon. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError, conflict, notFound } from "./errors";
import { decodeCursor, encodeCursor } from "./cursor";
import type { Row } from "./serialize";

// Kolonnene fra 20261231130000_public_api.sql er ikke i de genererte typene.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LooseDb = SupabaseClient<any, any, any>;
export const apiDb = () => createAdminClient() as unknown as LooseDb;

export type ApiTable = "properties" | "guests" | "bookings" | "tasks";
const LABEL: Record<ApiTable, string> = { properties: "Property", guests: "Guest", bookings: "Booking", tasks: "Task" };

type PgError = { code?: string; message: string } | null;

/** Kjente databasefeil blir forståelige svar. Alt annet er en intern feil (500) uten detaljer til kunden. */
export function check(error: PgError, what: string): asserts error is null {
  if (!error) return;
  if (error.code === "23505" && error.message.includes("external_id")) throw conflict("external_id_taken", "Another record already uses this external_id.");
  if (error.code === "23P01" || error.message.includes("booking overlap")) throw conflict("dates_unavailable", "The dates are not available.");
  throw new Error(`${what}: ${error.message}`);
}

export async function findRow(db: LooseDb, org: string, table: ApiTable, id: string, columns: string): Promise<Row> {
  const { data, error } = await db.from(table).select(columns).eq("organization_id", org).eq("id", id).maybeSingle();
  check(error, table);
  if (!data) throw notFound(LABEL[table]);
  return data as unknown as Row;
}

export async function insertRow(db: LooseDb, org: string, table: ApiTable, row: Row, columns: string): Promise<Row> {
  const { data, error } = await db.from(table).insert({ ...row, organization_id: org }).select(columns).single();
  check(error, table);
  return data as unknown as Row;
}

export async function updateRow(db: LooseDb, org: string, table: ApiTable, id: string, row: Row, columns: string): Promise<Row> {
  if (Object.keys(row).length === 0) return findRow(db, org, table, id, columns);
  const { data, error } = await db.from(table).update(row).eq("organization_id", org).eq("id", id).select(columns).maybeSingle();
  check(error, table);
  if (!data) throw notFound(LABEL[table]);
  return data as unknown as Row;
}

/** Stopper før noe lagres hvis kundens egen ID er i bruk på en annen rad. Den unike indeksen er siste skanse. */
export async function assertExternalIdFree(db: LooseDb, org: string, table: ApiTable, externalId: string | null | undefined, ownId?: string) {
  if (!externalId) return;
  const { data, error } = await db.from(table).select("id").eq("organization_id", org).eq("external_id", externalId).maybeSingle();
  check(error, table);
  if (data && data.id !== ownId) throw new ApiError(409, "external_id_taken", "Another record already uses this external_id.", { existing_id: data.id });
}

export interface PageQuery {
  limit: number;
  cursor?: string;
  updated_since?: string;
  external_id?: string;
}

export async function listRows(
  db: LooseDb,
  org: string,
  table: ApiTable,
  columns: string,
  q: PageQuery,
  equals: Record<string, string | undefined> = {},
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  extra: (query: any) => any = (x) => x,
): Promise<{ rows: Row[]; next_cursor: string | null }> {
  let query = db.from(table).select(columns).eq("organization_id", org);
  if (q.updated_since) query = query.gte("updated_at", new Date(q.updated_since).toISOString());
  if (q.external_id) query = query.eq("external_id", q.external_id);
  for (const [k, v] of Object.entries(equals)) if (v !== undefined) query = query.eq(k, v);
  if (q.cursor) {
    const c = decodeCursor(q.cursor);
    query = query.or(`updated_at.gt."${c.updatedAt}",and(updated_at.eq."${c.updatedAt}",id.gt.${c.id})`);
  }
  const { data, error } = await extra(query).order("updated_at").order("id").limit(q.limit + 1);
  check(error, table);
  const all = (data ?? []) as Row[];
  const rows = all.slice(0, q.limit);
  const last = rows[rows.length - 1] as { updated_at: string; id: string } | undefined;
  return { rows, next_cursor: all.length > q.limit && last ? encodeCursor(last) : null };
}
