import { ORG_ADMIN_ROLES, requireOrganizationId } from "@/lib/payments/auth";
import { createConnectDashboardLink, createConnectOnboardingLink } from "@/lib/payments/connect";
import { handleError, json, readJson } from "@/lib/payments/http";

/** Starter eller fortsetter Stripe Connect-oppsett for verten, eller åpner Stripe Express-dashbordet. */
export async function POST(req: Request) {
  try {
    const org = await requireOrganizationId({ write: true, roles: ORG_ADMIN_ROLES });
    const { action } = await readJson<{ action?: "onboard" | "dashboard" }>(req).catch(() => ({ action: "onboard" as const }));
    return json(action === "dashboard" ? await createConnectDashboardLink(org) : await createConnectOnboardingLink(org));
  } catch (err) {
    return handleError(err, "billing");
  }
}
