import { ORG_ADMIN_ROLES, requireOrgContext } from "@/lib/payments/auth";
import { handleError, json } from "@/lib/payments/http";
import { acceptOffer } from "@/lib/billing/offers";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireOrgContext({ write: true, roles: ORG_ADMIN_ROLES });
    const { id } = await params;
    return json(await acceptOffer(ctx.organizationId, id, ctx.email ?? undefined));
  } catch (err) {
    return handleError(err, "billing");
  }
}
