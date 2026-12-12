import { ORG_ADMIN_ROLES, requireOrgContext } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { getPaymentStore } from "@/lib/payments/store";
import { startSubscriptionCheckout } from "@/lib/billing/subscriptions";
import type { PlanId } from "@/lib/billing/plans";

/**
 * Starter Start-abonnementet (Stripe Checkout) eller oppdaterer antall enheter. Antallet hentes
 * fra PMS-et på serveren; `units` fra klienten brukes bare i demo, der det ikke finnes en database.
 */
export async function POST(req: Request) {
  try {
    const ctx = await requireOrgContext({ write: true, roles: ORG_ADMIN_ROLES });
    const body = await readJson<{ plan: PlanId; units?: number }>(req);
    const counted = await getPaymentStore().countUnits(ctx.organizationId);
    return json(
      await startSubscriptionCheckout({
        organizationId: ctx.organizationId,
        planId: body.plan,
        interval: "month",
        units: counted ?? Number(body.units ?? 1),
        email: ctx.email ?? undefined,
        orgName: ctx.orgName ?? undefined,
      }),
    );
  } catch (err) {
    return handleError(err, "billing");
  }
}
