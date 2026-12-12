import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAiCaller } from "@/lib/ai/auth";
import { AiNotConfiguredError, AiRefusalError, isAiConfigured } from "@/lib/ai/client";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { TASKS, isTaskName } from "@/lib/ai/tasks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BODY_BYTES = 200_000;

function error(status: number, message: string, code: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, code, ...extra }, { status });
}

/** GET /api/ai – status for dashboardet (er AI slått på, hvilke oppgaver finnes). */
export async function GET() {
  return NextResponse.json({ configured: isAiConfigured(), tasks: Object.keys(TASKS) });
}

/**
 * POST /api/ai  { task, input, stream? }
 *  → 200 { text, data? }   (eller text/plain-strøm for chat med stream:true)
 *  → 400 ugyldig forespørsel, 401 ikke innlogget, 429 for mange kall,
 *    503 AI ikke satt opp, 422 AI avslo, 502 feil fra AI-leverandøren
 */
export async function POST(req: Request) {
  const caller = await getAiCaller(req);
  if (!caller) return error(401, "Du må være innlogget.", "unauthorized");

  const limit = checkRateLimit(caller.userId);
  if (!limit.ok) {
    return error(429, "For mange AI-forespørsler. Prøv igjen om litt.", "rate_limited", {
      retryAfter: limit.retryAfterSec,
    });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return error(413, "Forespørselen er for stor.", "too_large");

  let body: { task?: unknown; input?: unknown; stream?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return error(400, "Ugyldig JSON.", "invalid_json");
  }

  if (!isTaskName(body.task)) {
    return error(400, `Ukjent oppgave. Gyldige: ${Object.keys(TASKS).join(", ")}.`, "unknown_task");
  }
  if (!isAiConfigured()) {
    return error(503, "AI er ikke satt opp på serveren.", "ai_not_configured");
  }

  const task = TASKS[body.task];
  const parsed = (task.input as z.ZodType).safeParse(body.input ?? {});
  if (!parsed.success) {
    return error(400, "Ugyldig input.", "invalid_input", { issues: z.treeifyError(parsed.error) });
  }

  const ctx = { caller, signal: req.signal };

  try {
    if (body.stream === true && "stream" in task && task.stream) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stream = task.stream(parsed.data as any, ctx);
      return new Response(stream, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Accel-Buffering": "no",
        },
      });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await task.run(parsed.data as any, ctx);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return error(503, err.message, "ai_not_configured");
    }
    if (err instanceof AiRefusalError) {
      return error(422, err.message, "ai_refused", { category: err.category });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return error(429, "AI-tjenesten er travel akkurat nå. Prøv igjen om litt.", "upstream_rate_limited");
    }
    if (err instanceof Anthropic.APIUserAbortError) {
      return error(499, "Forespørselen ble avbrutt.", "aborted");
    }
    if (err instanceof Anthropic.APIError) {
      console.error("[ai] upstream error", err.status, err.message);
      return error(502, "AI-tjenesten svarte med en feil.", "upstream_error");
    }
    console.error("[ai] unexpected error", err);
    return error(500, "Noe gikk galt med AI-forespørselen.", "internal_error");
  }
}
