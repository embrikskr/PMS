import { NextResponse } from "next/server";
import { withOrg } from "@/lib/server/org-route";
import { autopilotErrorResponse } from "@/lib/autopilot/http";
import { clearPropertyOverride, getAutopilotSettings, saveAutopilotSettings } from "@/lib/autopilot/service";
import { readJson, str } from "@/lib/pricing/http";

export const dynamic = "force-dynamic";

/** GET /api/autopilot/settings[?propertyId=…] → { org, property, effective } */
export async function GET(req: Request) {
  const propertyId = str(new URL(req.url).searchParams.get("propertyId"));
  return withOrg({ permission: "inbox.view" }, async ({ org, db }) => {
    try {
      return NextResponse.json(await getAutopilotSettings(db, org.organization.id, propertyId));
    } catch (err) {
      return autopilotErrorResponse(err);
    }
  });
}

/**
 * PUT /api/autopilot/settings { propertyId?, mode, minConfidence, replyDelayMinutes, quietHoursStart, quietHoursEnd, … }
 * Uten propertyId: organisasjonens standard. Med propertyId: overstyring for eiendommen.
 * { propertyId, inherit: true } fjerner overstyringen.
 */
export async function PUT(req: Request) {
  const body = await readJson(req);
  const propertyId = str(body.propertyId);
  return withOrg({ write: true }, async ({ org, db }) => {
    try {
      if (propertyId && body.inherit === true) {
        await clearPropertyOverride(db, org.organization.id, propertyId);
      } else {
        const { propertyId: _p, inherit: _i, ...settings } = body;
        void _p;
        void _i;
        await saveAutopilotSettings(db, org.organization.id, propertyId, settings, org.user.id);
      }
      return NextResponse.json(await getAutopilotSettings(db, org.organization.id, propertyId));
    } catch (err) {
      return autopilotErrorResponse(err);
    }
  });
}
