import Anthropic from "@anthropic-ai/sdk";

/** Modellen alle AI-funksjoner i Fjordly bruker. Kan overstyres med AI_MODEL. */
export const AI_MODEL = process.env.AI_MODEL || "claude-opus-5-5";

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
