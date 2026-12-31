import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  AiNotConfiguredError,
  AiQuotaError,
  AiRefusalError,
  FALLBACK_BETA,
  getClient,
  isAiConfigured,
} from "./client";
import type { AiCaller } from "./auth";
import { modelForTask, supportsServerFallback } from "./models";
import { quotaMessage } from "./quota";
import { reportUsage } from "./usage";

export type Effort = "low" | "medium" | "high";

export type RunOptions = {
  task: string;
  caller: AiCaller | null;
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  effort?: Effort;
  maxTokens?: number;
  signal?: AbortSignal;
};

/** Parametre til Claude for en oppgave. Eksportert for tester. */
export function baseParams(opts: RunOptions) {
  const model = modelForTask(opts.task);
  return {
    model,
    max_tokens: opts.maxTokens ?? 8000,
    // Reservemodell ved avslag finnes ikke for alle modeller (ikke Haiku).
    ...(supportsServerFallback(model) ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
    // Den faste delen (stemme + oppgave) ligger i system og merkes for prompt-caching.
    // Data som varierer (booking, meldinger, tall) ligger alltid i messages, etter cache-punktet.
    system: [{ type: "text" as const, text: opts.system, cache_control: { type: "ephemeral" as const } }],
    messages: opts.messages,
  };
}

function ensureConfigured() {
  if (!isAiConfigured()) throw new AiNotConfiguredError();
}

/**
 * Sjekker konfigurasjon og kvote før et kall, og sørger for at kallet måles.
 * Kastes AiQuotaError, er månedens tak (eller demo-grensen) nådd.
 */
async function prepare(opts: RunOptions): Promise<RunOptions> {
  ensureConfigured();
  let caller = opts.caller;
  if (caller && caller.orgId && !caller.demo && (!caller.checkQuota || !caller.recordUsage) && isSupabaseConfigured) {
    try {
      caller = (await import("./auth")).withMetering(caller);
    } catch (err) {
      void reportError(err, { area: "ai", step: "metering" });
    }
  }
  if (caller?.checkQuota) {
    const q = await caller.checkQuota();
    if (!q.ok) {
      throw new AiQuotaError(
        caller.demo ? "Demoen har nådd grensen for AI-kall i dag. Prøv igjen i morgen." : quotaMessage(q, caller.plan),
        { used: q.used, limit: q.limit, resetsAt: q.resetsAt },
        Boolean(caller.demo),
      );
    }
  }
  return caller === opts.caller ? opts : { ...opts, caller };
}

function textOf(message: Anthropic.Beta.BetaMessage): string {
  return message.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

async function track(opts: RunOptions, message: Anthropic.Beta.BetaMessage, startedAt: number) {
  await reportUsage({
    caller: opts.caller,
    task: opts.task,
    model: message.model,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
    durationMs: Date.now() - startedAt,
  });
}

function checkStop(message: Anthropic.Beta.BetaMessage) {
  if (message.stop_reason === "refusal") {
    throw new AiRefusalError(message.stop_details?.category ?? null);
  }
}

/** Fritekstsvar. */
export async function generateText(input: RunOptions): Promise<string> {
  const opts = await prepare(input);
  const startedAt = Date.now();
  const message = await getClient().beta.messages.create(
    { ...baseParams(opts), output_config: { effort: opts.effort ?? "low" } },
    { signal: opts.signal },
  );
  await track(opts, message, startedAt);
  checkStop(message);
  return textOf(message);
}

/** Strukturert svar validert mot et zod-skjema. */
export async function generateStructured<S extends z.ZodType>(
  input: RunOptions & { schema: S },
): Promise<z.infer<S>> {
  const opts = { ...(await prepare(input)), schema: input.schema };
  const startedAt = Date.now();
  const message = await getClient().beta.messages.parse(
    {
      ...baseParams(opts),
      output_config: { effort: opts.effort ?? "low", format: betaZodOutputFormat(opts.schema) },
    },
    { signal: opts.signal },
  );
  await track(opts, message, startedAt);
  checkStop(message);
  if (message.parsed_output == null) {
    throw new Error("AI-svaret hadde ikke forventet format.");
  }
  return message.parsed_output as z.infer<S>;
}

export type WebClaim = { text: string; url: string; title: string; cited: string };

/**
 * Lar Claude søke på nettet og gir tilbake det som er skrevet MED kildehenvisning. Tekst uten kilde er ikke med.
 * Adressene kommer fra API-ets egne kildehenvisninger, så modellen kan ikke finne på en lenke.
 * "direct" gir alle søkeresultatene rett til modellen, så hvert utsagn får en henvisning vi kan kontrollere.
 */
export async function searchWeb(input: RunOptions & { maxSearches: number; blockedDomains: string[] }): Promise<{ claims: WebClaim[]; searches: number }> {
  const opts = await prepare(input);
  const messages = [...opts.messages];
  const claims: WebClaim[] = [];
  let searches = 0;
  // Et langt søk kan bli satt på pause av API-et. Da sendes svaret tilbake uendret, så fortsetter det.
  for (let turn = 0; turn < 4; turn++) {
    const startedAt = Date.now();
    const message = await getClient().beta.messages.create(
      {
        ...baseParams({ ...opts, messages }),
        output_config: { effort: opts.effort ?? "medium" },
        tools: [{ type: "web_search_20260318", name: "web_search", max_uses: input.maxSearches, blocked_domains: input.blockedDomains, allowed_callers: ["direct"] }],
      },
      { signal: opts.signal, timeout: 140_000, maxRetries: 1 },
    );
    await track(opts, message, startedAt);
    checkStop(message);
    searches += message.usage.server_tool_use?.web_search_requests ?? 0;
    for (const block of message.content) {
      // Nektes selve søket (kvote, nedetid), er et tomt svar en feil og ikke «ingen funn».
      if (block.type === "web_search_tool_result" && !Array.isArray(block.content) && block.content.error_code !== "max_uses_exceeded") {
        throw new Error(`Nettsøket feilet: ${block.content.error_code}`);
      }
      if (block.type !== "text") continue;
      for (const c of block.citations ?? []) {
        if (c.type === "web_search_result_location") claims.push({ text: block.text, url: c.url, title: c.title ?? "", cited: c.cited_text });
      }
    }
    if (message.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: message.content });
      continue;
    }
    if (message.stop_reason !== "end_turn") throw new Error(`Nettsøket stoppet: ${message.stop_reason}`);
    return { claims, searches };
  }
  throw new Error("Nettsøket ble ikke ferdig");
}

/** Strømmer tekst-deltaer som en ReadableStream (UTF-8). */
export async function streamText(input: RunOptions): Promise<ReadableStream<Uint8Array>> {
  const opts = await prepare(input);
  const startedAt = Date.now();
  const encoder = new TextEncoder();
  const stream = getClient().beta.messages.stream(
    { ...baseParams(opts), output_config: { effort: opts.effort ?? "low" } },
    { signal: opts.signal },
  );

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        await track(opts, final, startedAt);
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\n[AI-en kunne ikke fullføre dette svaret.]"));
        }
        controller.close();
      } catch (err) {
        void reportError(err, { area: "ai", task: opts.task, step: "stream" });
        controller.error(err);
      }
    },
    cancel() {
      stream.abort();
    },
  });
}
