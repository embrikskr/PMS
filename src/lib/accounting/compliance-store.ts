import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentOrg } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cleanChannelCollects, cleanDayLimit, EMPTY_COMPLIANCE, type ComplianceSettings } from "./compliance";
import type { ChannelCollects, CustomLevyRule, LevyKind } from "./visitor-levy";

/**
 * Lagring for /app/regler: dagsgrenser, hvilke kanaler som krever inn betalingen, og egne lokale
 * avgifter. Supabase når det er satt opp (accounting_settings.compliance + local_levy_rules),
 * ellers i minnet (demo, nullstilles ved omstart). Kommune og registreringsnummer ligger på
 * eiendommen i datalaget.
 */
const g = globalThis as unknown as { __fjordlyCompliance?: ComplianceSettings & { seq: number } };

function demo() {
  g.__fjordlyCompliance ??= { dayLimits: {}, channelCollects: {}, customRules: [], seq: 0 };
  return g.__fjordlyCompliance;
}

type Row = Record<string, unknown>;

async function db(): Promise<{ client: SupabaseClient; orgId: string }> {
  const org = await getCurrentOrg();
  if (!org) throw new Error("Ingen organisasjon");
  // Tabellene er nye og ikke i de genererte typene ennå.
  return { client: (await createClient()) as unknown as SupabaseClient, orgId: org.organization.id };
}

function ruleFromRow(x: Row): CustomLevyRule {
  return {
    id: String(x.id),
    name: String(x.name),
    municipalityCode: (x.municipality_code as string) ?? null,
    propertyIds: ((x.property_ids as string[]) ?? []).map(String),
    kind: (x.kind as LevyKind) ?? "percent",
    value: Number(x.value ?? 0),
    validFrom: String(x.valid_from),
    validTo: (x.valid_to as string) ?? null,
    maxNights: x.max_nights == null ? null : Number(x.max_nights),
  };
}

export async function loadCompliance(): Promise<ComplianceSettings> {
  if (!isSupabaseConfigured) {
    const s = demo();
    return { dayLimits: { ...s.dayLimits }, channelCollects: { ...s.channelCollects }, customRules: s.customRules.map((x) => ({ ...x, propertyIds: [...x.propertyIds] })) };
  }
  try {
    const { client, orgId } = await db();
    const [settings, rules] = await Promise.all([
      client.from("accounting_settings").select("compliance").eq("organization_id", orgId).maybeSingle(),
      client.from("local_levy_rules").select("*").eq("organization_id", orgId).order("valid_from"),
    ]);
    const c = ((settings.data as Row | null)?.compliance ?? {}) as { dayLimits?: Record<string, unknown>; channelCollects?: unknown };
    const dayLimits: Record<string, number> = {};
    for (const [k, v] of Object.entries(c.dayLimits ?? {})) dayLimits[k] = cleanDayLimit(v);
    return { dayLimits, channelCollects: cleanChannelCollects(c.channelCollects), customRules: ((rules.data ?? []) as Row[]).map(ruleFromRow) };
  } catch {
    // Migrasjonen er ikke kjørt ennå, eller ingen organisasjon: regn uten egne regler.
    return { ...EMPTY_COMPLIANCE };
  }
}

async function patchSettings(patch: (c: { dayLimits: Record<string, number>; channelCollects: ChannelCollects }) => void): Promise<void> {
  if (!isSupabaseConfigured) {
    patch(demo());
    return;
  }
  const { client, orgId } = await db();
  const cur = await loadCompliance();
  const next = { dayLimits: cur.dayLimits, channelCollects: cur.channelCollects };
  patch(next);
  const { error } = await client.from("accounting_settings").upsert({ organization_id: orgId, compliance: next }, { onConflict: "organization_id" });
  if (error) throw new Error(error.message);
}

export async function saveDayLimit(propertyId: string, limit: number): Promise<void> {
  await patchSettings((c) => {
    c.dayLimits[propertyId] = cleanDayLimit(limit);
  });
}

export async function saveChannelCollects(map: ChannelCollects): Promise<void> {
  await patchSettings((c) => {
    c.channelCollects = cleanChannelCollects(map);
  });
}

/** Lagrer (ny eller endret) egen avgift. `rule.id` tom = ny. Returnerer id. */
export async function saveCustomRule(rule: CustomLevyRule): Promise<string> {
  if (!isSupabaseConfigured) {
    const s = demo();
    const i = s.customRules.findIndex((x) => x.id === rule.id);
    if (i >= 0) {
      s.customRules[i] = rule;
      return rule.id;
    }
    const id = `egen-${++s.seq}`;
    s.customRules.push({ ...rule, id });
    return id;
  }
  const { client, orgId } = await db();
  const row = {
    organization_id: orgId,
    name: rule.name,
    municipality_code: rule.municipalityCode,
    property_ids: rule.propertyIds,
    kind: rule.kind,
    value: rule.value,
    valid_from: rule.validFrom,
    valid_to: rule.validTo,
    max_nights: rule.maxNights,
  };
  const res = rule.id
    ? await client.from("local_levy_rules").update(row).eq("id", rule.id).eq("organization_id", orgId).select("id").single()
    : await client.from("local_levy_rules").insert(row).select("id").single();
  if (res.error) throw new Error(res.error.message);
  return String((res.data as Row).id);
}

export async function deleteCustomRule(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    const s = demo();
    s.customRules = s.customRules.filter((x) => x.id !== id);
    return;
  }
  const { client, orgId } = await db();
  const { error } = await client.from("local_levy_rules").delete().eq("id", id).eq("organization_id", orgId);
  if (error) throw new Error(error.message);
}
