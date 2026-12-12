import { handleError, json } from "@/lib/payments/http";
import { publicPayment } from "@/lib/payments/public";
import { getPaymentStore } from "@/lib/payments/store";

/** Offentlig: betalingssiden til gjesten bruker dette. Id-en er en uuid som ikke kan gjettes. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const p = await getPaymentStore().getPayment(id);
    if (!p) return json({ error: "Fant ikke betalingen" }, 404);
    return json(publicPayment(p));
  } catch (err) {
    return handleError(err);
  }
}
