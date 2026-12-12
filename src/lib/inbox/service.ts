import type { ChannexClient } from "@/lib/channels/channex/client";
import { otaNameToChannel } from "@/lib/channels/channex/mapping";
import type { ChannelStore } from "@/lib/channels/store";
import { CHANNEL_LABEL, isOtaChannel } from "./send-mode";
import type { InboxStore } from "./store";
import { createChannexTransport, fromChannexMessage, parseChannexThread } from "./transports/channex";
import { createPostmarkTransport, emailRouting, fromPostmarkInbound, type PostmarkInbound } from "./transports/email";
import { createTwilioTransport, fromTwilioInbound } from "./transports/sms";
import type { MessageTransport } from "./transports/transport";
import type { ConversationRecord, IncomingMessage, Medium, SentMessage } from "./types";

export interface InboxDeps {
  store: InboxStore;
  transports: Partial<Record<Medium, MessageTransport>>;
  /** Kun når Channex er slått på. */
  channex?: { client: ChannexClient; channels: ChannelStore } | null;
  now?: () => Date;
}

export interface InboxConfig {
  postmark: { serverToken: string; from: string; inboundAddress: string } | null;
  twilio: { accountSid: string; authToken: string; from: string } | null;
  /** Hemmelighet for Postmark-webhooken (Basic auth i webhook-URL-en). */
  emailWebhookSecret: string | null;
  /** Offentlig base-URL, trengs for å sjekke Twilio-signaturen. */
  publicUrl: string | null;
  /** E-postinnboks via Postmark inbound. Av som standard: svar går til vertens egen e-post. */
  emailInboxEnabled?: boolean;
  /** SMS som kanal i innboksen. Av som standard (koden ligger, men er skjult). */
  smsEnabled?: boolean;
}

export function readInboxConfig(env: Record<string, string | undefined> = process.env): InboxConfig {
  return {
    postmark:
      env.POSTMARK_SERVER_TOKEN && env.INBOX_EMAIL_FROM && env.POSTMARK_INBOUND_ADDRESS
        ? { serverToken: env.POSTMARK_SERVER_TOKEN, from: env.INBOX_EMAIL_FROM, inboundAddress: env.POSTMARK_INBOUND_ADDRESS }
        : null,
    twilio:
      env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM
        ? { accountSid: env.TWILIO_ACCOUNT_SID, authToken: env.TWILIO_AUTH_TOKEN, from: env.TWILIO_FROM }
        : null,
    emailWebhookSecret: env.INBOX_EMAIL_WEBHOOK_SECRET || null,
    publicUrl: env.PUBLIC_APP_URL || env.NEXT_PUBLIC_APP_URL || null,
    emailInboxEnabled: env.INBOX_EMAIL_INBOX_ENABLED === "1",
    smsEnabled: env.INBOX_SMS_ENABLED === "1",
  };
}

export function buildTransports(cfg: InboxConfig, channexClient?: ChannexClient | null) {
  const t: Partial<Record<Medium, MessageTransport>> = {};
  if (channexClient) t.channel = createChannexTransport(channexClient);
  // E-postinnboks og SMS er skjult inntil videre: transportene registreres bare når de er slått på.
  if (cfg.postmark && cfg.emailInboxEnabled) t.email = createPostmarkTransport(cfg.postmark);
  if (cfg.twilio && cfg.smsEnabled) t.sms = createTwilioTransport(cfg.twilio);
  return t;
}

export type IngestResult = { status: "stored" | "duplicate"; conversationId: string; messageId?: string };

/** Lagrer én innkommende melding: finner/lager samtale, kobler gjest og booking, hopper over duplikater. */
export async function ingest(deps: InboxDeps, msg: IncomingMessage): Promise<IngestResult> {
  const { store } = deps;

  let conversation: ConversationRecord | null = null;
  if (msg.conversationId) {
    const c = await store.getConversation(msg.conversationId);
    if (c && c.organizationId === msg.organizationId) conversation = c;
  }
  conversation ??= await store.findConversation(msg.organizationId, msg.channel, msg.threadKey);

  if (await store.messageExists(msg.organizationId, msg.externalMessageId)) {
    return { status: "duplicate", conversationId: conversation?.id ?? "" };
  }

  let guestId = conversation?.guestId ?? null;
  if (!guestId && msg.direction === "inbound" && (msg.from.email || msg.from.phone)) {
    const g = await store.findGuest(msg.organizationId, msg.from);
    guestId = g?.id ?? (await store.createGuest(msg.organizationId, msg.from));
  }

  if (!conversation) {
    conversation = await store.createConversation({
      organizationId: msg.organizationId,
      channel: msg.channel,
      threadKey: msg.threadKey,
      subject: msg.subject ?? null,
      guestId,
      bookingId: msg.bookingId ?? null,
      propertyId: msg.propertyId ?? null,
    });
  } else if ((!conversation.guestId && guestId) || (!conversation.bookingId && msg.bookingId)) {
    await store.linkConversation(conversation.id, {
      ...(!conversation.guestId && guestId ? { guestId } : {}),
      ...(!conversation.bookingId && msg.bookingId ? { bookingId: msg.bookingId } : {}),
    });
  }

  const messageId = await store.insertMessage({
    organizationId: msg.organizationId,
    conversationId: conversation.id,
    direction: msg.direction,
    senderType: msg.direction === "inbound" ? "guest" : "user",
    medium: msg.medium,
    status: msg.direction === "inbound" ? "delivered" : "sent",
    body: msg.body,
    externalMessageId: msg.externalMessageId,
    attachments: msg.attachments ?? [],
    sentAt: msg.sentAt,
  });
  return { status: "stored", conversationId: conversation.id, messageId };
}

