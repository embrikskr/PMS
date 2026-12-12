import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { startSubscriptionCheckout } from "@/lib/billing/subscriptions";
import type { BillingInterval, PlanId } from "@/lib/billing/plans";

export async function POST(req: Request) {
  try {
    const organizationId = await requireOrganizationId();
    const body = await readJson<{ plan: PlanId; interval?: BillingInterval; units?: number; email?: string }>(req);
    return json(
      await startSubscriptionCheckout({
        organizationId,
        planId: body.plan,
        interval: body.interval === "year" ? "year" : "month",
        units: Number(body.units ?? 1),
        email: body.email,
      }),
    );
  } catch (err) {
    return handleError(err);
  }
}
