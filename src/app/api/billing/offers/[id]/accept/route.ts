import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json } from "@/lib/payments/http";
import { acceptOffer } from "@/lib/billing/offers";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const org = await requireOrganizationId();
    const { id } = await params;
    return json(await acceptOffer(org, id));
  } catch (err) {
    return handleError(err);
  }
}
