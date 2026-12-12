import { requireOrgContext, requireOrganizationId } from "@/lib/payments/auth";
import { isGuestLang } from "@/lib/guest-lang";
import { handleError, json, readJson } from "@/lib/payments/http";
import { describePolicy } from "@/lib/payments/policies";
import { getCancellationPolicy } from "@/lib/payments/policy-store";
import { policyForPayment } from "@/lib/payments/refunds";
import { PaymentError, previewPolicyRefund, refundForCancellation } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";

async function paymentsFor(org: string, bookingId: string) {
  return (await getPaymentStore().listPayments(org)).filter((p) => p.bookingId === bookingId && p.capturedAmount - p.refundedAmount > 0);
}

/**
 * Avbestillingsdialogen i bookingdetaljen: regelen som gjelder for bookingen (lagret på betalingen
 * ved kjøp, ellers gjeldende regel for eiendommen) og hva den gir i refusjon i dag.
 * `payment` er null når bookingen ikke er betalt gjennom systemet, og for roller uten innsyn i
 * betalinger (personale ser regelen, ikke beløpene). `canRefund` sier om innlogget bruker selv kan
 * refundere (samme krav som POST), så dialogen kan skille «ikke betalt med kort» fra «mangler tilgang».
 * `?lang=` er dashbordets språk for regellinjene (nb når gjestetekstene ikke finnes på språket).
 */
export async function GET(req: Request) {
  try {
    const ctx = await requireOrgContext({ permission: "bookings.view" });
    const org = ctx.organizationId;
    const q = new URL(req.url).searchParams;
    const bookingId = q.get("bookingId");
    const propertyId = q.get("propertyId");
    const lang = q.get("lang");
    const canRefund = await requireOrgContext({ write: true, permission: "payments.manage" }).then(() => true, () => false);
    const current = await getCancellationPolicy(org, propertyId);
    const payments = bookingId && ctx.canManage ? await paymentsFor(org, bookingId) : [];
    const p = payments[0] ?? null;
    const policy = p ? policyForPayment(p, current) : current;
    const preview = p ? await previewPolicyRefund(p) : null;
    return json({
      policy: { id: policy.id, name: policy.name, tiers: policy.tiers, lines: describePolicy(policy, isGuestLang(lang) ? lang : "nb") },
      canRefund,
      payment: p && preview
        ? {
            id: p.id,
            currency: p.currency,
            captured: p.capturedAmount,
            refunded: p.refundedAmount,
            daysBefore: preview.daysBefore,
            pct: preview.pct,
            policyAmount: preview.amount,
            nonRefundable: preview.nonRefundable,
            maxRefundable: preview.maxRefundable,
            more: payments.length - 1,
          }
        : null,
    });
  } catch (err) {
    return handleError(err);
  }
}

/** Refunderer etter regelen for en booking. `overrideAmount` (øre) er vertens eksplisitte valg av et annet beløp. */
export async function POST(req: Request) {
  try {
    const org = await requireOrganizationId({ write: true, permission: "payments.manage" });
    const body = await readJson<{ bookingId?: string; reason?: string; overrideAmount?: number | null }>(req);
    if (!body.bookingId) throw new PaymentError("bookingId mangler");
    const payments = await paymentsFor(org, body.bookingId);
    if (payments.length === 0) return json({ refunded: 0, payments: 0 });
    const override = body.overrideAmount == null ? null : Number(body.overrideAmount);
    if (override !== null && payments.length > 1) throw new PaymentError("Bookingen har flere betalinger. Refunder et eget beløp under Betalinger.", 409);
    let refunded = 0;
    for (const p of payments) {
      const res = await refundForCancellation(p.id, { reason: body.reason, overrideAmount: override });
      refunded += res.amount;
    }
    return json({ refunded, payments: payments.length, currency: payments[0].currency });
  } catch (err) {
    return handleError(err);
  }
}
