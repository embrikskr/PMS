import { handleError, json } from "@/lib/payments/http";
import { publicPayment } from "@/lib/payments/public";
import { syncPayment } from "@/lib/payments/service";

/** Kvitteringssiden spør her etter retur fra Vipps/Stripe, i tilfelle webhooken ikke er kommet ennå. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return json(publicPayment(await syncPayment(id)));
  } catch (err) {
    return handleError(err);
  }
}
