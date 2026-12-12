import { handleError, json } from "@/lib/payments/http";
import { publicPayment } from "@/lib/payments/public";
import { syncPayment } from "@/lib/payments/service";
import { PUBLIC_READ, rateLimited } from "@/lib/server/rate-limit";

/** Kvitteringssiden spør her etter retur fra Vipps/Stripe, i tilfelle webhooken ikke er kommet ennå. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimited(req, { bucket: "payment.sync", ...PUBLIC_READ });
  if (limited) return limited;
  try {
    const { id } = await params;
    return json(publicPayment(await syncPayment(id)));
  } catch (err) {
    return handleError(err);
  }
}
