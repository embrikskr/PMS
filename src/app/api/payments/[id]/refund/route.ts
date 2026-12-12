import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { PaymentError, refundPayment } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const org = await requireOrganizationId();
    const { id } = await params;
    const p = await getPaymentStore().getPayment(id);
    if (!p || p.organizationId !== org) throw new PaymentError("Fant ikke betalingen", 404);
    const { amount, reason } = await readJson<{ amount: number; reason?: string }>(req);
    return json(await refundPayment(id, amount, reason?.trim() || "Refusjon"));
  } catch (err) {
    return handleError(err);
  }
}
