/**
 * Modellvalg per oppgave. Rimelig og rask modell for det som kjøres ofte
 * (svarforslag, oversettelse, sammendrag, morgenbrief), sterkere modell bare
 * der det trengs (spørsmål om egne tall, prising, annonsetekst).
 * Styres med miljøvariabler: AI_MODEL_FAST, AI_MODEL_SMART, eller per oppgave
 * med AI_MODEL_<OPPGAVE> (f.eks. AI_MODEL_REPLY). AI_MODEL virker fortsatt som
 * navn på den sterke modellen.
 */
export type ModelTier = "fast" | "smart";

export const DEFAULT_FAST_MODEL = "claude-haiku-5-5";
export const DEFAULT_SMART_MODEL = "claude-opus-5-5";

const SMART_TASKS = new Set(["chat", "pricing", "listing", "website", "research"]);

type Env = Record<string, string | undefined>;

export function tierForTask(task: string): ModelTier {
  return SMART_TASKS.has(task) ? "smart" : "fast";
}

export function modelForTask(task: string, env: Env = process.env): string {
  const specific = env[`AI_MODEL_${task.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`];
  if (specific) return specific;
  return tierForTask(task) === "smart"
    ? env.AI_MODEL_SMART || env.AI_MODEL || DEFAULT_SMART_MODEL
    : env.AI_MODEL_FAST || DEFAULT_FAST_MODEL;
}

/**
 * Reservemodell på serversiden ved sikkerhetsavslag finnes bare for noen
 * modeller. Haiku har det ikke, og parameteren skal da ikke sendes.
 */
export function supportsServerFallback(model: string): boolean {
  return /^claude-(opus-5|sonnet-5-5|fable-5-[12])/.test(model);
}

// USD per million tokens. Oppdater ved prisendringer.
export const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
};

export function estimateCostUsd(u: { model: string; inputTokens: number; outputTokens: number; cacheReadTokens: number }): number | null {
  const p = PRICES[u.model];
  if (!p) return null;
  const cost = (u.inputTokens * p.input + u.outputTokens * p.output + u.cacheReadTokens * p.cacheRead) / 1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
}
