/**
 * Konfigurasjon fra miljøvariabler. Ingen nøkler i koden. Mangler nøklene, kjører
 * leverandøren i demomodus slik at hele flyten kan testes lokalt uten kontoer.
 */
import { demoAuthAllowed } from "@/lib/demo-mode";
import { swishConfig } from "./swish";

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function stripeConfig() {
  const secretKey = process.env.STRIPE_SECRET_KEY ?? "";
  return {
    enabled: secretKey.length > 0,
    secretKey,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
    /** Egen hemmelighet for Connect-webhooken (hendelser fra tilkoblede kontoer). */
    connectWebhookSecret: process.env.STRIPE_CONNECT_WEBHOOK_SECRET ?? "",
    testMode: secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_"),
  };
}

export function vippsConfig() {
  const clientId = process.env.VIPPS_CLIENT_ID ?? "";
  const env = process.env.VIPPS_ENV === "production" ? "production" : "test";
  return {
    enabled: clientId.length > 0,
    env,
    baseUrl: env === "production" ? "https://api.vipps.no" : "https://apitest.vipps.no",
    clientId,
    clientSecret: process.env.VIPPS_CLIENT_SECRET ?? "",
    subscriptionKey: process.env.VIPPS_SUBSCRIPTION_KEY ?? "",
    /** Standard salgsenhet. Med partnernøkler overstyres den per vert (PaymentAccount.vippsMsn). */
    defaultMsn: process.env.VIPPS_MERCHANT_SERIAL_NUMBER ?? "",
    webhookSecret: process.env.VIPPS_WEBHOOK_SECRET ?? "",
    systemName: "northyhost",
    systemVersion: "0.1.0",
  };
}

export function isDemoMode(): boolean {
  return !stripeConfig().enabled && !vippsConfig().enabled && !swishConfig().enabled;
}

/**
 * Kan betalinger simuleres? Bare når ingen betalingsnøkler er satt OG demo er lov (lokalt, eller
 * uten Supabase). I ekte drift uten Stripe finnes det ingen betalingsmåte: gjesten får beskjed om
 * å kontakte verten i stedet for å sendes til en demobetaling som ikke virker.
 */
export function simulatedPaymentsAllowed(): boolean {
  return isDemoMode() && demoAuthAllowed();
}
