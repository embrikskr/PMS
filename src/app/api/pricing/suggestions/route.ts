import { NextResponse } from "next/server";
import { withOrg } from "@/lib/server/org-route";
import { pricingErrorResponse, str } from "@/lib/pricing/http";
import { listSuggestions, resolveUnitId } from "@/lib/pricing/service";

export const dynamic = "force-dynamic";

/** GET /api/pricing/suggestions?unitId=…|propertyId=… → ventende forslag. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  return withOrg({}, async ({ org, db }) => {
    try {
      const unitId = await resolveUnitId(db, org.organization.id, {
        unitId: str(url.searchParams.get("unitId")),
        propertyId: str(url.searchParams.get("propertyId")),
      });
      return NextResponse.json({ unitId, suggestions: await listSuggestions(db, org.organization.id, unitId) });
    } catch (err) {
      return pricingErrorResponse(err);
    }
  });
}
