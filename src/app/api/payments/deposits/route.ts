import { requireOrganizationId } from "@/lib/payments/auth";
import { simulatedPaymentsAllowed } from "@/lib/payments/config";
import { handleError, json } from "@/lib/payments/http";
import { getPaymentStore } from "@/lib/payments/store";

/** Depositum-reservasjoner for organisasjonen (ekte tilstand; i demo fra minnet). */
export async function GET() {
  try {
    const org = await requireOrganizationId({ permission: "payments.view" });
    const holds = await getPaymentStore().listDepositHolds(org);
    // Stripe-id-er trengs ikke i nettleseren.
    return json({
      demo: simulatedPaymentsAllowed(),
      holds: holds.map((h) => ({ ...h, stripeCustomerId: undefined, stripePaymentMethodId: undefined, stripePaymentIntentId: undefined })),
    });
  } catch (err) {
    return handleError(err);
  }
}
