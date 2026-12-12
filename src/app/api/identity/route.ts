import { features } from "@/lib/features";
import { requireOrganizationId } from "@/lib/payments/auth";
import { body, handleOpsError, json } from "@/lib/ops/http";
import { IdentityError, markManual, requestVerification, updateIdSettings, verificationLink, verificationOverview } from "@/lib/identity/service";

export const runtime = "nodejs";

export async function GET() {
  if (!features.idCheck) return Response.json({ error: "ID-sjekk er slått av" }, { status: 404 });
  try {
    return json(await verificationOverview(await requireOrganizationId({ write: true })));
  } catch (err) {
    return handleOpsError(err);
  }
}

type Action =
  | { action: "request"; bookingId: string }
  | { action: "manual"; id: string; note: string }
  | { action: "settings"; requireBeforeCode?: boolean; minAge?: number };

export async function POST(req: Request) {
  if (!features.idCheck) return Response.json({ error: "ID-sjekk er slått av" }, { status: 404 });
  try {
    const orgId = await requireOrganizationId({ write: true });
    const a = await body<Action>(req);
    if (a.action === "request") {
      const v = await requestVerification(orgId, a.bookingId);
      return json({ id: v.id, status: v.status, link: verificationLink(v) });
    }
    if (a.action === "manual") return json(await markManual(orgId, a.id, a.note ?? ""));
    if (a.action === "settings") return json(await updateIdSettings(orgId, { requireBeforeCode: a.requireBeforeCode, minAge: a.minAge }));
    throw new IdentityError("Ukjent handling");
  } catch (err) {
    return handleOpsError(err);
  }
}
