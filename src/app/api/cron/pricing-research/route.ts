import { runResearchJob } from "@/lib/pricing/market/research-run";
import { isCronAuthorized } from "@/lib/server/cron";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Daglig, før prisjobben: AI-en søker på nettet etter arrangementer (hver uke) og priser (annenhver uke)
 * for stedene kundene har boliger. Kalles med `Authorization: Bearer $CRON_SECRET`.
 */
async function handle(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  if (!isSupabaseConfigured) return Response.json({ skipped: "Databasen er ikke satt opp" });
  return Response.json(await runResearchJob(createAdminClient()));
}

export const GET = handle;
export const POST = handle;
