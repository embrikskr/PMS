import { requireOrganizationId } from "@/lib/payments/auth";
import { appUrl } from "@/lib/payments/config";
import { handleError, json, readJson } from "@/lib/payments/http";
import { createPaymentRequest, PaymentError } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import type { CreatePaymentRequestInput } from "@/lib/payments/types";

export async function GET() {
  try {
    const org = await requireOrganizationId({ permission: "payments.view" });
    return json({ payments: await getPaymentStore().listPayments(org) });
  } catch (err) {
    return handleError(err);
  }
}

/** Verten oppretter en betalingslenke for et opphold. */
export async function POST(req: Request) {
  try {
    const organizationId = await requireOrganizationId({ write: true, permission: "payments.manage" });
    const body = await readJson<Omit<CreatePaymentRequestInput, "organizationId">>(req);
    if (!body.guest?.name) throw new PaymentError("Gjestens navn mangler");
    if (!body.stay?.checkIn || !body.stay?.checkOut) throw new PaymentError("Datoer mangler");
    if (!Array.isArray(body.lines) || body.lines.length === 0) throw new PaymentError("Ingen prislinjer");
    for (const l of body.lines) {
      if (!Number.isInteger(l.amount)) throw new PaymentError("Beløp må være heltall i øre");
    }
    const payment = await createPaymentRequest({ ...body, organizationId });
    return json({ payment, url: `${appUrl()}/betal/${payment.id}` }, 201);
  } catch (err) {
    return handleError(err);
  }
}
