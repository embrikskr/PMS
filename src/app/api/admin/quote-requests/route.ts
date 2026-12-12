import { requirePlatformAdmin } from "@/lib/billing/admin";
import { handleError, json } from "@/lib/payments/http";
import { getPaymentStore } from "@/lib/payments/store";

export async function GET(req: Request) {
  try {
    await requirePlatformAdmin(req);
    return json({ requests: await getPaymentStore().listQuoteRequests() });
  } catch (err) {
    return handleError(err, "billing");
  }
}
