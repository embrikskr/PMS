import { notifyOrganization } from "@/lib/channels/manage";
import { getChannelService, getManageCtx } from "@/lib/channels/server";
import { handleChannexWebhook } from "@/lib/channels/service";
import { syncChannexThread } from "@/lib/inbox/service";
import { createInboxDeps } from "@/lib/inbox/server";
import { reportError } from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook fra Channex. Sett opp webhooken i Channex med en egendefinert
 * header `x-fjordly-secret: $CHANNEX_WEBHOOK_SECRET`.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Ugyldig JSON" }, { status: 400 });
  }
  const svc = getChannelService();
  // Uten Channex slått på svarer vi 404 før noe annet settes opp.
  if (!svc.registry.isEnabled("channex")) return Response.json({ error: "Channex er ikke slått på" }, { status: 404 });
  const out = await handleChannexWebhook(svc, req.headers.get("x-fjordly-secret"), body, {
    onMessage: (threadId, propertyId) => syncChannexThread(createInboxDeps(), threadId, propertyId),
  });
  // Nye bookinger kan gi dobbeltbooking: varsle eier med en gang, ikke først ved neste cron.
  if (out.status === 200 && typeof out.body.synced === "number" && out.body.synced > 0) {
    try {
      const ctx = getManageCtx();
      const orgs = new Set((await svc.store.listConnections({ provider: "channex" })).map((c) => c.organizationId));
      for (const orgId of orgs) await notifyOrganization(ctx, orgId);
    } catch (err) {
      await reportError(err, { area: "channels", step: "webhook-notify" });
    }
  }
  return Response.json(out.body, { status: out.status });
}
