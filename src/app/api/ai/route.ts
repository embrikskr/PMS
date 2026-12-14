import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAiCaller, usageOverview, type AiCaller } from "@/lib/ai/auth";
import { briefDay, getOrCreateBrief, memoryBriefStore, SupabaseBriefStore } from "@/lib/ai/brief-cache";
import { AiErasedMessageError, AiNotConfiguredError, AiQuotaError, AiRefusalError, isAiConfigured } from "@/lib/ai/client";
import { buildHostContext } from "@/lib/ai/context";
import { modelForTask } from "@/lib/ai/models";
import { normalizePlan, PLAN_LABEL } from "@/lib/ai/quota";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { TASKS, isTaskName } from "@/lib/ai/tasks";
import { getRepo } from "@/lib/data";
import { reportError } from "@/lib/observability";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BODY_BYTES = 200_000;

function error(status: number, message: string, code: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, code, ...extra }, { status });
}

/**
 * GET /api/ai – status for dashboardet: er AI satt opp, og hvor mye av
 * månedens kvote er brukt. Krever innlogging (demo: demo-organisasjonen).
 */
export async function GET(req: Request) {
  const caller = await getAiCaller(req);
  if (!caller) return error(401, "Du må være innlogget.", "unauthorized");
  const { usage, quota } = await usageOverview(caller);
  return NextResponse.json(
    {
      configured: isAiConfigured(),
      demo: Boolean(caller.demo),
      plan: PLAN_LABEL[normalizePlan(caller.plan)],
      usage,
      quota,
      tasks: Object.keys(TASKS),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Ekte tall fra datalaget som kontekst til «Spør Polaris AI». Klienten bestemmer ikke innholdet. */
async function hostContext(): Promise<unknown> {
  try {
    const s = await (await getRepo()).snapshot();
    return buildHostContext({
      currency: s.org.currency,
      properties: s.properties.map((p) => ({ id: p.id, name: p.name, city: p.city, baseRate: p.baseRate, minNights: p.minNights, status: p.status, channels: p.channels })),
      bookings: s.bookings,
      unreadConversations: s.conversations.filter((c) => c.unread).length,
      openTasks: s.tasks.filter((t) => t.status !== "done").length,
    });
  } catch (err) {
    void reportError(err, { area: "ai", step: "host_context" });
    return { merknad: "Vertens tall kunne ikke hentes akkurat nå." };
  }
}

async function briefStore(caller: AiCaller) {
  if (!caller.orgId) return memoryBriefStore();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new SupabaseBriefStore((await createClient()) as any);
}

/**
 * POST /api/ai  { task, input, stream? }
 *  → 200 { text, data? }   (eller text/plain-strøm for chat med stream:true)
 *  → 400 ugyldig forespørsel, 401 ikke innlogget, 429 for mange kall
 *    (rate_limited) eller månedens kvote brukt (quota_exceeded),
 *    503 AI ikke satt opp, 422 AI avslo, 502 feil fra AI-leverandøren
 * brief: lagres per organisasjon per dag; { refresh: true } lager en ny.
 * chat: konteksten (vertens tall) bygges på serveren fra datalaget.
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

  let body: { task?: unknown; input?: unknown; stream?: unknown; refresh?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return error(400, "Ugyldig JSON.", "invalid_json");
  }

  if (!isTaskName(body.task)) {
    return error(400, `Ukjent oppgave. Gyldige: ${Object.keys(TASKS).join(", ")}.`, "unknown_task");
  }
  if (!isAiConfigured()) {
    return error(503, "AI er ikke satt opp ennå.", "ai_not_configured", { demo: Boolean(caller.demo) });
  }

  const task = TASKS[body.task];
  const parsed = (task.input as z.ZodType).safeParse(body.input ?? {});
  if (!parsed.success) {
    return error(400, "Ugyldig input.", "invalid_input", { issues: z.treeifyError(parsed.error) });
  }

  const ctx = { caller, signal: req.signal };
  const taskName = body.task;

  try {
    if (taskName === "brief") {
      const brief = await getOrCreateBrief({
        store: await briefStore(caller),
        orgKey: caller.orgId ?? "demo",
        day: briefDay(new Date(), caller.timezone ?? undefined),
        refresh: body.refresh === true,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        generate: async () => (await TASKS.brief.run(parsed.data as any, ctx)).text,
        onStoreError: (err) => void reportError(err, { area: "ai", step: "brief_store" }),
      });
      return NextResponse.json(
        { text: brief.text, data: { generatedAt: brief.generatedAt, cached: brief.cached } },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (taskName === "chat") {
      const page = (parsed.data as { context?: { page?: unknown } }).context?.page;
      (parsed.data as { context?: unknown }).context = { side: typeof page === "string" ? page.slice(0, 200) : undefined, tall: await hostContext() };
    }
    if (body.stream === true && "stream" in task && task.stream) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stream = await task.stream(parsed.data as any, ctx);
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
    if (err instanceof AiQuotaError) {
      return error(429, err.message, "quota_exceeded", { quota: err.quota, demo: err.demo });
    }
    if (err instanceof AiErasedMessageError) {
      return error(422, err.message, "message_erased");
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
      void reportError(err, { area: "ai", task: taskName, status: err.status ?? null, model: modelForTask(taskName) });
      return error(502, "AI-tjenesten svarte med en feil.", "upstream_error");
    }
    void reportError(err, { area: "ai", task: taskName });
    return error(500, "Noe gikk galt med AI-forespørselen.", "internal_error");
  }
}
