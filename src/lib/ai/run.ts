import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import {
  AI_MODEL,
  AiNotConfiguredError,
  AiRefusalError,
  FALLBACK_BETA,
  getClient,
  isAiConfigured,
} from "./client";
import type { AiCaller } from "./auth";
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

function baseParams(opts: RunOptions) {
  return {
    model: AI_MODEL,
    max_tokens: opts.maxTokens ?? 8000,
    betas: [FALLBACK_BETA],
    fallbacks: "default" as const,
    // Fast systemprompt først gjør at prompt-caching treffer på tvers av kall.
    system: [{ type: "text" as const, text: opts.system, cache_control: { type: "ephemeral" as const } }],
    messages: opts.messages,
  };
}

function ensureConfigured() {
  if (!isAiConfigured()) throw new AiNotConfiguredError();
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
export async function generateText(opts: RunOptions): Promise<string> {
  ensureConfigured();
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
  opts: RunOptions & { schema: S },
): Promise<z.infer<S>> {
  ensureConfigured();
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

/** Strømmer tekst-deltaer som en ReadableStream (UTF-8). */
export function streamText(opts: RunOptions): ReadableStream<Uint8Array> {
  ensureConfigured();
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
        console.error("[ai] stream failed", err);
        controller.error(err);
      }
    },
    cancel() {
      stream.abort();
    },
  });
}
