/** Supabase-lagring for automasjoner (tabellene i 20261212130000_automations_guidebooks.sql). */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json, Tables } from "@/types/database";
import type { AppNotification, AutomationStore, MessageTemplate } from "./store";
import type { Action, Automation, AutomationInput, AutomationRun, Condition, Trigger } from "./types";

type Db = SupabaseClient<Database>;
const json = (v: unknown) => v as Json;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: unknown): s is string => typeof s === "string" && UUID.test(s);

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function automationFromRow(r: Tables<"automations">): Automation {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    enabled: r.enabled,
    preset: r.preset,
    trigger: r.trigger as unknown as Trigger,
    conditions: (r.conditions as unknown as Condition[]) ?? [],
    actions: (r.actions as unknown as Action[]) ?? [],
    propertyIds: r.property_ids,
    activeSince: r.active_since,
    runCount: r.run_count,
    lastRunAt: r.last_run_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function runFromRow(r: Tables<"automation_runs">): AutomationRun {
  return {
    id: r.id,
    automationId: r.automation_id,
    automationName: r.automation_name,
    bookingId: r.booking_id,
    dedupeKey: r.dedupe_key,
    status: r.status,
    dueAt: r.due_at,
    executedAt: r.executed_at,
    reason: r.reason,
    results: (r.results as unknown as AutomationRun["results"]) ?? [],
  };
}

export class SupabaseAutomationStore implements AutomationStore {
  constructor(
    private db: Db,
    private orgId: string,
    /** Klient som får skrive kjørelogg (service_role). Standard: samme klient. */
    private writer: Db = db,
    private userId: string | null = null,
  ) {}

  async listAutomations() {
    const { data, error } = await this.db.from("automations").select("*").eq("organization_id", this.orgId).order("created_at");
    fail(error);
    return (data ?? []).map(automationFromRow);
  }

  async getAutomation(id: string) {
    if (!isUuid(id)) return null;
    const { data, error } = await this.db.from("automations").select("*").eq("organization_id", this.orgId).eq("id", id).maybeSingle();
    fail(error);
    return data ? automationFromRow(data) : null;
  }

  async saveAutomation(input: AutomationInput) {
    const row = {
      organization_id: this.orgId,
      name: input.name,
      description: input.description ?? null,
      enabled: input.enabled,
      preset: input.preset ?? null,
      trigger: json(input.trigger),
      conditions: json(input.conditions),
      actions: json(input.actions),
      property_ids: input.propertyIds?.length ? input.propertyIds.filter(isUuid) : null,
    };
    if (input.id && isUuid(input.id)) {
      const { data, error } = await this.db.from("automations").update(row).eq("id", input.id).eq("organization_id", this.orgId).select("*").single();
      fail(error);
      return automationFromRow(data!);
    }
    const { data, error } = await this.db
      .from("automations")
      .insert({ ...row, created_by: this.userId })
      .select("*")
      .single();
    fail(error);
    return automationFromRow(data!);
  }

  async setEnabled(id: string, enabled: boolean) {
    const { error } = await this.db.from("automations").update({ enabled }).eq("id", id).eq("organization_id", this.orgId);
    fail(error);
  }

  async deleteAutomation(id: string) {
    const { error } = await this.db.from("automations").delete().eq("id", id).eq("organization_id", this.orgId);
    fail(error);
  }

  async listRuns(opts: { automationId?: string; limit?: number } = {}) {
    let q = this.db.from("automation_runs").select("*").eq("organization_id", this.orgId).order("due_at", { ascending: false }).limit(opts.limit ?? 100);
    if (opts.automationId) q = q.eq("automation_id", opts.automationId);
    const { data, error } = await q;
    fail(error);
    return (data ?? []).map(runFromRow);
  }

  async doneKeys(keys: string[]) {
    const done = new Set<string>();
    for (let i = 0; i < keys.length; i += 200) {
      const chunk = keys.slice(i, i + 200);
      const { data, error } = await this.writer.from("automation_runs").select("dedupe_key").eq("organization_id", this.orgId).in("dedupe_key", chunk);
      fail(error);
      for (const r of data ?? []) done.add(r.dedupe_key);
    }
    return done;
  }

  async recordRuns(runs: AutomationRun[]) {
    if (!runs.length) return;
    const rows = runs.map((r) => ({
      organization_id: this.orgId,
      automation_id: r.automationId,
      automation_name: r.automationName,
      booking_id: isUuid(r.bookingId) ? r.bookingId : null,
      dedupe_key: r.dedupeKey,
      status: r.status,
      due_at: r.dueAt,
      executed_at: r.executedAt,
      reason: r.reason ?? null,
      results: json(r.results),
    }));
    const { error } = await this.writer.from("automation_runs").upsert(rows, { onConflict: "organization_id,dedupe_key", ignoreDuplicates: true });
    fail(error);
  }

  async listTemplates() {
    const { data, error } = await this.db.from("message_templates").select("*").eq("organization_id", this.orgId).order("name");
    fail(error);
    return (data ?? []).map((t): MessageTemplate => ({ id: t.id, name: t.name, subject: t.subject, body: t.body, language: t.language, updatedAt: t.updated_at }));
  }

  async saveTemplate(t: Omit<MessageTemplate, "id" | "updatedAt"> & { id?: string }) {
    const row = { organization_id: this.orgId, name: t.name, subject: t.subject ?? null, body: t.body, language: t.language || "nb" };
    const q = t.id && isUuid(t.id) ? this.db.from("message_templates").update(row).eq("id", t.id).eq("organization_id", this.orgId) : this.db.from("message_templates").insert(row);
    const { data, error } = await q.select("*").single();
    fail(error);
    return { id: data!.id, name: data!.name, subject: data!.subject, body: data!.body, language: data!.language, updatedAt: data!.updated_at };
  }

  async deleteTemplate(id: string) {
    const { error } = await this.db.from("message_templates").delete().eq("id", id).eq("organization_id", this.orgId);
    fail(error);
  }

  async listNotifications(limit = 50) {
    const { data, error } = await this.db.from("notifications").select("*").eq("organization_id", this.orgId).order("created_at", { ascending: false }).limit(limit);
    fail(error);
    return (data ?? []).map(
      (n): AppNotification => ({
        id: n.id,
        title: n.title,
        body: n.body,
        to: n.recipient,
        via: n.via as AppNotification["via"],
        createdAt: n.created_at,
        readAt: n.read_at,
        bookingId: n.booking_id,
        propertyId: n.property_id,
      }),
    );
  }
}
