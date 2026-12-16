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
  status: LeadStatus;
  /** Eget notat fra admin (vises aldri for kunden). */
  note: string | null;
  createdAt: string;
}

/** handled er gammel verdi (før admin fikk egne steg) og vises som «Kontaktet». */
export const LEAD_STATUSES = ["new", "contacted", "won", "lost", "spam"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number] | "handled";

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
  note?: string | null;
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
  note: r.note ?? null,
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
  const lead: Lead = { ...input, id: crypto.randomUUID(), locale, status: "new", note: null, createdAt: new Date().toISOString() };
  memory.push(lead);
  if (memory.length > 500) memory.shift();
  return lead;
}

/** Nyeste først. Til en adminvisning (f.eks. /admin/tilbud). */
export async function listLeads(opts: { kind?: LeadKind; status?: LeadStatus; limit?: number } = {}): Promise<Lead[]> {
  const limit = opts.limit ?? 100;
  if (leadsPersistent()) {
    let q = table().select("*").order("created_at", { ascending: false }).limit(limit);
    if (opts.kind) q = q.eq("kind", opts.kind);
    if (opts.status) q = q.eq("status", opts.status);
    const { data, error } = await q;
    if (error) throw new Error(`Kunne ikke hente henvendelser: ${error.message}`);
    return (data as LeadRow[]).map(fromRow);
  }
  return [...memory]
    .reverse()
    .filter((l) => (!opts.kind || l.kind === opts.kind) && (!opts.status || l.status === opts.status))
    .slice(0, limit);
}

/** Admin: endre status og/eller notat. Kaster en forklarende feil hvis databasen mangler kolonnene. */
export async function updateLead(id: string, patch: { status?: LeadStatus; note?: string | null }): Promise<void> {
  if (patch.note !== undefined && patch.note !== null) patch.note = patch.note.trim().slice(0, 5000) || null;
  if (leadsPersistent()) {
    const { error } = await table()
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      if (/note|updated_at|leads_status_check/.test(error.message)) {
        throw new Error("Databasen mangler siste oppdatering for henvendelser (admin_leads). Kjør SQL-en derfra i Supabase.");
      }
      throw new Error(`Kunne ikke lagre: ${error.message}`);
    }
    return;
  }
  const lead = memory.find((l) => l.id === id);
  if (lead) Object.assign(lead, patch);
}

/** Antall henvendelser som ikke er fulgt opp. */
export async function countNewLeads(): Promise<number> {
  if (leadsPersistent()) {
    const { count, error } = await table().select("id", { count: "exact", head: true }).eq("status", "new");
    if (error) throw new Error(`Kunne ikke telle henvendelser: ${error.message}`);
    return count ?? 0;
  }
  return memory.filter((l) => l.status === "new").length;
}

export function clearMemoryLeads() {
  memory.length = 0;
}
