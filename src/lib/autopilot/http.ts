import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { AiNotConfiguredError, AiQuotaError, AiRefusalError } from "@/lib/ai/client";
import { reportError } from "@/lib/observability";
import { jsonError } from "@/lib/server/org-route";
import { AutopilotError } from "./service";

export function autopilotErrorResponse(err: unknown): Response {
  if (err instanceof AutopilotError) return jsonError(err.status, err.message, err.status === 404 ? "not_found" : "autopilot_error");
  if (err instanceof AiNotConfiguredError) return jsonError(503, err.message, "ai_not_configured");
  if (err instanceof AiQuotaError) return jsonError(429, err.message, "quota_exceeded");
  if (err instanceof AiRefusalError) return jsonError(422, err.message, "ai_refused");
  if (err instanceof Anthropic.APIError) return jsonError(502, "AI-tjenesten svarte med en feil.", "upstream_error");
  void reportError(err, { area: "ai", step: "auto_reply_route" });
  return jsonError(500, "Noe gikk galt med AI-svaret.", "internal_error");
}
