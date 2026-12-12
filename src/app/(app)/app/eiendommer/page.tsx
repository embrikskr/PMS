import { PropertiesView } from "./PropertiesView";

export const dynamic = "force-dynamic";

/** Er kortbetaling klar? Brukes av «Kom i gang». undefined hvis vi ikke får sjekket. */
async function paymentsReady(): Promise<boolean | undefined> {
  try {
    const [{ requireOrgContext }, { getPaymentStore }] = await Promise.all([import("@/lib/payments/auth"), import("@/lib/payments/store")]);
    const ctx = await requireOrgContext();
    const account = await getPaymentStore().getAccount(ctx.organizationId);
    return Boolean(account?.stripeChargesEnabled);
  } catch {
    return undefined;
  }
}

export default async function Page() {
  return <PropertiesView paymentsReady={await paymentsReady()} />;
}
