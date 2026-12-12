/**
 * Vipps MobilePay ePayment API v1.
 * Dok: https://developer.vippsmobilepay.com/docs/APIs/epayment-api/
 * Flyt: opprett betaling (WEB_REDIRECT) → gjesten godkjenner i appen → AUTHORIZED-webhook →
 * vi henter status fra API-et (stoler ikke på webhook-innholdet alene) → capture.
 */
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { vippsConfig } from "./config";

type Cfg = ReturnType<typeof vippsConfig>;

export type VippsState = "CREATED" | "AUTHORIZED" | "ABORTED" | "EXPIRED" | "TERMINATED";

export interface VippsPayment {
  reference: string;
  state: VippsState;
  amount: { currency: string; value: number };
  aggregate: {
    authorizedAmount: { currency: string; value: number };
    cancelledAmount: { currency: string; value: number };
    capturedAmount: { currency: string; value: number };
    refundedAmount: { currency: string; value: number };
  };
  pspReference?: string;
  paymentMethod?: { type: string };
}

export interface VippsWebhookEvent {
  msn: string;
  reference: string;
  pspReference: string;
  name: "CREATED" | "AUTHORIZED" | "ABORTED" | "EXPIRED" | "CANCELLED" | "CAPTURED" | "REFUNDED" | "TERMINATED";
  amount: { currency: string; value: number };
  timestamp: string;
  idempotencyKey?: string | null;
  success: boolean;
}

const tokenCache = new Map<string, { token: string; expiresAt: number }>();

export class VippsError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
  }
}

export class VippsClient {
  constructor(
    private cfg: Cfg = vippsConfig(),
    private fetchImpl: typeof fetch = fetch,
  ) {}

  private systemHeaders(): Record<string, string> {
    return {
      "Vipps-System-Name": this.cfg.systemName,
      "Vipps-System-Version": this.cfg.systemVersion,
      "Vipps-System-Plugin-Name": "fjordly-pms",
      "Vipps-System-Plugin-Version": this.cfg.systemVersion,
    };
  }

  async accessToken(msn: string): Promise<string> {
    const key = `${this.cfg.clientId}:${msn}`;
    const cached = tokenCache.get(key);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
    const res = await this.fetchImpl(`${this.cfg.baseUrl}/accesstoken/get`, {
      method: "POST",
      headers: {
        client_id: this.cfg.clientId,
        client_secret: this.cfg.clientSecret,
        "Ocp-Apim-Subscription-Key": this.cfg.subscriptionKey,
        "Merchant-Serial-Number": msn,
        ...this.systemHeaders(),
      },
    });
    if (!res.ok) throw new VippsError("Vipps: kunne ikke hente tilgangstoken", res.status, await safeJson(res));
    const body = (await res.json()) as { access_token: string; expires_in: string | number };
    tokenCache.set(key, { token: body.access_token, expiresAt: Date.now() + Number(body.expires_in) * 1000 });
    return body.access_token;
  }

