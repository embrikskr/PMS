/**
 * Swish for handel (Sverige). Commerce API v2 med klientsertifikat (mTLS).
 *
 * - Betalingsforespørsel: PUT /swish-cpcapi/api/v2/paymentrequests/{instructionUUID}
 *   uten payerAlias = m-commerce: vi får PaymentRequestToken og åpner Swish-appen, eller viser
 *   QR-kode på PC (mpc.getswish.net, ingen sertifikat).
 * - Status: GET /api/v1/paymentrequests/{id} (PAID, DECLINED, ERROR, CANCELLED).
 * - Refusjon: PUT /api/v2/refunds/{instructionUUID}.
 * - Swish signerer ikke callbacks, så callbacken bare utløser et nytt statusoppslag mot Swish.
 *
 * Miljø: SWISH_ENV (test = MSS-simulator, production), SWISH_CERT_P12_BASE64,
 * SWISH_CERT_PASSPHRASE, SWISH_PAYEE_ALIAS (123-nummeret), valgfritt SWISH_CA_PEM_BASE64 og
 * SWISH_CALLBACK_SECRET. Kun SEK.
 */
import { createHmac, randomUUID } from "node:crypto";
import { request as httpsRequest, Agent } from "node:https";

export function swishConfig() {
  const p12 = process.env.SWISH_CERT_P12_BASE64 ?? "";
  const env = process.env.SWISH_ENV === "production" ? "production" : "test";
  return {
    enabled: p12.length > 0 && Boolean(process.env.SWISH_PAYEE_ALIAS),
    env,
    baseUrl: process.env.SWISH_API_URL ?? (env === "production" ? "https://cpc.getswish.net" : "https://mss.cpc.getswish.net"),
    qrUrl: "https://mpc.getswish.net/qrg-swish/api/v1/commerce",
    p12,
    passphrase: process.env.SWISH_CERT_PASSPHRASE ?? "",
    ca: process.env.SWISH_CA_PEM_BASE64 ? Buffer.from(process.env.SWISH_CA_PEM_BASE64, "base64").toString() : undefined,
    defaultPayeeAlias: process.env.SWISH_PAYEE_ALIAS ?? "",
    callbackSecret: process.env.SWISH_CALLBACK_SECRET ?? "",
  };
}

export class SwishError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    super(message);
  }
}

/** 32 store heksadesimale tegn, slik Swish krever for instructionUUID. */
export const swishInstructionId = () => randomUUID().replace(/-/g, "").toUpperCase();

/** Beløp i øre → "123.45". */
export const swishAmount = (minor: number) => (minor / 100).toFixed(2);

/** Meldingen vises i Swish-appen: maks 50 tegn, begrenset tegnsett. */
export function swishMessage(text: string): string {
  return text
    .replace(/[^0-9A-Za-zÅÄÖåäöÆØæø:;.,?!()"\-+ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50);
}

/** Svenske mobilnumre på formatet Swish vil ha (46701234567), eller null. */
export function swishPhone(phone?: string | null): string | null {
  if (!phone) return null;
  let d = phone.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = `46${d.slice(1)}`;
  return /^467\d{7,8}$/.test(d) ? d : null;
}

export const swishCallbackIdentifier = (instructionId: string, secret: string) =>
  secret ? createHmac("sha256", secret).update(instructionId).digest("hex").slice(0, 32).toUpperCase() : instructionId;

export const swishAppUrl = (token: string, returnUrl: string) =>
  `swish://paymentrequest?token=${encodeURIComponent(token)}&callbackurl=${encodeURIComponent(returnUrl)}`;

export type SwishStatus = "CREATED" | "PAID" | "DECLINED" | "ERROR" | "CANCELLED" | "DEBITED";

export interface SwishPaymentRequest {
  id: string;
  paymentReference?: string | null;
  status: SwishStatus;
  amount: number;
  currency: "SEK";
  errorCode?: string | null;
  errorMessage?: string | null;
  datePaid?: string | null;
}

interface RawResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  raw: Buffer;
}

let agent: Agent | null = null;
function tlsAgent() {
  const cfg = swishConfig();
  if (!cfg.enabled) throw new SwishError("Swish er ikke satt opp", 503);
  agent ??= new Agent({ pfx: Buffer.from(cfg.p12, "base64"), passphrase: cfg.passphrase, ca: cfg.ca, minVersion: "TLSv1.2", keepAlive: true });
  return agent;
}

function send(method: string, url: string, body?: unknown, contentType = "application/json", withCert = true): Promise<RawResponse> {
  const payload = body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = httpsRequest(
      url,
      {
        method,
        agent: withCert ? tlsAgent() : undefined,
        headers: {
          Accept: "application/json, image/png",
          ...(payload ? { "Content-Type": contentType, "Content-Length": Buffer.byteLength(payload) } : {}),
        },
        timeout: 15000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c as Buffer));
        res.on("end", () => {
          const raw = Buffer.concat(chunks);
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body: raw.toString("utf8"), raw });
        });
      },
    );
    req.on("timeout", () => req.destroy(new SwishError("Swish svarte ikke i tide", 504)));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function fail(res: RawResponse, what: string): never {
  let parsed: unknown = res.body;
  try {
    parsed = JSON.parse(res.body);
  } catch {}
  const first = Array.isArray(parsed) ? (parsed[0] as { errorCode?: string; errorMessage?: string }) : null;
  throw new SwishError(`${what}: ${first?.errorCode ?? res.status}${first?.errorMessage ? ` ${first.errorMessage}` : ""}`, res.status, parsed);
}

