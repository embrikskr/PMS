import { reportError } from "@/lib/observability";
import { timingSafeEqual } from "node:crypto";
import { json } from "@/lib/payments/http";
import { syncPayment } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import { swishCallbackIdentifier, swishConfig } from "@/lib/payments/swish";

export const runtime = "nodejs";

/**
 * Callback fra Swish (betaling eller refusjon). Swish signerer ikke callbacks, så vi stoler ikke
 * på innholdet: vi sjekker callbackIdentifier og henter status på nytt fra Swish med mTLS.
 */
export async function POST(req: Request) {
  const cfg = swishConfig();
  if (!cfg.enabled) return json({ error: "Swish er ikke konfigurert" }, 503);
  let body: { id?: string; originalPaymentReference?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Ugyldig JSON" }, 400);
  }
  if (!body.id || !/^[0-9A-F]{32}$/i.test(body.id)) return json({ received: true });
  const payment = await getPaymentStore().findPaymentByProviderReference(body.id.toUpperCase());
  if (!payment) return json({ received: true }); // f.eks. refusjons-callback; refusjonen er allerede registrert
  if (cfg.callbackSecret) {
    const got = Buffer.from(req.headers.get("callbackidentifier") ?? "");
    const want = Buffer.from(swishCallbackIdentifier(body.id.toUpperCase(), cfg.callbackSecret));
    if (got.length !== want.length || !timingSafeEqual(got, want)) return json({ error: "Ugyldig callback" }, 401);
  }
  try {
    const p = await syncPayment(payment.id);
    return json({ received: true, status: p.status });
  } catch (err) {
    await reportError(err, { area: "payments", step: "swish-callback" });
    return json({ error: "Behandling feilet" }, 500);
  }
}
