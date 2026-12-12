import { timingSafeEqual } from "node:crypto";
import { runCabinChecks } from "@/lib/cabin/service";
import { syncLockCodes } from "@/lib/locks/service";
import { DEMO_ORG_ID } from "@/lib/ops/source";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Drift i bakgrunnen, kalles av cron hvert 15. minutt med `Authorization: Bearer $CRON_SECRET`:
 * dørkoder for kommende bookinger, og (én gang i timen) brøyting, frostvakt og vedlager.
 * TODO(datalag): gå gjennom alle organisasjoner når getServiceRepo er på main.
 */
async function handle(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  const orgs = [DEMO_ORG_ID];
  const out = [];
  const hourly = new Date().getMinutes() < 15 || new URL(req.url).searchParams.get("alt") === "1";
  for (const orgId of orgs) {
    const locks = await syncLockCodes(orgId);
    const cabin = hourly ? await runCabinChecks(orgId) : [];
    out.push({ orgId, locks: { ...locks, failed: locks.failed.length }, cabinTasks: cabin.flatMap((c) => c.created).length });
  }
  return Response.json({ ok: true, results: out });
}

export const GET = handle;
export const POST = handle;
