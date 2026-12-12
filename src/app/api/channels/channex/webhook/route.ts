import { createChannelService, handleChannexWebhook } from "@/lib/channels/service";
import { syncChannexThread } from "@/lib/inbox/service";
import { createInboxDeps } from "@/lib/inbox/server";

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
  const out = await handleChannexWebhook(createChannelService(), req.headers.get("x-fjordly-secret"), body, {
    onMessage: (threadId, propertyId) => syncChannexThread(createInboxDeps(), threadId, propertyId),
  });
  return Response.json(out.body, { status: out.status });
}
