import { apiDb } from "@/lib/api/db";
import { dispatchWebhooks } from "@/lib/api/webhooks/dispatch";
import { reportError } from "@/lib/observability";
import { isCronAuthorized } from "@/lib/server/cron";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Sender webhooks til kundene. Kalles hvert minutt med `Authorization: Bearer $CRON_SECRET`. Rydder også gamle hendelser. */
async function handle(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  if (!isSupabaseConfigured) return Response.json({ ok: true, demo: true });
  try {
    const result = await dispatchWebhooks();
    if (new Date().getMinutes() === 0) await apiDb().rpc("api_cleanup");
    return Response.json({ ok: true, ...result });
  } catch (err) {
    await reportError(err, { area: "cron", step: "webhooks" });
    return Response.json({ error: "Kunne ikke sende webhooks" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
