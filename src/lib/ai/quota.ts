/**
 * Månedlig tak på AI-kall per plan, og en lav grense per IP i åpen demo.
 * Rene funksjoner + et lite lager (minne eller Supabase) for telling.
 */
type Env = Record<string, string | undefined>;

export type QuotaPlan = "trial" | "starter" | "pro" | "business";

/** Kall per måned. Start 300, Proff 3000, Byrå 20 000 (etter avtale, kan heves). */
export const DEFAULT_PLAN_LIMITS: Record<QuotaPlan, number> = {
  trial: 300,
  starter: 300,
  pro: 3000,
  business: 20000,
};

const ENV_KEY: Record<QuotaPlan, string> = {
  trial: "AI_MONTHLY_LIMIT_START",
  starter: "AI_MONTHLY_LIMIT_START",
  pro: "AI_MONTHLY_LIMIT_PROFF",
  business: "AI_MONTHLY_LIMIT_BYRA",
};

export const PLAN_LABEL: Record<QuotaPlan, string> = { trial: "Start", starter: "Start", pro: "Proff", business: "Byrå" };

export function normalizePlan(plan: string | null | undefined): QuotaPlan {
  return plan === "pro" || plan === "business" || plan === "starter" ? plan : "starter";
}

export function planLimit(plan: string | null | undefined, env: Env = process.env): number {
  const p = normalizePlan(plan);
  const raw = Number(env[ENV_KEY[p]]);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_PLAN_LIMITS[p];
}

/** Første øyeblikk i måneden (UTC) som ISO-streng. */
export function monthStart(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function nextMonthStart(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

export type QuotaStatus = { ok: boolean; used: number; limit: number; remaining: number; resetsAt: string };

export function quotaStatus(used: number, limit: number, now: Date = new Date()): QuotaStatus {
  return { ok: used < limit, used, limit, remaining: Math.max(0, limit - used), resetsAt: nextMonthStart(now).toISOString() };
}

export function quotaMessage(q: QuotaStatus, plan: string | null | undefined): string {
  const d = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(q.resetsAt));
  return `Dere har brukt månedens ${q.limit} AI-kall på ${PLAN_LABEL[normalizePlan(plan)]}-planen. Kvoten fylles på igjen ${d}. Ta kontakt hvis dere trenger mer.`;
}

// ---------------------------------------------------------------------------
// Forbruk i minnet (demomodus og tester)
// ---------------------------------------------------------------------------

export type UsageRow = { orgKey: string; task: string; model: string; inputTokens: number; outputTokens: number; at: number };

type Mem = { rows: UsageRow[]; demoHits: Map<string, number[]> };
const g = globalThis as unknown as { __aiUsageMem?: Mem };
function mem(): Mem {
  return (g.__aiUsageMem ??= { rows: [], demoHits: new Map() });
}

export function recordMemoryUsage(row: Omit<UsageRow, "at"> & { at?: number }) {
  const m = mem();
  m.rows.push({ ...row, at: row.at ?? Date.now() });
  if (m.rows.length > 5000) m.rows.splice(0, m.rows.length - 5000);
}

export function memoryUsage(orgKey: string, now: Date = new Date()) {
  const since = Date.parse(monthStart(now));
  const rows = mem().rows.filter((r) => r.orgKey === orgKey && r.at >= since);
  return summarize(rows);
}

export type UsageSummary = { calls: number; inputTokens: number; outputTokens: number; byTask: Record<string, number> };

export function summarize(rows: { task: string; inputTokens: number; outputTokens: number }[]): UsageSummary {
  const byTask: Record<string, number> = {};
  let inputTokens = 0;
  let outputTokens = 0;
  for (const r of rows) {
    byTask[r.task] = (byTask[r.task] ?? 0) + 1;
    inputTokens += r.inputTokens;
    outputTokens += r.outputTokens;
  }
  return { calls: rows.length, inputTokens, outputTokens, byTask };
}

/** Åpen demo: maks antall AI-kall per IP per døgn, så ingen kan tømme API-kontoen. */
export function demoDailyLimit(env: Env = process.env): number {
  const raw = Number(env.AI_DEMO_DAILY_LIMIT_PER_IP);
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 20;
}

export function checkDemoLimit(ip: string, now: number = Date.now(), limit: number = demoDailyLimit()): { ok: boolean; used: number; limit: number } {
  const m = mem();
  const recent = (m.demoHits.get(ip) ?? []).filter((t) => now - t < 86_400_000);
  if (recent.length >= limit) {
    m.demoHits.set(ip, recent);
    return { ok: false, used: recent.length, limit };
  }
  recent.push(now);
  m.demoHits.set(ip, recent);
  // Hold kartet lite.
  if (m.demoHits.size > 5000) m.demoHits.delete(m.demoHits.keys().next().value as string);
  return { ok: true, used: recent.length, limit };
}

/** Kun for tester. */
export function resetMemoryUsage() {
  g.__aiUsageMem = undefined;
}
