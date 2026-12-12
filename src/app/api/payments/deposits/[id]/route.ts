import { requireOrganizationId } from "@/lib/payments/auth";
import { captureDepositHold, placeDepositHold, releaseDepositHold } from "@/lib/payments/deposits";
import { handleError, json, readJson } from "@/lib/payments/http";
import { PaymentError } from "@/lib/payments/service";

/** { action: "place" | "release" | "capture", amount?: øre, reason?: string } */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const org = await requireOrganizationId({ write: true, permission: "payments.manage" });
    const { id } = await params;
    const body = await readJson<{ action?: string; amount?: number; reason?: string }>(req);
    if (body.action === "place") return json({ hold: await placeDepositHold(id, org) });
    if (body.action === "release") return json({ hold: await releaseDepositHold(id, org) });
    if (body.action === "capture") return json({ hold: await captureDepositHold(id, Number(body.amount), String(body.reason ?? ""), org) });
    throw new PaymentError("Ukjent handling");
  } catch (err) {
    return handleError(err);
  }
}
