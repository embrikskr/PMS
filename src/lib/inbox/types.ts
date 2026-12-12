import type { ChannelId } from "@/lib/channels/types";

/** Speiler enum message_medium i databasen. */
export type Medium = "channel" | "email" | "sms" | "whatsapp" | "internal";
export type Direction = "inbound" | "outbound";
export type SenderType = "guest" | "user" | "ai" | "system";
export type MessageStatus = "draft" | "scheduled" | "queued" | "sent" | "delivered" | "read" | "failed";

export interface Attachment {
  name: string;
  contentType?: string | null;
  url?: string | null;
  size?: number | null;
}

/**
 * En melding som kommer inn fra en hvilken som helst kilde, normalisert.
 * Kildene (Channex, e-post, SMS) lager slike, og ingest() lagrer dem.
 */
export interface IncomingMessage {
  organizationId: string;
  medium: Medium;
  channel: ChannelId;
  /** Nøkkel for samtalen hos kilden, med prefiks: "cx:<tråd>", "email:<adresse>", "sms:<+47…>". */
  threadKey: string;
  /** Kjent samtale (f.eks. e-postsvar med c_<id> i adressen). */
  conversationId?: string | null;
  /** Kildens ID for meldingen; brukes for å unngå duplikater. */
  externalMessageId: string;
  direction: Direction;
  from: { name?: string | null; email?: string | null; phone?: string | null };
  subject?: string | null;
  body: string;
  sentAt: string;
  propertyId?: string | null;
  bookingId?: string | null;
  attachments?: Attachment[];
}

export interface ConversationRecord {
  id: string;
  organizationId: string;
  channel: ChannelId;
  threadKey: string | null;
  subject: string | null;
  guestId: string | null;
  bookingId: string | null;
  propertyId: string | null;
  lastMessageAt: string | null;
}

export interface GuestContact {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
}

export interface MessageInsert {
  organizationId: string;
  conversationId: string;
  direction: Direction;
  senderType: SenderType;
  senderUserId?: string | null;
  medium: Medium;
  status: MessageStatus;
  body: string;
  externalMessageId?: string | null;
  attachments?: Attachment[];
  sentAt?: string | null;
  error?: string | null;
  templateId?: string | null;
}

export interface SentMessage {
  id: string;
  status: MessageStatus;
  medium: Medium;
  sentAt: string | null;
  error: string | null;
}
