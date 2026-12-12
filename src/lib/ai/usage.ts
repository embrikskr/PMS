import { reportError } from "@/lib/observability";
import type { AiCaller } from "./auth";

export type AiUsageEvent = {
  caller: AiCaller | null;
  task: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  durationMs: number;
};

type UsageHook = (event: AiUsageEvent) => void | Promise<void>;

const hooks: UsageHook[] = [];

/**
 * Registrer en lytter for AI-forbruk, f.eks. for å skrive til en
 * ai_usage-tabell eller fakturere per organisasjon.
 */
export function onAiUsage(hook: UsageHook) {
  hooks.push(hook);
}

export async function reportUsage(event: AiUsageEvent) {
  if (process.env.NODE_ENV !== "production") {
    console.info(
      `[ai] ${event.task} ${event.model} in=${event.inputTokens} out=${event.outputTokens} ${event.durationMs}ms`,
    );
  }
  if (event.caller?.recordUsage) {
    try {
      await event.caller.recordUsage(event);
    } catch (err) {
      void reportError(err, { area: "ai", task: event.task, step: "record_usage" });
    }
  }
  for (const hook of hooks) {
    try {
      await hook(event);
    } catch (err) {
      void reportError(err, { area: "ai", task: event.task, step: "usage_hook" });
    }
  }
}