export class SwishClient {
  private cfg = swishConfig();

  /** Lager betalingsforespørsel. Uten payerAlias (m-commerce) kommer et token til app/QR. */
  async createPaymentRequest(input: {
    instructionId: string;
    payeeAlias: string;
    amount: number; // øre
    message: string;
    payeePaymentReference: string;
    callbackUrl: string;
    payerAlias?: string | null;
  }): Promise<{ location: string | null; token: string | null }> {
    const res = await send("PUT", `${this.cfg.baseUrl}/swish-cpcapi/api/v2/paymentrequests/${input.instructionId}`, {
      payeePaymentReference: input.payeePaymentReference.slice(0, 35),
      callbackUrl: input.callbackUrl,
      payeeAlias: input.payeeAlias,
      currency: "SEK",
      amount: swishAmount(input.amount),
      message: swishMessage(input.message),
      callbackIdentifier: swishCallbackIdentifier(input.instructionId, this.cfg.callbackSecret),
      ...(input.payerAlias ? { payerAlias: input.payerAlias } : {}),
    });
    if (res.status !== 201) fail(res, "Swish avviste betalingen");
    const h = (k: string) => {
      const v = res.headers[k.toLowerCase()];
      return (Array.isArray(v) ? v[0] : v) ?? null;
    };
    return { location: h("Location"), token: h("PaymentRequestToken") };
  }

  async getPaymentRequest(instructionId: string): Promise<SwishPaymentRequest> {
    const res = await send("GET", `${this.cfg.baseUrl}/swish-cpcapi/api/v1/paymentrequests/${instructionId}`);
    if (res.status !== 200) fail(res, "Kunne ikke hente Swish-status");
    const data = JSON.parse(res.body) as SwishPaymentRequest & { amount: number | string };
    return { ...data, amount: Number(data.amount) };
  }

  async cancelPaymentRequest(instructionId: string): Promise<void> {
    const res = await send(
      "PATCH",
      `${this.cfg.baseUrl}/swish-cpcapi/api/v1/paymentrequests/${instructionId}`,
      [{ op: "replace", path: "/status", value: "cancelled" }],
      "application/json-patch+json",
    );
    // 422 RP07: allerede betalt eller avsluttet. Da er det ingenting å avbryte.
    if (res.status !== 200 && res.status !== 422) fail(res, "Kunne ikke avbryte Swish-betalingen");
  }

  async refund(input: { instructionId: string; originalPaymentReference: string; payerAlias: string; amount: number; callbackUrl: string; message?: string }) {
    const res = await send("PUT", `${this.cfg.baseUrl}/swish-cpcapi/api/v2/refunds/${input.instructionId}`, {
      originalPaymentReference: input.originalPaymentReference,
      callbackUrl: input.callbackUrl,
      payerAlias: input.payerAlias,
      amount: swishAmount(input.amount),
      currency: "SEK",
      message: swishMessage(input.message ?? "Återbetalning"),
    });
    if (res.status !== 201) fail(res, "Swish avviste refusjonen");
  }

  /** QR-kode (PNG, base64) for betaling fra PC. Krever ikke sertifikat. */
  async qrCode(token: string, size = 300): Promise<string> {
    const res = await send("POST", this.cfg.qrUrl, { token, size, format: "png", border: 0 }, "application/json", false);
    if (res.status !== 200) fail(res, "Kunne ikke lage QR-kode");
    return res.raw.toString("base64");
  }
}
