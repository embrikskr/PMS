import "server-only";

import { getCurrentOrg } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { AI_MODEL } from "./client";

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
  /** Lagrer forbruk for denne brukeren. Bundet til forespørselen den ble laget i. */
  recordUsage?: (usage: AiUsageRecord) => Promise<void>;
};

// USD per million tokens. Oppdater ved prisendringer.
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
};

export function estimateCostUsd(u: AiUsageRecord): number | null {
  const p = PRICES[u.model] ?? PRICES[AI_MODEL];
  if (!p) return null;
  const cost = (u.inputTokens * p.input + u.outputTokens * p.output + u.cacheReadTokens * p.cacheRead) / 1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

/**
 * Hvem kaller AI-endepunktet? AI-kall koster penger, så det krever innlogget
 * bruker med en aktiv organisasjon.
 *
 * Demomodus (Supabase ikke satt opp): ingen sesjoner finnes, så endepunktet er
 * åpent i utvikling, og i produksjon bare med AI_DEV_OPEN=1.
 */
export async function getAiCaller(req: Request): Promise<AiCaller | null> {
  void req; // sesjonen leses fra cookies via Supabase
  if (!isSupabaseConfigured) {
    if (process.env.NODE_ENV !== "production" || process.env.AI_DEV_OPEN === "1") {
      return { userId: "demo", orgId: null };
    }
    return null;
  }

  const current = await getCurrentOrg();
  if (!current) return null;

  // Lag klienten nå, mens vi er i forespørselens scope (cookies), så den også
  // kan brukes etter at et strømmet svar er ferdig.
  const supabase = await createClient();
  const userId = current.user.id;
  const orgId = current.organization.id;

  return {
    userId,
    orgId,
    async recordUsage(u) {
      const { error } = await supabase.from("ai_usage").insert({
        organization_id: orgId,
        user_id: userId,
        task: u.task,
        model: u.model,
        input_tokens: u.inputTokens + u.cacheReadTokens,
        output_tokens: u.outputTokens,
        cost_usd: estimateCostUsd(u),
      });
      if (error) console.error("[ai] kunne ikke lagre ai_usage", error.message);
    },
  };
}

/**
 * Kaller for bakgrunnsjobber (cron, autopilot) som kjører med admin-klient.
 * Forbruk logges på organisasjonen uten bruker.
 */
export function systemCaller(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: { from: (table: string) => any },
  orgId: string,
): AiCaller {
  return {
    userId: "system",
    orgId,
    async recordUsage(u) {
      const { error } = await admin.from("ai_usage").insert({
        organization_id: orgId,
        user_id: null,
        task: u.task,
        model: u.model,
        input_tokens: u.inputTokens + u.cacheReadTokens,
        output_tokens: u.outputTokens,
        cost_usd: estimateCostUsd(u),
      });
      if (error) console.error("[ai] kunne ikke lagre ai_usage", error.message);
    },
  };
}
