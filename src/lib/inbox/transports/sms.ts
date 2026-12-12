import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "../types";
import { TransportError, type MessageTransport } from "./transport";

/** SMS via Twilio (sending + inbound webhook). */
export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  /** Avsendernummer i E.164 (+47…) eller alfanumerisk avsender. */
  from: string;
  fetchImpl?: typeof fetch;
}

/** Normaliserer norske/nordiske nummer til E.164. Antar +47 for 8 siffer. */
export function normalizePhone(raw: string): string | null {
  const s = raw.replace(/[\s()-]/g, "");
  if (/^\+\d{7,15}$/.test(s)) return s;
  if (/^00\d{7,15}$/.test(s)) return `+${s.slice(2)}`;
  if (/^\d{8}$/.test(s)) return `+47${s}`;
  return null;
}

export function createTwilioTransport(cfg: TwilioConfig): MessageTransport {
  const fetchImpl = cfg.fetchImpl ?? fetch;
  return {
    medium: "sms",
    async send({ conversation, guest, text }) {
      const fromKey = conversation.threadKey?.startsWith("sms:") ? conversation.threadKey.slice(4) : null;
      const to = normalizePhone(guest?.phone ?? "") ?? fromKey;
      if (!to) throw new TransportError("Gjesten har ikke et gyldig mobilnummer");
      const res = await fetchImpl(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.accountSid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString("base64")}`,
            "content-type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({ To: to, From: cfg.from, Body: text }).toString(),
        },
      );
      const json = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (!res.ok) throw new TransportError(`SMS feilet: ${json.message ?? res.status}`);
      return { externalMessageId: json.sid ? `tw:${json.sid}` : null };
    },
  };
}

/**
 * Twilio signerer webhooken: HMAC-SHA1 over full URL + alle POST-parametere
 * sortert på navn (navn+verdi), base64, med auth token som nøkkel.
 */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = Object.keys(params)
    .sort()
    .reduce((acc, k) => acc + k + params[k], url);
  return createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64");
}

export function verifyTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
  header: string | null,
): boolean {
  if (!header) return false;
  const a = Buffer.from(twilioSignature(authToken, url, params));
  const b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function fromTwilioInbound(
  params: Record<string, string>,
  ctx: { organizationId: string; propertyId?: string | null },
): IncomingMessage {
  const phone = normalizePhone(params.From ?? "");
  if (!phone) throw new Error("SMS mangler gyldig avsender");
  const media = Number(params.NumMedia ?? 0);
  const attachments = Array.from({ length: media }, (_, i) => ({
    name: `bilde-${i + 1}`,
    contentType: params[`MediaContentType${i}`] ?? null,
    url: params[`MediaUrl${i}`] ?? null,
  }));
  return {
    organizationId: ctx.organizationId,
    medium: "sms",
    channel: "direct",
    threadKey: `sms:${phone}`,
    externalMessageId: `tw:${params.MessageSid ?? params.SmsSid ?? `${phone}:${Date.now()}`}`,
    direction: "inbound",
    from: { phone },
    subject: null,
    body: (params.Body ?? "").trim() || (attachments.length ? "(bilde)" : "(tom SMS)"),
    sentAt: new Date().toISOString(),
    propertyId: ctx.propertyId ?? null,
    attachments,
  };
}
