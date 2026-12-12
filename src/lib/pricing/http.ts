import "server-only";

import { aiErrorResponse } from "@/lib/ai/http";
import { jsonError } from "@/lib/server/org-route";
import { PricingError } from "./service";

export function pricingErrorResponse(err: unknown): Response {
  if (err instanceof PricingError) return jsonError(err.status, err.message, err.status === 404 ? "not_found" : "pricing_error");
  // Kvote brukt opp (429 med quota), AI ikke satt opp, avslag og feil fra leverandøren: samme svar som /api/ai.
  const ai = aiErrorResponse(err, "pricing");
  if (ai) return ai;
  console.error("[pricing]", err);
  return jsonError(500, "Noe gikk galt med prisberegningen.", "internal_error");
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function str(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 && v.length < 100 ? v : null;
}

export function datesParam(v: unknown): string[] | "all" | null {
  if (v === "all") return "all";
  if (Array.isArray(v) && v.length <= 400 && v.every((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))) {
    return v as string[];
  }
  return null;
}
