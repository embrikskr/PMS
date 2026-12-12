import { NextResponse } from "next/server";
import { getAiCaller } from "@/lib/ai/auth";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { jsonError, withOrg } from "@/lib/server/org-route";
import { pricingErrorResponse, readJson, str } from "@/lib/pricing/http";
import { resolveUnitId, runPricing } from "@/lib/pricing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** POST /api/pricing/run { unitId|propertyId, days?, useAi? } → forslag (lagres som ventende). */
export async function POST(req: Request) {
  const body = await readJson(req);
  return withOrg({ write: true }, async ({ org, db }) => {
    const limit = checkRateLimit(`pricing:${org.user.id}`);
    if (!limit.ok) return jsonError(429, "For mange prisberegninger. Prøv igjen om litt.", "rate_limited");
    try {
      const unitId = await resolveUnitId(db, org.organization.id, { unitId: str(body.unitId), propertyId: str(body.propertyId) });
      const run = await runPricing(db, {
        orgId: org.organization.id,
        unitId,
        days: typeof body.days === "number" ? body.days : undefined,
        useAi: typeof body.useAi === "boolean" ? body.useAi : undefined,
        caller: await getAiCaller(req),
        signal: req.signal,
      });
      return NextResponse.json(run);
    } catch (err) {
      return pricingErrorResponse(err);
    }
  });
}
