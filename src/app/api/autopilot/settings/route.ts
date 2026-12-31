import { NextResponse } from "next/server";
import { jsonError, withOrg } from "@/lib/server/org-route";
import { autopilotErrorResponse } from "@/lib/autopilot/http";
import { levelsFor, loadLevels, saveLevels, type OrgLevels } from "@/lib/autopilot/levels";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import { readJson, str } from "@/lib/pricing/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

/** Hvor mange eiendommer som kan få samme nivåer i én forespørsel. */
const MAX_PROPERTIES = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const view = (l: OrgLevels, propertyId: string | null, canEdit: boolean) => ({
  org: l.org,
  property: (propertyId && l.properties[propertyId]) || null,
  effective: levelsFor(l, propertyId),
  properties: l.properties,
  canEdit,
});

/** GET /api/autopilot/settings[?propertyId=…] → { org, property, effective, properties, canEdit } */
export async function GET(req: Request) {
  const propertyId = str(new URL(req.url).searchParams.get("propertyId"));
  if (!isSupabaseConfigured) return NextResponse.json(view(await loadLevels(DEMO_ORG_ID), propertyId, true));
  return withOrg({ permission: "inbox.view" }, async ({ org, db, canManage }) => {
    try {
      return NextResponse.json(view(await loadLevels(org.organization.id, db), propertyId, canManage));
    } catch (err) {
      return autopilotErrorResponse(err);
    }
  });
}

/**
 * PUT /api/autopilot/settings { propertyId? | propertyIds?, mode, topics, cleaning, quietHoursStart, … }
 * Uten eiendom: organisasjonens standard. Med eiendom(mer): egne nivåer for dem.
 * { propertyId(s), inherit: true } fjerner de egne nivåene. Felt som ikke er med, endres ikke.
 */
export async function PUT(req: Request) {
  const { propertyId, propertyIds, inherit, ...input } = await readJson(req);
  const one = str(propertyId);
  const ids = [...new Set(Array.isArray(propertyIds) ? propertyIds.filter((x): x is string => typeof x === "string") : one ? [one] : [])];
  // Egne nivåer uten eiendom skal aldri tolkes som «endre standarden for alle».
  if ((Array.isArray(propertyIds) || inherit) && ids.length === 0) return jsonError(400, "Velg minst én eiendom.", "invalid_input");
  if (ids.length > MAX_PROPERTIES || (isSupabaseConfigured && ids.some((id) => !UUID.test(id)))) return jsonError(400, "Ugyldig eiendom.", "invalid_input");
  const save = { propertyIds: ids, inherit: inherit === true, input };
  if (!isSupabaseConfigured) {
    try {
      return NextResponse.json(view(await saveLevels(DEMO_ORG_ID, save), one, true));
    } catch (err) {
      return autopilotErrorResponse(err);
    }
  }
  return withOrg({ write: true }, async ({ org, db }) => {
    try {
      return NextResponse.json(view(await saveLevels(org.organization.id, { ...save, userId: org.user.id }, db), one, true));
    } catch (err) {
      return autopilotErrorResponse(err);
    }
  });
}
