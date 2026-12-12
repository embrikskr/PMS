import { timingSafeEqual } from "node:crypto";
import { createChannelService, runScheduledSync } from "@/lib/channels/service";
import { pollChannexMessages } from "@/lib/inbox/service";
import { createInboxDeps } from "@/lib/inbox/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: Request, secret: string | null): boolean {
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Periodisk synk av alle kanalkoblinger. Kalles av cron (f.eks. Vercel Cron
 * eller Supabase pg_cron + pg_net) hvert 10.–15. minutt med
 * `Authorization: Bearer $CRON_SECRET`.
 */
async function handle(req: Request) {
  const svc = createChannelService();
  if (!authorized(req, svc.config.cronSecret)) {
    return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  }
  const results = await runScheduledSync(svc);
  // Reserve for tapte webhooks: hent nye meldinger fra Channex.
  const messages = await pollChannexMessages(createInboxDeps()).catch((err: Error) => ({ error: err.message }));
  return Response.json({
    messages,
    connections: results.length,
    failed: results.filter((r) => !r.ok).length,
    created: results.reduce((n, r) => n + r.created, 0),
    updated: results.reduce((n, r) => n + r.updated, 0),
    cancelled: results.reduce((n, r) => n + r.cancelled, 0),
    conflicts: results.reduce((n, r) => n + r.conflicts.filter((c) => c.severity === "double_booking").length, 0),
  });
}

export const GET = handle;
export const POST = handle;