export class SendError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SendError";
  }
}

/** Velger hvordan et svar skal sendes: samme vei som gjesten sist skrev, ellers beste tilgjengelige. */
export function chooseMedium(
  conversation: ConversationRecord,
  lastInbound: Medium | null,
  guest: { email: string | null; phone: string | null } | null,
  available: Partial<Record<Medium, MessageTransport>>,
): Medium | null {
  // Kanalgjester (Airbnb, Booking.com …) nås bare via kanalens egen tråd. Aldri e-post eller SMS utenom.
  if (isOtaChannel(conversation.channel)) {
    return conversation.threadKey?.startsWith("cx:") && available.channel ? "channel" : null;
  }
  if (lastInbound && available[lastInbound]) return lastInbound;
  if (conversation.threadKey?.startsWith("cx:") && available.channel) return "channel";
  if (conversation.threadKey?.startsWith("sms:") && available.sms) return "sms";
  if (guest?.email && available.email) return "email";
  if (guest?.phone && available.sms) return "sms";
  return null;
}

export interface SendOptions {
  organizationId?: string;
  userId?: string | null;
  /** "system" for automasjoner, "ai" for AI-svar. Standard "user". */
  senderType?: "user" | "ai" | "system";
  /** Brukes før automatisk valg hvis transporten finnes (f.eks. automasjon som vil sende SMS). */
  preferredMedium?: "channel" | "email" | "sms";
  /** Malen meldingen ble laget fra (message_templates.id). */
  templateId?: string | null;
  /** Reserve for Reply-To på e-post når organisasjonen ikke har kontakt-e-post (innlogget brukers e-post). */
  replyTo?: string | null;
}

/**
 * Sender et svar i en samtale og lagrer det. Kaster SendError(404) hvis
 * samtalen ikke finnes i organisasjonen; ellers lagres meldingen alltid,
 * med status 'failed' og feiltekst hvis sendingen feilet.
 */
export async function sendMessage(
  deps: InboxDeps,
  conversationId: string,
  text: string,
  opts: SendOptions = {},
): Promise<SentMessage> {
  const body = text.trim();
  if (!body) throw new SendError("Meldingen er tom", 400);
  if (body.length > 10_000) throw new SendError("Meldingen er for lang", 400);

  const conversation = await deps.store.getConversation(conversationId);
  if (!conversation || (opts.organizationId && conversation.organizationId !== opts.organizationId)) {
    throw new SendError("Fant ikke samtalen", 404);
  }
  const guest = conversation.guestId ? await deps.store.getGuest(conversation.guestId) : null;
  const last = await deps.store.lastInbound(conversation.id);
  const preferred = opts.preferredMedium && deps.transports[opts.preferredMedium] ? opts.preferredMedium : null;
  const medium = preferred ?? chooseMedium(conversation, last?.medium ?? null, guest, deps.transports);

  let status: SentMessage["status"] = "sent";
  let error: string | null = null;
  let externalMessageId: string | null = null;
  let sentAt: string | null = null;
  if (!medium) {
    status = "failed";
    error = isOtaChannel(conversation.channel)
      ? `Ingen måte å nå gjesten på herfra. Svar gjesten i ${CHANNEL_LABEL[conversation.channel] ?? "kanalen"}.`
      : "Ingen måte å nå gjesten på (gjesten mangler e-postadresse, eller e-post er ikke satt opp)";
  } else {
    try {
      const res = await deps.transports[medium]!.send({
        conversation,
        guest,
        text: body,
        replyToExternalId: last?.medium === medium ? last.externalMessageId : null,
        replyTo: opts.replyTo ?? null,
      });
      externalMessageId = res.externalMessageId;
      sentAt = (deps.now?.() ?? new Date()).toISOString();
    } catch (err) {
      status = "failed";
      error = (err as Error).message;
    }
  }

  const id = await deps.store.insertMessage({
    organizationId: conversation.organizationId,
    conversationId: conversation.id,
    direction: "outbound",
    senderType: opts.senderType ?? "user",
    senderUserId: opts.userId ?? null,
    medium: medium ?? "internal",
    status,
    body,
    externalMessageId,
    sentAt,
    error,
    templateId: opts.templateId ?? null,
  });
  return { id, status, medium: medium ?? "internal", sentAt, error };
}

