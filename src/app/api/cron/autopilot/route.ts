import { createAdminClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/ai/client";
import { isCronAuthorized } from "@/lib/server/cron";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deliverDueReplies, purgeOldBriefs, runAutopilotSweep, type Db } from "@/lib/autopilot/service";
import { sendMessage } from "@/lib/inbox/server";
import { reportError } from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Hvert 2.–5. minutt: lager AI-svar på ubesvarte gjestemeldinger (utkast på
 * Forslag, enkle svar i kø på Halvautomatisk) og sender køede svar som er klare.
 * Kalles av cron med `Authorization: Bearer $CRON_SECRET`.
 */
async function handle(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  if (!isSupabaseConfigured) return Response.json({ skipped: "Databasen er ikke satt opp" });
  await purgeOldBriefs(createAdminClient() as unknown as Db); // morgenbriefer eldre enn 14 dager (uavhengig av om AI er satt opp)
  if (!isAiConfigured()) return Response.json({ skipped: "AI er ikke satt opp" });
  const admin = createAdminClient() as unknown as Db;
  let delivered = { sent: 0, heldBack: 0, failed: 0 };
  try {
    // Lever først det som allerede står i kø, så svarforsinkelsen holdes.
    delivered = await deliverDueReplies(admin, (id, text, o) => sendMessage(id, text, o));
  } catch (err) {
    void reportError(err, { area: "cron", job: "autopilot_deliver" });
  }
  const results = await runAutopilotSweep(admin);
  return Response.json({
    handled: results.length,
    delivered,
    queued: results.filter((r) => r.result && (r.result.action === "queued" || r.result.action === "scheduled")).length,
    drafts: results.filter((r) => r.result?.action === "draft").length,
    failed: results.filter((r) => r.error).length,
  });
}

export const GET = handle;
export const POST = handle;
