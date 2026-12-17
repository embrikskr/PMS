import { handleCheckinError, json, readBody } from "@/lib/checkin/http";
import {
  acceptedContractText,
  CheckinError,
  checkinLink,
  checkinOverview,
  ensureCheckin,
  listRequirementSettings,
  markIdManual,
  setRequirements,
  type RequirementsInput,
} from "@/lib/checkin/service";
import { requireOrganizationId } from "@/lib/payments/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Krav per eiendom og status for kommende gjester. */
export async function GET() {
  try {
    const org = await requireOrganizationId({ permission: "payments.view" });
    const [settings, overview] = await Promise.all([listRequirementSettings(org), checkinOverview(org)]);
    return json({ settings, ...overview });
  } catch (err) {
    return handleCheckinError(err);
  }
}

/** I ekte modus må eiendommen tilhøre organisasjonen (sjekkes med brukerens egen sesjon, RLS). */
async function assertProperty(org: string, propertyId: string | null) {
  if (propertyId === null || !isSupabaseConfigured) return;
  const { createClient } = await import("@/lib/supabase/server");
  const { data } = await (await createClient()).from("properties").select("id").eq("organization_id", org).eq("id", propertyId).maybeSingle();
  if (!data) throw new CheckinError("Fant ikke eiendommen", 404);
}

/** { propertyId: string | null, setting: { requireId, requireContract, contractText } | null } */
export async function PUT(req: Request) {
  try {
    const org = await requireOrganizationId({ write: true, permission: "payments.manage" });
    const b = await readBody<{ propertyId?: string | null; setting: RequirementsInput | null }>(req);
    const propertyId = b.propertyId ?? null;
    await assertProperty(org, propertyId);
    await setRequirements(org, propertyId, b.setting);
    return json({ settings: await listRequirementSettings(org) });
  } catch (err) {
    return handleCheckinError(err);
  }
}

type Action = { action: "link"; bookingId: string } | { action: "manual"; bookingId: string; note?: string } | { action: "contract"; bookingId: string };

export async function POST(req: Request) {
  try {
    const org = await requireOrganizationId({ write: true, permission: "payments.manage" });
    const a = await readBody<Action>(req);
    if (a.action === "link") return json({ link: checkinLink(await ensureCheckin(org, a.bookingId)) });
    if (a.action === "manual") {
      await markIdManual(org, a.bookingId, a.note ?? "");
      return json({ ok: true });
    }
    if (a.action === "contract") {
      const doc = await acceptedContractText(org, a.bookingId);
      if (!doc) throw new CheckinError("Fant ikke den godtatte kontrakten", 404);
      return json(doc);
    }
    throw new CheckinError("Ukjent handling");
  } catch (err) {
    return handleCheckinError(err);
  }
}
