import "server-only";
import { CANCELLATION_POLICIES, DEFAULT_POLICY_ID, isPolicyId, type CancellationPolicy, type CancellationPolicyId } from "./policies";
import { getPaymentStore } from "./store";

/**
 * Hvilken avbestillingsregel som gjelder for en eiendom: eiendommens egen regel hvis verten har
 * satt en, ellers organisasjonens standard, ellers «Moderat». Lagres i
 * cancellation_policy_settings (Supabase) eller i minnet i demo.
 */
export async function getCancellationPolicy(orgId: string, propertyId?: string | null): Promise<CancellationPolicy> {
  const rows = await getPaymentStore().listPolicySettings(orgId);
  const own = propertyId ? rows.find((r) => r.propertyId === propertyId) : undefined;
  const id = own?.policyId ?? rows.find((r) => r.propertyId === null)?.policyId ?? DEFAULT_POLICY_ID;
  return CANCELLATION_POLICIES[id] ?? CANCELLATION_POLICIES[DEFAULT_POLICY_ID];
}

/**
 * Setter regelen. propertyId null = organisasjonens standard. policyId null på en eiendom fjerner
 * overstyringen (eiendommen følger standarden).
 */
export async function setCancellationPolicy(orgId: string, propertyId: string | null, policyId: CancellationPolicyId | null): Promise<void> {
  if (policyId !== null && !isPolicyId(policyId)) throw new Error("Ukjent avbestillingsregel");
  if (propertyId === null && policyId === null) policyId = DEFAULT_POLICY_ID;
  await getPaymentStore().savePolicySetting(orgId, propertyId, policyId);
}

/** Standardregelen og overstyringer per eiendom, til innstillingssiden. */
export async function listCancellationPolicySettings(orgId: string): Promise<{ defaultId: CancellationPolicyId; overrides: Record<string, CancellationPolicyId> }> {
  const rows = await getPaymentStore().listPolicySettings(orgId);
  const overrides: Record<string, CancellationPolicyId> = {};
  for (const r of rows) if (r.propertyId) overrides[r.propertyId] = r.policyId;
  return { defaultId: rows.find((r) => r.propertyId === null)?.policyId ?? DEFAULT_POLICY_ID, overrides };
}
