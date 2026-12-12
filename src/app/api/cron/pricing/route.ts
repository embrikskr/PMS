import { createAdminClient } from "@/lib/supabase/server";
import { isCronAuthorized } from "@/lib/server/cron";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { runAutoPricing, type Db } from "@/lib/pricing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Daglig: regner ut og bruker priser for alle enheter med modus "auto", og
 * pusher til kanalene. Kalles av cron med `Authorization: Bearer $CRON_SECRET`.
 */
async function handle(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  if (!isSupabaseConfigured) return Response.json({ skipped: "Databasen er ikke satt opp" });
  const results = await runAutoPricing(createAdminClient() as unknown as Db);
  return Response.json({ units: results.length, failed: results.filter((r) => !r.ok).length, results });
}

export const GET = handle;
export const POST = handle;
