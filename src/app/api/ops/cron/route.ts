import { runCabinChecks } from "@/lib/cabin/service";
import { syncLockCodes } from "@/lib/locks/service";
import { reportError } from "@/lib/observability";
import { listOrgIds } from "@/lib/ops/auth";
import { isCronAuthorized } from "@/lib/server/cron";
import { runCleanerCron } from "@/lib/staff/notify";
import { applyTemplates, runMaintenance } from "@/lib/staff/routines";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Drift i bakgrunnen. Kalles av cron hvert 15. minutt med `Authorization: Bearer $CRON_SECRET`.
 * Per organisasjon:
 *  - vaskere: fast vasker på nye oppgaver, e-post om nye/endrede/avlyste oppgaver de neste 48 timene,
 *    og kveldsoppsummering (første kjøring etter kl. 18 norsk tid). Trygt å kjøre ofte: ingenting sendes to ganger.
 *  - dørkoder for kommende bookinger
 *  - én gang i timen (eller med ?alt=1): brøyting, frostvakt og vedlager, fast vedlikehold
 *    (pipe, filter, røykvarslere) og sjekklistemaler på nye oppgaver
 * Én organisasjon som feiler stopper ikke de andre.
 */
async function handle(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  const hourly = new Date().getMinutes() < 15 || new URL(req.url).searchParams.get("alt") === "1";
  const out = [];
  let orgs: string[];
  try {
    orgs = await listOrgIds();
  } catch (err) {
    await reportError(err, { area: "cron" });
    return Response.json({ error: "Kunne ikke hente organisasjoner" }, { status: 500 });
  }
  for (const orgId of orgs) {
    const row: Record<string, unknown> = { orgId };
    try {
      row.cleaners = await runCleanerCron(orgId);
    } catch (err) {
      row.cleanersError = true;
      await reportError(err, { area: "cron" });
    }
    try {
      const locks = await syncLockCodes(orgId);
      row.locks = { ...locks, failed: locks.failed.length };
    } catch (err) {
      row.locksError = true;
      await reportError(err, { area: "locks" });
    }
    if (hourly) {
      try {
        row.cabinTasks = (await runCabinChecks(orgId)).flatMap((c) => c.created).length;
      } catch (err) {
        row.cabinError = true;
        await reportError(err, { area: "cron" });
      }
      try {
        row.maintenance = (await runMaintenance(orgId)).length;
        row.checklists = await applyTemplates(orgId);
      } catch (err) {
        row.routinesError = true;
        await reportError(err, { area: "cron" });
      }
    }
    out.push(row);
  }
  return Response.json({ ok: true, results: out });
}

export const GET = handle;
export const POST = handle;
