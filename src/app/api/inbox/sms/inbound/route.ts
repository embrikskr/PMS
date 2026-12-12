import { handleInboundSms, readInboxConfig } from "@/lib/inbox/service";
import { createInboxDeps } from "@/lib/inbox/server";
import { verifyTwilioSignature } from "@/lib/inbox/transports/sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

/** Twilio inbound SMS-webhook (POST, form-urlencoded). */
export async function POST(req: Request) {
  const cfg = readInboxConfig();
  if (!cfg.twilio || !cfg.publicUrl) return new Response("SMS er ikke satt opp", { status: 404 });

  const form = await req.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => {
    if (typeof v === "string") params[k] = v;
  });
  const url = new URL(new URL(req.url).pathname + new URL(req.url).search, cfg.publicUrl).toString();
  if (!verifyTwilioSignature(cfg.twilio.authToken, url, params, req.headers.get("x-twilio-signature"))) {
    return new Response("Ugyldig signatur", { status: 403 });
  }
  await handleInboundSms(createInboxDeps(), params);
  return new Response(EMPTY_TWIML, { headers: { "content-type": "text/xml" } });
}
