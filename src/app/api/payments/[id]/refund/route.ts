import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { describePolicy } from "@/lib/payments/policies";
import { PaymentError, previewPolicyRefund, refundForCancellation, refundPayment } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";

async function load(id: string, write: boolean) {
  // Betalingsdata er for ledere: lesing krever payments.view, refusjon payments.manage.
  const org = await requireOrganizationId(write ? { write: true, permission: "payments.manage" } : { permission: "payments.view" });
  const p = await getPaymentStore().getPayment(id);
  if (!p || p.organizationId !== org) throw new PaymentError("Fant ikke betalingen", 404);
  return p;
}

/** Hva avbestillingsregelen gir for denne betalingen i dag (forhåndsvisning i refusjonsdialogen). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const p = await load((await params).id, false);
    const r = await previewPolicyRefund(p);
    return json({
      policy: { id: r.policy.id, name: r.policy.name, lines: describePolicy(r.policy, "nb") },
      daysBefore: r.daysBefore,
      pct: r.pct,
      policyAmount: r.amount,
      nonRefundable: r.nonRefundable,
      maxRefundable: r.maxRefundable,
      currency: p.currency,
    });
  } catch (err) {
    return handleError(err);
  }
}

/**
 * Refusjon. Beløpet regnes ut på serveren:
 *   { cancellation: true, reason? }          → det avbestillingsregelen gir (avlyser også depositum)
 *   { overrideAmount, reason }               → verten har eksplisitt valgt et beløp i øre
 * Et beløp fra klienten brukes bare når det står i `overrideAmount`.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const p = await load((await params).id, true);
    const body = await readJson<{ cancellation?: boolean; overrideAmount?: number | null; reason?: string }>(req);
    const override = body.overrideAmount == null ? null : Number(body.overrideAmount);
    if (override !== null && (!Number.isInteger(override) || override < 0)) throw new PaymentError("Ugyldig beløp");
    if (body.cancellation) return json(await refundForCancellation(p.id, { reason: body.reason, overrideAmount: override }));
    if (override === null || override <= 0) throw new PaymentError("Oppgi beløpet som skal refunderes");
    return json(await refundPayment(p.id, override, body.reason?.trim() || "Refusjon"));
  } catch (err) {
    return handleError(err);
  }
}
