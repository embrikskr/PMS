#!/usr/bin/env node
/**
 * Registrerer Northyhost-webhooken hos Vipps MobilePay (testmiljø som standard) og skriver ut
 * hemmeligheten som skal i VIPPS_WEBHOOK_SECRET.
 *
 *   node --env-file=.env.local scripts/vipps-webhooks.mjs https://<din-url>/api/webhooks/vipps
 */
const url = process.argv[2];
if (!url?.startsWith("https://")) {
  console.error("Bruk: node scripts/vipps-webhooks.mjs https://.../api/webhooks/vipps");
  process.exit(1);
}
const base = process.env.VIPPS_ENV === "production" ? "https://api.vipps.no" : "https://apitest.vipps.no";
const msn = process.env.VIPPS_MERCHANT_SERIAL_NUMBER;
const common = {
  "Ocp-Apim-Subscription-Key": process.env.VIPPS_SUBSCRIPTION_KEY,
  "Merchant-Serial-Number": msn,
};
const tokenRes = await fetch(`${base}/accesstoken/get`, {
  method: "POST",
  headers: { client_id: process.env.VIPPS_CLIENT_ID, client_secret: process.env.VIPPS_CLIENT_SECRET, ...common },
});
if (!tokenRes.ok) {
  console.error("Token feilet", tokenRes.status, await tokenRes.text());
  process.exit(1);
}
const { access_token } = await tokenRes.json();
const res = await fetch(`${base}/webhooks/v1/webhooks`, {
  method: "POST",
  headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json", ...common },
  body: JSON.stringify({
    url,
    events: [
      "epayments.payment.authorized.v1",
      "epayments.payment.captured.v1",
      "epayments.payment.cancelled.v1",
      "epayments.payment.refunded.v1",
      "epayments.payment.aborted.v1",
      "epayments.payment.expired.v1",
      "epayments.payment.terminated.v1",
    ],
  }),
});
const body = await res.json();
if (!res.ok) {
  console.error("Registrering feilet", res.status, body);
  process.exit(1);
}
console.log(`Webhook ${body.id} registrert for ${url}`);
console.log(`VIPPS_WEBHOOK_SECRET=${body.secret}`);
