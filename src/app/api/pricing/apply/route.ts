import { NextResponse } from "next/server";
import { jsonError, withOrg } from "@/lib/server/org-route";
import { datesParam, pricingErrorResponse, readJson, str } from "@/lib/pricing/http";
import { applySuggestions, resolveUnitId } from "@/lib/pricing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** POST /api/pricing/apply { unitId|propertyId, dates: ["YYYY-MM-DD", …] | "all" } – skriver ventende forslag til kalenderen og pusher til kanalene. */
export async function POST(req: Request) {
  const body = await readJson(req);
  const dates = datesParam(body.dates ?? "all");
  if (!dates) return jsonError(400, "Ugyldige datoer.", "invalid_input");
  return withOrg({ write: true }, async ({ org, db }) => {
    try {
      const unitId = await resolveUnitId(db, org.organization.id, { unitId: str(body.unitId), propertyId: str(body.propertyId) });
      const result = await applySuggestions(db, { orgId: org.organization.id, unitId, dates, userId: org.user.id });
      return NextResponse.json({ unitId, ...(result ?? { ok: true }) });
    } catch (err) {
      return pricingErrorResponse(err);
    }
  });
}
