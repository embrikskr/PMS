import { syncAllUnitCounts } from "@/lib/billing/subscriptions";
import { reportError } from "@/lib/observability";
import { stripeConfig } from "@/lib/payments/config";
import { redactFinishedIdChecks } from "@/lib/checkin/service";
import { processDepositHolds } from "@/lib/payments/deposits";
import { json } from "@/lib/payments/http";
import { expireAllStaleHolds } from "@/lib/payments/service";
import { isCronAuthorized } from "@/lib/server/cron";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daglig (gjerne hver time) jobb for betaling: Authorization: Bearer $CRON_SECRET.
 *  - frigir datoer for bookinger der betalingen ikke ble fullført i tide
 *  - legger, fornyer og frigir depositum-reservasjoner
 *  - sletter dokumentbilder fra ID-sjekken hos Stripe etter oppholdet
 *  - holder antall enheter på Start-abonnementet likt antall enheter i PMS-et
 * Hvert steg feiler for seg selv og varsles, så ett problem ikke stopper resten.
 */
async function run(req: Request) {
  if (!isCronAuthorized(req)) return json({ error: "Ikke tilgang" }, 401);
  const out: Record<string, unknown> = {};
  try {
    out.expired = await expireAllStaleHolds();
  } catch (err) {
    await reportError(err, { area: "cron", step: "payments.expire" });
    out.expired = "feilet";
  }
  try {
    out.deposits = await processDepositHolds();
  } catch (err) {
    await reportError(err, { area: "cron", step: "payments.deposits" });
    out.deposits = "feilet";
  }
  try {
    out.idRedacted = await redactFinishedIdChecks();
  } catch (err) {
    await reportError(err, { area: "cron", step: "checkin.redact" });
    out.idRedacted = "feilet";
  }
  if (stripeConfig().enabled) {
    try {
      out.units = await syncAllUnitCounts();
    } catch (err) {
      await reportError(err, { area: "billing", step: "cron.units" });
      out.units = "feilet";
    }
  }
  return json({ ok: true, ...out });
}

export const GET = run;
export const POST = run;
