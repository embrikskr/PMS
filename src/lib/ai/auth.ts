import "server-only";

import { getCurrentOrg } from "@/lib/auth";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { estimateCostUsd } from "./models";
import {
  checkDemoLimit,
  memoryUsage,
  monthStart,
  planLimit,
  quotaStatus,
  recordMemoryUsage,
  summarize,
  type QuotaStatus,
  type UsageSummary,
} from "./quota";

export { estimateCostUsd };

export type AiUsageRecord = {
  task: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
};

export type AiCaller = {
  userId: string;
  orgId: string | null;
  /** Organisasjonens plan (bestemmer månedlig tak). */
  plan?: string | null;
  /** Demomodus uten Supabase: demo-organisasjonen, begrenset per IP. */
  demo?: boolean;
  ip?: string;
  timezone?: string | null;
  /** Lagrer forbruk for denne brukeren. Bundet til forespørselen den ble laget i. */
  recordUsage?: (usage: AiUsageRecord) => Promise<void>;
  /** Sjekker månedlig tak (eller demo-grense) før et kall. */
  checkQuota?: () => Promise<QuotaStatus>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseDb = { from: (table: string) => any };

function adminOrNull(): LooseDb | null {
  try {
    return createAdminClient() as unknown as LooseDb;
  } catch {
    return null;
  }
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** Forbruk denne måneden for en organisasjon (antall kall og tokens). */
export async function orgUsageThisMonth(db: LooseDb, orgId: string, now: Date = new Date()): Promise<UsageSummary> {
  const { data, error } = await db
    .from("ai_usage")
    .select("task, input_tokens, output_tokens")
    .eq("organization_id", orgId)
    .gte("created_at", monthStart(now))
    .limit(50000);
  if (error) throw new Error(error.message);
  return summarize(
    ((data ?? []) as { task: string; input_tokens: number; output_tokens: number }[]).map((r) => ({
      task: r.task,
      inputTokens: r.input_tokens,
      outputTokens: r.output_tokens,
    })),
  );
}

function usageInsert(db: LooseDb, orgId: string, userId: string | null) {
  return async (u: AiUsageRecord) => {
    const { error } = await db.from("ai_usage").insert({
      organization_id: orgId,
      user_id: userId,
      task: u.task,
      model: u.model,
      input_tokens: u.inputTokens + u.cacheReadTokens,
      output_tokens: u.outputTokens,
      cost_usd: estimateCostUsd(u),
    });
    if (error) void reportError(new Error(`Kunne ikke lagre ai_usage: ${error.message}`), { area: "ai", task: u.task });
  };
}

function quotaCheck(db: LooseDb, orgId: string, plan: string | null | undefined) {
  return async () => {
    const limit = planLimit(plan);
    try {
      const used = (await orgUsageThisMonth(db, orgId)).calls;
      return quotaStatus(used, limit);
    } catch (err) {
      // Kan ikke telle (f.eks. migrasjon mangler): slipp gjennom, men si fra.
      void reportError(err, { area: "ai", step: "quota" });
      return quotaStatus(0, limit);
    }
  };
}

/** Demo-organisasjonen (ingen Supabase): forbruk i minnet og lav grense per IP. */
export function demoCaller(ip: string): AiCaller {
  return {
    userId: `demo:${ip}`,
    orgId: null,
    plan: "starter",
    demo: true,
    ip,
    async recordUsage(u) {
      recordMemoryUsage({ orgKey: "demo", task: u.task, model: u.model, inputTokens: u.inputTokens + u.cacheReadTokens, outputTokens: u.outputTokens });
    },
    async checkQuota() {
      const r = checkDemoLimit(ip);
      return { ok: r.ok, used: r.used, limit: r.limit, remaining: Math.max(0, r.limit - r.used), resetsAt: new Date(Date.now() + 86_400_000).toISOString() };
    },
  };
}

/**
 * Hvem kaller AI-endepunktet? AI-kall koster penger, så det krever innlogget
 * bruker med en aktiv organisasjon.
 *
 * Demomodus (Supabase ikke satt opp): det finnes ingen brukere, bare
 * demo-organisasjonen. Da er AI åpent, men med en lav grense per IP
 * (AI_DEMO_DAILY_LIMIT_PER_IP, 0 stenger helt).
 */
export async function getAiCaller(req: Request): Promise<AiCaller | null> {
  if (!isSupabaseConfigured) return demoCaller(clientIp(req));

  const current = await getCurrentOrg();
  if (!current) return null;

  // Lag klienten nå, mens vi er i forespørselens scope (cookies), så den også
  // kan brukes etter at et strømmet svar er ferdig.
  const supabase = (await createClient()) as unknown as LooseDb;
  const userId = current.user.id;
  const orgId = current.organization.id;
  const plan = current.organization.plan;
  // Telling gjøres med admin-klient når den finnes (vanlige medlemmer kan ikke lese ai_usage).
  const counter = adminOrNull() ?? supabase;

  return {
    userId,
    orgId,
    plan,
    timezone: current.organization.timezone,
    recordUsage: usageInsert(supabase, orgId, userId),
    checkQuota: quotaCheck(counter, orgId, plan),
  };
}

/**
 * Kaller for bakgrunnsjobber (cron, halvautomatiske svar) som kjører med admin-klient.
 * Forbruk logges på organisasjonen uten bruker, og teller mot månedskvoten.
 */
export function systemCaller(admin: LooseDb, orgId: string, plan?: string | null): AiCaller {
  return {
    userId: "system",
    orgId,
    plan,
    recordUsage: usageInsert(admin, orgId, null),
    checkQuota: async () => {
      let p = plan;
      if (p === undefined) {
        const { data } = await admin.from("organizations").select("plan").eq("id", orgId).maybeSingle();
        p = (data as { plan?: string } | null)?.plan ?? null;
      }
      return quotaCheck(admin, orgId, p)();
    },
  };
}

/**
 * Fyller inn telling og kvote for kallere som bare har orgId (f.eks.
 * automasjoner), slik at alle AI-kall måles.
 */
export function withMetering(caller: AiCaller | null): AiCaller | null {
  if (!caller || caller.demo || !caller.orgId || (caller.recordUsage && caller.checkQuota)) return caller;
  if (!isSupabaseConfigured) return caller;
  const admin = adminOrNull();
  if (!admin) return caller;
  const sys = systemCaller(admin, caller.orgId, caller.plan);
  return { ...caller, recordUsage: caller.recordUsage ?? sys.recordUsage, checkQuota: caller.checkQuota ?? sys.checkQuota };
}

/** Forbruk og tak for visning på /app/ai. */
export async function usageOverview(caller: AiCaller): Promise<{ usage: UsageSummary; quota: QuotaStatus }> {
  if (caller.demo || !caller.orgId) {
    const usage = memoryUsage("demo");
    return { usage, quota: quotaStatus(usage.calls, planLimit(caller.plan)) };
  }
  const db = adminOrNull() ?? ((await createClient()) as unknown as LooseDb);
  let usage: UsageSummary = { calls: 0, inputTokens: 0, outputTokens: 0, byTask: {} };
  try {
    usage = await orgUsageThisMonth(db, caller.orgId);
  } catch (err) {
    void reportError(err, { area: "ai", step: "usage_overview" });
  }
  return { usage, quota: quotaStatus(usage.calls, planLimit(caller.plan)) };
}
