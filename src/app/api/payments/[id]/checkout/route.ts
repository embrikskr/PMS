import { handleError, json, readJson } from "@/lib/payments/http";
import { PaymentError, startCheckout } from "@/lib/payments/service";
import { PUBLIC_ACTION, rateLimited } from "@/lib/server/rate-limit";

/** Gjesten velger Vipps, Swish eller kort; svaret er URL-en gjesten sendes videre til. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimited(req, { bucket: "payment.checkout", ...PUBLIC_ACTION });
  if (limited) return limited;
  try {
    const { id } = await params;
    const { method } = await readJson<{ method: string }>(req);
    if (method !== "vipps" && method !== "stripe" && method !== "swish") throw new PaymentError("Ukjent betalingsmåte");
    return json(await startCheckout(id, method));
  } catch (err) {
    return handleError(err);
  }
}
