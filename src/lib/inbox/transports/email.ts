import type { IncomingMessage } from "../types";
import { TransportError, type MessageTransport } from "./transport";

/**
 * E-post via Postmark (sending + inbound webhook). Svar fra gjesten
 * havner i riktig samtale fordi Reply-To er <lokal>+c_<samtale-ID>@<domene>.
 */
export interface PostmarkConfig {
  serverToken: string;
  /** Avsender, f.eks. "Northyhost <post@northyhost.com>" (må være verifisert i Postmark). */
  from: string;
  /** Inbound-adressen, f.eks. "abc123@inbound.postmarkapp.com" eller "svar@inbox.northyhost.com". */
  inboundAddress: string;
  fetchImpl?: typeof fetch;
}

export function replyAddress(inboundAddress: string, hash: string): string {
  const [local, domain] = inboundAddress.split("@");
  return `${local}+${hash}@${domain}`;
}

export function createPostmarkTransport(cfg: PostmarkConfig): MessageTransport {
  const fetchImpl = cfg.fetchImpl ?? fetch;
  return {
    medium: "email",
    async send({ conversation, guest, text, replyToExternalId }) {
      if (!guest?.email) throw new TransportError("Gjesten har ingen e-postadresse");
      const subject = conversation.subject
        ? conversation.subject.toLowerCase().startsWith("re:")
          ? conversation.subject
          : `Re: ${conversation.subject}`
        : "Melding fra verten";
      const headers: { Name: string; Value: string }[] = [];
      if (replyToExternalId?.startsWith("<")) {
        headers.push({ Name: "In-Reply-To", Value: replyToExternalId }, { Name: "References", Value: replyToExternalId });
      }
      const res = await fetchImpl("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "x-postmark-server-token": cfg.serverToken,
        },
        body: JSON.stringify({
          From: cfg.from,
          To: guest.email,
          ReplyTo: replyAddress(cfg.inboundAddress, `c_${conversation.id}`),
          Subject: subject,
          TextBody: text,
          MessageStream: "outbound",
          Headers: headers,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { MessageID?: string; Message?: string; ErrorCode?: number };
      if (!res.ok || (json.ErrorCode && json.ErrorCode !== 0)) {
        throw new TransportError(`E-post feilet: ${json.Message ?? res.status}`);
      }
      return { externalMessageId: json.MessageID ? `pm:${json.MessageID}` : null };
    },
  };
}

/** Felt vi bruker fra Postmark sin inbound-webhook. */
export interface PostmarkInbound {
  FromFull?: { Email?: string; Name?: string };
  From?: string;
  FromName?: string;
  ToFull?: { Email?: string; MailboxHash?: string }[];
  OriginalRecipient?: string;
  MailboxHash?: string;
  Subject?: string;
  MessageID?: string;
  Date?: string;
  TextBody?: string;
  HtmlBody?: string;
  StrippedTextReply?: string;
  Headers?: { Name: string; Value: string }[];
  Attachments?: { Name: string; ContentType?: string; ContentLength?: number }[];
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Fjerner sitert tekst fra svar ("On … wrote:", "Den … skrev:", linjer som starter med >). */
export function stripQuotedReply(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) break;
    if (/^(On|Den|På|Am|Le)\s.*\b(wrote|skrev|schrieb|a écrit)\b.*:\s*$/i.test(line.trim())) break;
    if (/^-{2,}\s*(Original Message|Opprinnelig melding)/i.test(line.trim())) break;
    out.push(line);
  }
  const result = out.join("\n").trim();
  return result || text.trim();
}

export function messageIdHeader(p: PostmarkInbound): string | null {
  const h = p.Headers?.find((x) => x.Name.toLowerCase() === "message-id");
  return h?.Value ?? null;
}

/** Del av en inbound-e-post vi trenger for å rute den: hash (c_<id> eller rute-token) og mottakere. */
export function emailRouting(p: PostmarkInbound): { hash: string | null; recipients: string[] } {
  const recipients = [
    ...(p.ToFull ?? []).map((t) => t.Email ?? ""),
    p.OriginalRecipient ?? "",
  ]
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const hash = p.MailboxHash || p.ToFull?.find((t) => t.MailboxHash)?.MailboxHash || null;
  return { hash, recipients };
}

export function fromPostmarkInbound(
  p: PostmarkInbound,
  ctx: { organizationId: string; conversationId?: string | null; propertyId?: string | null },
): IncomingMessage {
  const email = (p.FromFull?.Email ?? p.From ?? "").trim().toLowerCase();
  if (!email) throw new Error("E-posten mangler avsender");
  const raw = p.StrippedTextReply || p.TextBody || (p.HtmlBody ? htmlToText(p.HtmlBody) : "");
  const body = stripQuotedReply(raw);
  const msgId = messageIdHeader(p) ?? (p.MessageID ? `pm:${p.MessageID}` : `email:${email}:${p.Date ?? Date.now()}`);
  return {
    organizationId: ctx.organizationId,
    medium: "email",
    channel: "direct",
    threadKey: `email:${email}`,
    conversationId: ctx.conversationId ?? null,
    externalMessageId: msgId,
    direction: "inbound",
    from: { name: p.FromFull?.Name || p.FromName || null, email },
    subject: p.Subject ?? null,
    body: body || "(tom e-post)",
    sentAt: p.Date ? new Date(p.Date).toISOString() : new Date().toISOString(),
    propertyId: ctx.propertyId ?? null,
    attachments: (p.Attachments ?? []).map((a) => ({ name: a.Name, contentType: a.ContentType ?? null, size: a.ContentLength ?? null })),
  };
}
