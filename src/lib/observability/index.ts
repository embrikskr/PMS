/**
 * Feilvarsling. Kall `reportError(err, { area: "payments", ... })` i catch-blokker for betaling,
 * kanalsynk, automatiseringer, e-post og cron. Kaster aldri.
 * - Skriver alltid til loggen.
 * - Sender til Sentry når SENTRY_DSN er satt (uten ekstra pakke, via Sentrys envelope-API).
 * - Sender til ALERT_WEBHOOK_URL (f.eks. Slack) når den er satt.
 * Ikke legg persondata (gjestenavn, e-post, kort) i `context`.
 */
export type ErrorArea = "payments" | "billing" | "channels" | "automations" | "email" | "booking" | "ai" | "cron" | "locks" | "site" | "guide" | "other";

export interface ErrorContext {
  area: ErrorArea;
  [key: string]: string | number | boolean | null | undefined;
}

interface Reported { at: string; message: string; context: ErrorContext }
const g = globalThis as unknown as { __reportedErrors?: Reported[] };
const recent = (g.__reportedErrors ??= []);

/** De siste feilene i denne prosessen (nyeste først). For tester og en enkel statusvisning. */
export function recentErrors(): Reported[] {
  return [...recent].reverse();
}

function parseDsn(dsn: string) {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, "");
    return { url: `${u.protocol}//${u.host}/api/${projectId}/envelope/`, key: u.username };
  } catch {
    return null;
  }
}

export async function reportError(err: unknown, context: ErrorContext): Promise<void> {
  const error = err instanceof Error ? err : new Error(typeof err === "string" ? err : JSON.stringify(err));
  try {
    recent.push({ at: new Date().toISOString(), message: error.message, context });
    if (recent.length > 100) recent.shift();
    if (process.env.NODE_ENV !== "test") console.error(`[feil:${context.area}]`, error.message, context);

    const jobs: Promise<unknown>[] = [];
    const dsn = process.env.SENTRY_DSN ? parseDsn(process.env.SENTRY_DSN) : null;
    if (dsn) {
      const eventId = crypto.randomUUID().replace(/-/g, "");
      const event = {
        event_id: eventId,
        timestamp: Date.now() / 1000,
        platform: "node",
        level: "error",
        environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
        tags: { area: context.area },
        extra: context,
        exception: { values: [{ type: error.name, value: error.message, stacktrace: error.stack ? { frames: error.stack.split("\n").slice(1, 30).reverse().map((l) => ({ filename: l.trim() })) } : undefined }] },
      };
      const body = `${JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}`;
      jobs.push(fetch(dsn.url, { method: "POST", headers: { "content-type": "application/x-sentry-envelope", "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=fjordly/1.0` }, body }));
    }
    if (process.env.ALERT_WEBHOOK_URL) {
      jobs.push(fetch(process.env.ALERT_WEBHOOK_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `Feil i ${context.area}: ${error.message}`, context }) }));
    }
    await Promise.allSettled(jobs);
  } catch {
    // Feilvarsling skal aldri velte kallet som rapporterer.
  }
}
