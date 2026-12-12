import { syncEverything } from "@/lib/channels/manage";
import { getManageCtx } from "@/lib/channels/server";
import { pollChannexMessages } from "@/lib/inbox/service";
import { createInboxDeps } from "@/lib/inbox/server";
import { reportError } from "@/lib/observability";
import { isCronAuthorized } from "@/lib/server/cron";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Periodisk synk av alle kanalkoblinger. Kalles hvert 10. minutt av cron
 * (Supabase pg_cron + pg_net, eller Vercel Cron på Pro) med
 * `Authorization: Bearer $CRON_SECRET`. Se docs/kanalsynk.md.
 *
 * Hver kalender hentes med 15 s tidsavbrudd, fire om gangen, og med
 * ETag/If-Modified-Since. En kalender som feiler stopper ikke de andre.
 */
async function handle(req: Request) {
  if (!isCronAuthorized(req)) {
    return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  }
  try {
    const summary = await syncEverything(getManageCtx());
    // Reserve for tapte webhooks: hent nye meldinger fra Channex (bare med database).
    const messages = isSupabaseConfigured
      ? await pollChannexMessages(createInboxDeps()).catch((err: Error) => ({ error: err.message }))
      : null;
    return Response.json({
      messages,
      connections: summary.connections,
      failed: summary.failed,
      created: summary.created,
      updated: summary.updated,
      cancelled: summary.cancelled,
      conflicts: summary.conflicts,
    });
  } catch (err) {
    await reportError(err, { area: "channels", step: "cron" });
    return Response.json({ error: "Synken feilet" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
