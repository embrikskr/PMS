import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json } from "@/lib/payments/http";
import { cancelPayment, PaymentError } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const org = await requireOrganizationId({ write: true, permission: "payments.manage" });
    const { id } = await params;
    const p = await getPaymentStore().getPayment(id);
    if (!p || p.organizationId !== org) throw new PaymentError("Fant ikke betalingen", 404);
    return json({ payment: await cancelPayment(id) });
  } catch (err) {
    return handleError(err);
  }
}
