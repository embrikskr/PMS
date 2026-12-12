import { ORG_ADMIN_ROLES, requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json } from "@/lib/payments/http";
import { createPortalSession } from "@/lib/billing/subscriptions";

export async function POST() {
  try {
    return json(await createPortalSession(await requireOrganizationId({ write: true, roles: ORG_ADMIN_ROLES })));
  } catch (err) {
    return handleError(err, "billing");
  }
}
