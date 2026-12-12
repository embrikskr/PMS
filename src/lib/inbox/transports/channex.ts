import type { ChannexClient, ChannexResource } from "@/lib/channels/channex/client";
import { otaNameToChannel } from "@/lib/channels/channex/mapping";
import type { IncomingMessage } from "../types";
import { TransportError, type MessageTransport } from "./transport";

export const CHANNEX_THREAD_PREFIX = "cx:";

/** Svar til Airbnb/Booking.com/Expedia går via Channex sin meldingstråd. */
export function createChannexTransport(client: ChannexClient): MessageTransport {
  return {
    medium: "channel",
    async send({ conversation, text }) {
      const key = conversation.threadKey ?? "";
      if (!key.startsWith(CHANNEX_THREAD_PREFIX)) {
        throw new TransportError("Samtalen er ikke koblet til en kanaltråd");
      }
      const res = await client.sendThreadMessage(key.slice(CHANNEX_THREAD_PREFIX.length), text);
      return { externalMessageId: res?.data?.id ? `cx:${res.data.id}` : null };
    },
  };
}

type Attrs = Record<string, unknown>;

function relId(res: ChannexResource | { relationships?: unknown }, name: string): string | null {
  const rel = (res as { relationships?: Record<string, { data?: { id?: string } }> }).relationships;
  return rel?.[name]?.data?.id ?? null;
}

export interface ChannexThreadInfo {
  threadId: string;
  propertyId: string | null;
  channexBookingId: string | null;
  provider: string | null;
  title: string | null;
  lastMessageReceivedAt: string | null;
}

export function parseChannexThread(res: ChannexResource): ChannexThreadInfo {
  const a = (res.attributes ?? {}) as Attrs;
  return {
    threadId: res.id,
    propertyId: relId(res, "property") ?? ((a.property_id as string) || null),
    channexBookingId: relId(res, "booking") ?? ((a.booking_id as string) || null),
    provider: (a.provider as string) ?? null,
    title: (a.title as string) ?? null,
    lastMessageReceivedAt: (a.last_message_received_at as string) ?? (a.updated_at as string) ?? null,
  };
}

/** Gjør en Channex-melding om til IncomingMessage. sender 'property' er verten selv (sendt fra kanalens app). */
export function fromChannexMessage(
  res: ChannexResource,
  thread: ChannexThreadInfo,
  ctx: { organizationId: string; propertyId: string | null; bookingId: string | null },
): IncomingMessage | null {
  const a = (res.attributes ?? {}) as Attrs;
  const body = typeof a.message === "string" ? a.message : "";
  const attachments = Array.isArray(a.attachments)
    ? (a.attachments as unknown[]).map((x, i) =>
        typeof x === "string" ? { name: `vedlegg-${i + 1}`, url: x } : { name: String((x as Attrs).file_name ?? `vedlegg-${i + 1}`), url: ((x as Attrs).url as string) ?? null },
      )
    : [];
  if (!body && attachments.length === 0) return null;
  return {
    organizationId: ctx.organizationId,
    medium: "channel",
    channel: otaNameToChannel(thread.provider),
    threadKey: `${CHANNEX_THREAD_PREFIX}${thread.threadId}`,
    externalMessageId: `cx:${res.id}`,
    direction: a.sender === "property" ? "outbound" : "inbound",
    from: { name: thread.title },
    subject: thread.title,
    body: body || "(vedlegg)",
    sentAt: (a.inserted_at as string) ?? new Date().toISOString(),
    propertyId: ctx.propertyId,
    bookingId: ctx.bookingId,
    attachments,
  };
}
