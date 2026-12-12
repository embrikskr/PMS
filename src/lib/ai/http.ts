import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { reportError } from "@/lib/observability";
import { AiErasedMessageError, AiNotConfiguredError, AiQuotaError, AiRefusalError } from "./client";

/** Felles oversettelse fra AI-feil til HTTP-svar med norsk tekst. Null hvis feilen ikke er en AI-feil. */
export function aiErrorResponse(err: unknown, task: string): Response | null {
  const json = (status: number, error: string, code: string, extra?: Record<string, unknown>) => NextResponse.json({ error, code, ...extra }, { status });
  if (err instanceof AiNotConfiguredError) return json(503, "AI er ikke satt opp ennå.", "ai_not_configured");
  if (err instanceof AiQuotaError) return json(429, err.message, "quota_exceeded", { quota: err.quota, demo: err.demo });
  if (err instanceof AiErasedMessageError) return json(422, err.message, "message_erased");
  if (err instanceof AiRefusalError) return json(422, err.message, "ai_refused", { category: err.category });
  if (err instanceof Anthropic.RateLimitError) return json(429, "AI-tjenesten er travel akkurat nå. Prøv igjen om litt.", "upstream_rate_limited");
  if (err instanceof Anthropic.APIError) {
    void reportError(err, { area: "ai", task, status: err.status ?? null });
    return json(502, "AI-tjenesten svarte med en feil.", "upstream_error");
  }
  return null;
}
