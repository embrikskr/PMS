import { NextResponse } from "next/server";
import { withOrg } from "@/lib/server/org-route";
import { pricingErrorResponse, readJson, str } from "@/lib/pricing/http";
import { getPricingSettings, resolveUnitId, savePricingSettings } from "@/lib/pricing/service";

export const dynamic = "force-dynamic";

/** GET /api/pricing/settings?unitId=… eller ?propertyId=… */
export async function GET(req: Request) {
  const url = new URL(req.url);
  return withOrg({}, async ({ org, db }) => {
    try {
      const unitId = await resolveUnitId(db, org.organization.id, {
        unitId: str(url.searchParams.get("unitId")),
        propertyId: str(url.searchParams.get("propertyId")),
      });
      return NextResponse.json({ unitId, settings: await getPricingSettings(db, org.organization.id, unitId) });
    } catch (err) {
      return pricingErrorResponse(err);
    }
  });
}

/** PUT /api/pricing/settings { unitId|propertyId, mode, useAi, minPrice, maxPrice, rules } */
export async function PUT(req: Request) {
  const body = await readJson(req);
  return withOrg({ write: true }, async ({ org, db }) => {
    try {
      const unitId = await resolveUnitId(db, org.organization.id, { unitId: str(body.unitId), propertyId: str(body.propertyId) });
      const { unitId: _u, propertyId: _p, ...settings } = body;
      void _u;
      void _p;
      const saved = await savePricingSettings(db, org.organization.id, unitId, settings, org.user.id);
      return NextResponse.json({ unitId, settings: saved });
    } catch (err) {
      return pricingErrorResponse(err);
    }
  });
}
