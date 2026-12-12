import { NextResponse } from "next/server";
import { BillingError } from "@/lib/billing/subscriptions";
import { reportError } from "@/lib/observability";
import { UnauthorizedError } from "./auth";
import { DepositError } from "./deposits";
import { PaymentError } from "./service";
import { VippsError } from "./vipps";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/** Gjør kjente feil om til pene svar, og logger resten uten å lekke detaljer. */
export function handleError(err: unknown, area: "payments" | "billing" = "payments") {
  if (err instanceof DepositError) return json({ error: err.message }, err.status);
  if (err instanceof PaymentError || err instanceof BillingError || err instanceof UnauthorizedError) {
    return json({ error: err.message }, err.status);
  }
  if (err instanceof VippsError) {
    void reportError(err, { area, provider: "vipps", status: err.status });
    return json({ error: "Vipps MobilePay svarte med en feil. Prøv igjen, eller betal med kort." }, 502);
  }
  const e = err as { type?: string; message?: string };
  if (e?.type?.startsWith?.("Stripe")) {
    void reportError(err, { area, provider: "stripe", stripeType: e.type });
    return json({ error: "Kortbetalingen kunne ikke startes. Prøv igjen om litt." }, 502);
  }
  void reportError(err, { area });
  return json({ error: "Noe gikk galt" }, 500);
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new PaymentError("Ugyldig JSON");
  }
}