/** Postmark inbound: ruter e-posten til riktig organisasjon/samtale og lagrer den. */
export async function handleInboundEmail(deps: InboxDeps, payload: PostmarkInbound): Promise<IngestResult | null> {
  const { hash, recipients } = emailRouting(payload);
  if (hash?.startsWith("c_")) {
    const conv = await deps.store.getConversation(hash.slice(2));
    if (conv) {
      return ingest(deps, fromPostmarkInbound(payload, { organizationId: conv.organizationId, conversationId: conv.id, propertyId: conv.propertyId }));
    }
  }
  const candidates = [hash, ...recipients].filter((x): x is string => !!x);
  for (const address of candidates) {
    const route = await deps.store.resolveRoute("email", address.toLowerCase());
    if (route) {
      return ingest(deps, fromPostmarkInbound(payload, { organizationId: route.organizationId, propertyId: route.propertyId }));
    }
  }
  return null;
}

/** Twilio inbound: ruter på mottakernummeret (To). */
export async function handleInboundSms(deps: InboxDeps, params: Record<string, string>): Promise<IngestResult | null> {
  const route = await deps.store.resolveRoute("sms", (params.To ?? "").replace(/\s/g, ""));
  if (!route) return null;
  return ingest(deps, fromTwilioInbound(params, route));
}

/** Henter alle meldinger i en Channex-tråd og lagrer de nye. */
export async function syncChannexThread(
  deps: InboxDeps,
  threadId: string,
  knownPropertyId?: string | null,
): Promise<{ stored: number }> {
  if (!deps.channex) return { stored: 0 };
  const { client, channels } = deps.channex;
  const thread = parseChannexThread((await client.getMessageThread(threadId)).data);
  const channexProperty = thread.propertyId ?? knownPropertyId ?? null;
  if (!channexProperty) return { stored: 0 };
  const conn = (await channels.listConnections({ provider: "channex" })).find(
    (c) => c.channexPropertyId === channexProperty,
  );
  if (!conn) return { stored: 0 };
  const booking = thread.channexBookingId
    ? await deps.store.findBookingByChannexId(conn.organizationId, thread.channexBookingId)
    : null;
  const res = await client.listThreadMessages(threadId);
  const ordered = [...(res.data ?? [])].sort((a, b) =>
    String((a.attributes as Record<string, unknown>).inserted_at ?? "").localeCompare(
      String((b.attributes as Record<string, unknown>).inserted_at ?? ""),
    ),
  );
  let stored = 0;
  for (const m of ordered) {
    const msg = fromChannexMessage(m, thread, {
      organizationId: conn.organizationId,
      propertyId: booking?.propertyId ?? conn.propertyId,
      bookingId: booking?.id ?? null,
    });
    if (!msg) continue;
    const r = await ingest(deps, msg);
    if (r.status === "stored") stored++;
  }
  return { stored };
}

/** Cron-reserve hvis en webhook går tapt: sjekker siste tråder per Channex-eiendom. */
export async function pollChannexMessages(deps: InboxDeps): Promise<{ threads: number; stored: number }> {
  if (!deps.channex) return { threads: 0, stored: 0 };
  const conns = await deps.channex.channels.listConnections({ provider: "channex" });
  const properties = [...new Set(conns.filter((c) => c.enabled && c.channexPropertyId).map((c) => c.channexPropertyId!))];
  let threads = 0;
  let stored = 0;
  for (const propertyId of properties) {
    const list = await deps.channex.client.listMessageThreads({ propertyId });
    for (const t of list.data ?? []) {
      const info = parseChannexThread(t);
      const conn = conns.find((c) => c.channexPropertyId === propertyId)!;
      const existing = await deps.store.findConversation(conn.organizationId, otaNameToChannel(info.provider), `cx:${info.threadId}`);
      if (
        existing?.lastMessageAt &&
        info.lastMessageReceivedAt &&
        Date.parse(existing.lastMessageAt) >= Date.parse(info.lastMessageReceivedAt)
      ) {
        continue;
      }
      threads++;
      stored += (await syncChannexThread(deps, info.threadId, propertyId)).stored;
    }
  }
  return { threads, stored };
}

