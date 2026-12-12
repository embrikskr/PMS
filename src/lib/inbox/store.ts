import type { ChannelId } from "@/lib/channels/types";
import type { ConversationRecord, GuestContact, Medium, MessageInsert } from "./types";

/** Lagringsporten innboksen trenger. Supabase-versjonen er i supabase-store.ts. */
export interface InboxStore {
  getConversation(id: string): Promise<ConversationRecord | null>;
  findConversation(organizationId: string, channel: ChannelId, threadKey: string): Promise<ConversationRecord | null>;
  createConversation(input: Omit<ConversationRecord, "id" | "lastMessageAt">): Promise<ConversationRecord>;
  linkConversation(id: string, patch: { guestId?: string | null; bookingId?: string | null }): Promise<void>;

  messageExists(organizationId: string, externalMessageId: string): Promise<boolean>;
  insertMessage(input: MessageInsert): Promise<string>;
  /** Siste innkommende meldings medium og ID (for å svare på samme vei og trå e-post). */
  lastInbound(conversationId: string): Promise<{ medium: Medium; externalMessageId: string | null } | null>;

  getGuest(id: string): Promise<GuestContact | null>;
  findGuest(organizationId: string, contact: { email?: string | null; phone?: string | null }): Promise<GuestContact | null>;
  createGuest(organizationId: string, contact: { name?: string | null; email?: string | null; phone?: string | null }): Promise<string>;

  /** Slår opp hvilken organisasjon en innboksadresse/nummer/token tilhører (inbox_routes). */
  resolveRoute(medium: Medium, address: string): Promise<{ organizationId: string; propertyId: string | null } | null>;

  /** Booking hos oss som tilsvarer en Channex booking-ID. */
  findBookingByChannexId(organizationId: string, channexBookingId: string): Promise<{ id: string; guestId: string | null; propertyId: string | null } | null>;
}