  private async request<T>(msn: string, method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const token = await this.accessToken(msn);
    const res = await this.fetchImpl(`${this.cfg.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Ocp-Apim-Subscription-Key": this.cfg.subscriptionKey,
        "Merchant-Serial-Number": msn,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        ...this.systemHeaders(),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) throw new VippsError(`Vipps ${method} ${path} feilet (${res.status})`, res.status, await safeJson(res));
    return (await res.json()) as T;
  }

  createPayment(
    msn: string,
    input: {
      reference: string;
      amount: number;
      currency: string;
      returnUrl: string;
      description: string;
      phoneNumber?: string;
    },
  ) {
    return this.request<{ redirectUrl: string; reference: string }>(
      msn,
      "POST",
      "/epayment/v1/payments",
      {
        amount: { currency: input.currency, value: input.amount },
        paymentMethod: { type: "WALLET" },
        ...(input.phoneNumber ? { customer: { phoneNumber: normalizePhone(input.phoneNumber) } } : {}),
        reference: input.reference,
        userFlow: "WEB_REDIRECT",
        returnUrl: input.returnUrl,
        paymentDescription: input.description.slice(0, 100),
      },
      `create-${input.reference}`,
    );
  }

  getPayment(msn: string, reference: string) {
    return this.request<VippsPayment>(msn, "GET", `/epayment/v1/payments/${encodeURIComponent(reference)}`);
  }

  capture(msn: string, reference: string, amount: number, currency: string, idempotencyKey: string = randomUUID()) {
    return this.request<VippsPayment>(
      msn,
      "POST",
      `/epayment/v1/payments/${encodeURIComponent(reference)}/capture`,
      { modificationAmount: { currency, value: amount } },
      idempotencyKey,
    );
  }

  refund(msn: string, reference: string, amount: number, currency: string, idempotencyKey: string = randomUUID()) {
    return this.request<VippsPayment>(
      msn,
      "POST",
      `/epayment/v1/payments/${encodeURIComponent(reference)}/refund`,
      { modificationAmount: { currency, value: amount } },
      idempotencyKey,
    );
  }

  cancel(msn: string, reference: string, idempotencyKey: string = randomUUID()) {
    return this.request<VippsPayment>(
      msn,
      "POST",
      `/epayment/v1/payments/${encodeURIComponent(reference)}/cancel`,
      {},
      idempotencyKey,
    );
  }

  /** Registrerer webhook for en salgsenhet. Svaret inneholder `secret` som må lagres som VIPPS_WEBHOOK_SECRET. */
  registerWebhook(msn: string, url: string) {
    return this.request<{ id: string; secret: string }>(msn, "POST", "/webhooks/v1/webhooks", {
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
    });
  }
}

async function safeJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/** Vipps vil ha MSISDN uten +, f.eks. 4791234567. */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 8) return `47${digits}`;
  return digits.replace(/^00/, "");
}

/** Vipps-referanse: 8–50 tegn, a-z, A-Z, 0-9 og bindestrek. */
export function vippsReference(paymentId: string, attempt = 1): string {
  return `fj-${paymentId.replace(/[^a-zA-Z0-9-]/g, "")}-${attempt}`.slice(0, 50);
}

/**
 * Verifiserer signaturen på en webhook fra Vipps MobilePay.
 * Streng som signeres: "POST\n<pathAndQuery>\n<x-ms-date>;<host>;<x-ms-content-sha256>",
 * HMAC-SHA256 med webhook-hemmeligheten, base64.
 */
export function verifyVippsWebhook(args: {
  secret: string;
  method: string;
  pathAndQuery: string;
  host: string;
  body: string;
  headers: { date: string | null; contentSha256: string | null; authorization: string | null };
}): { ok: true } | { ok: false; reason: string } {
  const { secret, body, headers } = args;
  if (!secret) return { ok: false, reason: "mangler VIPPS_WEBHOOK_SECRET" };
  if (!headers.date || !headers.contentSha256 || !headers.authorization) return { ok: false, reason: "mangler signaturhoder" };

  const contentHash = createHash("sha256").update(body, "utf8").digest("base64");
  if (contentHash !== headers.contentSha256) return { ok: false, reason: "innholdshash stemmer ikke" };

  const toSign = `${args.method.toUpperCase()}\n${args.pathAndQuery}\n${headers.date};${args.host};${contentHash}`;
  const expected = createHmac("sha256", secret).update(toSign, "utf8").digest("base64");
  const match = /Signature=([^&\s]+)/.exec(headers.authorization);
  if (!match) return { ok: false, reason: "mangler Signature i Authorization" };
  const a = Buffer.from(match[1]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: "signatur stemmer ikke" };

  // Avvis gamle meldinger (replay) – x-ms-date skal være nær nåtid.
  const ts = Date.parse(headers.date);
  if (Number.isFinite(ts) && Math.abs(Date.now() - ts) > 15 * 60_000) return { ok: false, reason: "for gammel melding" };
  return { ok: true };
}
