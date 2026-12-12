import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_SMART_MODEL } from "./models";

/** Den sterke modellen (spørsmål om egne tall, prising). Modell per oppgave velges i models.ts. */
export const AI_MODEL = process.env.AI_MODEL_SMART || process.env.AI_MODEL || DEFAULT_SMART_MODEL;

/**
 * Ved et sikkerhetsavslag kjører API-et samme forespørsel på en reservemodell
 * i samme kall. "default" lar API-et velge reservemodell etter kategori.
 */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01" as const;

let client: Anthropic | null = null;

/** Sann når en API-nøkkel (eller annen Anthropic-legitimasjon) er satt opp. */
export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export function getClient(): Anthropic {
  if (!client) {
    // Leser ANTHROPIC_API_KEY fra miljøet. Aldri hardkod nøkkelen.
    client = new Anthropic({ maxRetries: 2, timeout: 90_000 });
  }
  return client;
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI er ikke satt opp: ANTHROPIC_API_KEY mangler.");
  }
}

/** Claude avslo forespørselen (også etter reservemodell). */
export class AiRefusalError extends Error {
  constructor(public category: string | null) {
    super("AI-en kunne ikke svare på denne forespørselen.");
  }
}

/** Teksten som står igjen i en melding etter at gjestens data er slettet (samme som i datalaget). */
export const ERASED_MESSAGE_TEXT = "[Slettet]";

export function isErasedText(v: unknown): boolean {
  return typeof v === "string" && v.trim() === ERASED_MESSAGE_TEXT;
}

/** Meldingen er slettet/anonymisert: det finnes ikke noe å lage forslag til, og AI kalles ikke. */
export class AiErasedMessageError extends Error {
  constructor() {
    super("Meldingen er slettet. Det lages ikke AI-forslag til slettede meldinger.");
  }
}

/** Månedens AI-kvote (eller demo-grensen) er brukt opp. */
export class AiQuotaError extends Error {
  constructor(
    message: string,
    public quota: { used: number; limit: number; resetsAt: string },
    public demo = false,
  ) {
    super(message);
  }
}
