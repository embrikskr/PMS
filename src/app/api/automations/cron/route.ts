import { runCron } from "@/lib/automations/service";
import { reportError } from "@/lib/observability";
import { isCronAuthorized } from "@/lib/server/cron";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Kjører alle automasjoner som har forfalt. Kall hvert 5.–15. minutt med
 * `Authorization: Bearer $CRON_SECRET` (Vercel Cron, Supabase pg_cron + pg_net e.l.).
 * Trygt å kalle oftere: hver hendelse kjøres bare én gang (automation_runs.dedupe_key).
 */
async function handle(req: Request) {
  // Lokalt i demomodus uten hemmelighet er ruten åpen, ellers kreves CRON_SECRET.
  const demoLocal = !process.env.CRON_SECRET && !isSupabaseConfigured && process.env.NODE_ENV !== "production";
  if (!demoLocal && !isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  try {
    const results = await runCron(new Date());
    return Response.json({
      organizations: results.length,
      executed: results.reduce((n, r) => n + r.executed, 0),
      failed: results.reduce((n, r) => n + r.failed, 0),
      skipped: results.reduce((n, r) => n + r.skipped, 0),
    });
  } catch (err) {
    await reportError(err, { area: "automations", step: "cron" });
    return Response.json({ error: "Feilet" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
