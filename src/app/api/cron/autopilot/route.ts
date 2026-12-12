import { createAdminClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/ai/client";
import { isCronAuthorized } from "@/lib/server/cron";
import { runAutopilotSweep, type Db } from "@/lib/autopilot/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Hvert 2.–5. minutt: svarer på ubesvarte gjestemeldinger der autopilot er på.
 * Kalles av cron med `Authorization: Bearer $CRON_SECRET`.
 */
async function handle(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  if (!isAiConfigured()) return Response.json({ skipped: "AI er ikke satt opp" });
  const results = await runAutopilotSweep(createAdminClient() as unknown as Db);
  return Response.json({
    handled: results.length,
    sent: results.filter((r) => r.result && (r.result.action === "queued" || r.result.action === "scheduled")).length,
    drafts: results.filter((r) => r.result?.action === "draft").length,
    failed: results.filter((r) => r.error).length,
  });
}

export const GET = handle;
export const POST = handle;
