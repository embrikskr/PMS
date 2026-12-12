import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { serviceStoreMode } from "@/lib/payments/persistence";
import type { LeadInput, LeadKind } from "./validate";

/**
 * Lagring av henvendelser fra nettsiden. Supabase (tabellen `leads`, service_role) når det er satt opp,
 * ellers i minnet (demo/lokalt). Er Supabase satt opp, men SUPABASE_SERVICE_ROLE_KEY mangler i
 * produksjon, kaster lagringen en tydelig feil (og varsler) i stedet for å miste henvendelser i minnet.
 */
export interface Lead extends LeadInput {
  id: string;
  locale: string | null;
  status: "new" | "handled" | "spam";
  createdAt: string;
}

interface LeadRow {
  id: string;
  kind: LeadKind;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  units: number | null;
  topic: string | null;
  message: string | null;
  meta: Record<string, string> | null;
  locale: string | null;
  status: Lead["status"];
  created_at: string;
}

const g = globalThis as unknown as { __leads?: Lead[] };
const memory = (g.__leads ??= []);

/**
 * true når henvendelser lagres varig i databasen, false når de ligger i minnet (demo/lokalt).
 * Kaster PersistenceConfigError når nøkkelen mangler i produksjon.
 */
export function leadsPersistent(): boolean {
  return serviceStoreMode("site", "Henvendelser") === "live";
}

// Tabellen står ikke i de genererte typene ennå, derfor en løs klient.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (createAdminClient() as any).from("leads");

const fromRow = (r: LeadRow): Lead => ({
  id: r.id,
  kind: r.kind,
  name: r.name,
  email: r.email,
  phone: r.phone,
  company: r.company,
  units: r.units,
  topic: r.topic,
  message: r.message,
  meta: r.meta ?? {},
  locale: r.locale,
  status: r.status,
  createdAt: r.created_at,
});

export async function saveLead(input: LeadInput, locale: string | null = null): Promise<Lead> {
  if (leadsPersistent()) {
    const { data, error } = await table()
      .insert({
        kind: input.kind,
        name: input.name,
        email: input.email,
        phone: input.phone,
        company: input.company,
        units: input.units,
        topic: input.topic,
        message: input.message,
        meta: input.meta,
        locale,
      })
      .select()
      .single();
    if (error) throw new Error(`Kunne ikke lagre henvendelsen: ${error.message}`);
    return fromRow(data as LeadRow);
  }
  const lead: Lead = { ...input, id: crypto.randomUUID(), locale, status: "new", createdAt: new Date().toISOString() };
  memory.push(lead);
  if (memory.length > 500) memory.shift();
  return lead;
}

/** Nyeste først. Til en adminvisning (f.eks. /admin/tilbud). */
export async function listLeads(opts: { kind?: LeadKind; limit?: number } = {}): Promise<Lead[]> {
  const limit = opts.limit ?? 100;
  if (leadsPersistent()) {
    let q = table().select("*").order("created_at", { ascending: false }).limit(limit);
    if (opts.kind) q = q.eq("kind", opts.kind);
    const { data, error } = await q;
    if (error) throw new Error(`Kunne ikke hente henvendelser: ${error.message}`);
    return (data as LeadRow[]).map(fromRow);
  }
  return [...memory].reverse().filter((l) => !opts.kind || l.kind === opts.kind).slice(0, limit);
}

export function clearMemoryLeads() {
  memory.length = 0;
}
