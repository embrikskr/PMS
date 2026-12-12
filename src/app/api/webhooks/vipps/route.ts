import { reportError } from "@/lib/observability";
import { vippsConfig } from "@/lib/payments/config";
import { json } from "@/lib/payments/http";
import { verifyVippsWebhook, type VippsWebhookEvent } from "@/lib/payments/vipps";
import { handleVippsEvent } from "@/lib/payments/webhooks";

export const runtime = "nodejs";

/** Webhook fra Vipps MobilePay (Webhooks API v1). Registreres med scripts/vipps-webhooks.mjs. */
export async function POST(req: Request) {
  const cfg = vippsConfig();
  if (!cfg.enabled) return json({ error: "Vipps er ikke konfigurert" }, 503);
  const body = await req.text();
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const check = verifyVippsWebhook({
    secret: cfg.webhookSecret,
    method: "POST",
    pathAndQuery: url.pathname + url.search,
    host,
    body,
    headers: {
      date: req.headers.get("x-ms-date"),
      contentSha256: req.headers.get("x-ms-content-sha256"),
      authorization: req.headers.get("authorization"),
    },
  });
  if (!check.ok) {
    console.warn("[vipps-webhook] avvist:", check.reason);
    return json({ error: "Ugyldig signatur" }, 401);
  }
  try {
    const result = await handleVippsEvent(JSON.parse(body) as VippsWebhookEvent);
    return json({ received: true, ...result });
  } catch (err) {
    await reportError(err, { area: "payments", step: "vipps-webhook" });
    return json({ error: "Behandling feilet" }, 500);
  }
}
