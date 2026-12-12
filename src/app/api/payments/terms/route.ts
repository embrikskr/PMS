import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { CANCELLATION_POLICIES, describePolicy, isPolicyId, type CancellationPolicyId } from "@/lib/payments/policies";
import { listCancellationPolicySettings, setCancellationPolicy } from "@/lib/payments/policy-store";
import { listDamageProtectionSettings, setDamageProtection, type ProtectionSettingInput } from "@/lib/payments/protection";
import { PaymentError } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import { isSupabaseConfigured } from "@/lib/supabase/env";

async function state(org: string) {
  const store = getPaymentStore();
  const [cancellation, protection, tax, account] = await Promise.all([
    listCancellationPolicySettings(org),
    listDamageProtectionSettings(org),
    store.getTaxSettings(org, null),
    store.getAccount(org),
  ]);
  return {
    cancellation,
    protection,
    policies: Object.values(CANCELLATION_POLICIES).map((p) => ({ id: p.id, name: p.name, lines: describePolicy(p, "nb") })),
    pricesIncludeVat: tax.pricesIncludeVat,
    stripeReady: account.stripeChargesEnabled,
  };
}

/** Avbestillingsregel og skadedekning: standard for organisasjonen og overstyring per eiendom. */
export async function GET() {
  try {
    return json(await state(await requireOrganizationId({ permission: "payments.view" })));
  } catch (err) {
    return handleError(err);
  }
}

/** I ekte modus må eiendommen tilhøre organisasjonen (sjekkes med brukerens egen sesjon, RLS). */
async function assertProperty(org: string, propertyId: string | null) {
  if (propertyId === null || !isSupabaseConfigured) return;
  const { createClient } = await import("@/lib/supabase/server");
  const { data } = await (await createClient()).from("properties").select("id").eq("organization_id", org).eq("id", propertyId).maybeSingle();
  if (!data) throw new PaymentError("Fant ikke eiendommen", 404);
}

/**
 * { cancellation?: { propertyId: string | null, policyId: string | null } }
 * { protection?:   { propertyId: string | null, setting: { mode, feeAmount, depositAmount, holdDaysBefore, releaseDaysAfter } | null } }
 * propertyId null = standard. policyId/setting null på en eiendom = følg standarden. Beløp i øre.
 */
export async function PUT(req: Request) {
  try {
    const org = await requireOrganizationId({ write: true, permission: "payments.manage" });
    const body = await readJson<{
      cancellation?: { propertyId: string | null; policyId: CancellationPolicyId | null };
      protection?: { propertyId: string | null; setting: ProtectionSettingInput | null };
    }>(req);
    if (body.cancellation) {
      const { propertyId = null, policyId } = body.cancellation;
      if (policyId !== null && !isPolicyId(policyId)) throw new PaymentError("Ukjent avbestillingsregel");
      await assertProperty(org, propertyId);
      await setCancellationPolicy(org, propertyId, policyId);
    }
    if (body.protection) {
      const { propertyId = null, setting } = body.protection;
      await assertProperty(org, propertyId);
      try {
        await setDamageProtection(org, propertyId, setting);
      } catch (err) {
        throw new PaymentError((err as Error).message);
      }
    }
    return json(await state(org));
  } catch (err) {
    return handleError(err);
  }
}
