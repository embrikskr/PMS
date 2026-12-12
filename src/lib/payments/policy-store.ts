import "server-only";
import { CANCELLATION_POLICIES, DEFAULT_POLICY_ID, type CancellationPolicy } from "./policies";

/**
 * Hvilken avbestillingsregel som gjelder for en eiendom (eller organisasjonens standard når
 * propertyId er tom). FORELØPIG: returnerer alltid standardregelen. Betalingsagenten bytter ut
 * innmaten med ekte lagring (database / minne) uten å endre signaturen.
 */
export async function getCancellationPolicy(_orgId: string, _propertyId?: string | null): Promise<CancellationPolicy> {
  return CANCELLATION_POLICIES[DEFAULT_POLICY_ID];
}
