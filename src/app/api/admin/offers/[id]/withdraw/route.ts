import { requirePlatformAdmin } from "@/lib/billing/admin";
import { withdrawOffer } from "@/lib/billing/offers";
import { handleError, json } from "@/lib/payments/http";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePlatformAdmin(req);
    const { id } = await params;
    return json({ offer: await withdrawOffer(id) });
  } catch (err) {
    return handleError(err, "billing");
  }
}
