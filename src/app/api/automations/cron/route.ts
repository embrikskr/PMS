import { timingSafeEqual } from "node:crypto";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { runCron } from "@/lib/automations/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return !isSupabaseConfigured && process.env.NODE_ENV !== "production"; // demo lokalt
  const header = req.headers.get("authorization") ?? "";
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Kjører alle automasjoner som har forfalt. Kall hvert 5.–15. minutt med
 * `Authorization: Bearer $CRON_SECRET` (Vercel Cron, Supabase pg_cron + pg_net e.l.).
 * Trygt å kalle oftere: hver hendelse kjøres bare én gang (automation_runs.dedupe_key).
 */
async function handle(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  const results = await runCron(new Date());
  return Response.json({
    organizations: results.length,
    executed: results.reduce((n, r) => n + r.executed, 0),
    failed: results.reduce((n, r) => n + r.failed, 0),
    skipped: results.reduce((n, r) => n + r.skipped, 0),
  });
}

export const GET = handle;
export const POST = handle;
