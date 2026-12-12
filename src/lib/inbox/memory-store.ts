import type { ChannelId } from "@/lib/channels/types";
import type { InboxStore } from "./store";
import type { ConversationRecord, GuestContact, Medium, MessageInsert } from "./types";

/** Innboks i minnet, for tester. */
export class MemoryInboxStore implements InboxStore {
  conversations = new Map<string, ConversationRecord>();
  messages: (MessageInsert & { id: string; createdAt: number })[] = [];
  guests = new Map<string, GuestContact>();
  routes: { medium: Medium; address: string; organizationId: string; propertyId: string | null }[] = [];
  channexBookings: { organizationId: string; channexBookingId: string; id: string; guestId: string | null; propertyId: string | null }[] = [];
  private seq = 0;
  private id(p: string) {
    return `${p}${++this.seq}`;
  }

  async getConversation(id: string) {
    return this.conversations.get(id) ?? null;
  }
  async findConversation(orgId: string, channel: ChannelId, key: string) {
    return [...this.conversations.values()].find((c) => c.organizationId === orgId && c.channel === channel && c.threadKey === key) ?? null;
  }
  async createConversation(input: Omit<ConversationRecord, "id" | "lastMessageAt">) {
    const c = { ...input, id: this.id("c"), lastMessageAt: null };
    this.conversations.set(c.id, c);
    return c;
  }
  async linkConversation(id: string, patch: { guestId?: string | null; bookingId?: string | null }) {
    const c = this.conversations.get(id);
    if (c) Object.assign(c, patch);
  }
  async messageExists(orgId: string, ext: string) {
    return this.messages.some((m) => m.organizationId === orgId && m.externalMessageId === ext);
  }
  async insertMessage(input: MessageInsert) {
    const id = this.id("m");
    this.messages.push({ ...input, id, createdAt: this.seq });
    const c = this.conversations.get(input.conversationId);
    if (c && (input.direction === "inbound" || input.status === "sent")) c.lastMessageAt = input.sentAt ?? new Date().toISOString();
    return id;
  }
  async lastInbound(conversationId: string) {
    const m = [...this.messages].reverse().find((x) => x.conversationId === conversationId && x.direction === "inbound");
    return m ? { medium: m.medium, externalMessageId: m.externalMessageId ?? null } : null;
  }
  async getGuest(id: string) {
    return this.guests.get(id) ?? null;
  }
  async findGuest(_orgId: string, contact: { email?: string | null; phone?: string | null }) {
    return (
      [...this.guests.values()].find(
        (g) => (contact.email && g.email === contact.email) || (contact.phone && g.phone === contact.phone),
      ) ?? null
    );
  }
  async createGuest(_orgId: string, contact: { name?: string | null; email?: string | null; phone?: string | null }) {
    const id = this.id("g");
    this.guests.set(id, { id, email: contact.email ?? null, phone: contact.phone ?? null, firstName: contact.name?.split(" ")[0] ?? null });
    return id;
  }
  async resolveRoute(medium: Medium, address: string) {
    const r = this.routes.find((x) => x.medium === medium && x.address === address);
    return r ? { organizationId: r.organizationId, propertyId: r.propertyId } : null;
  }
  async findBookingByChannexId(orgId: string, cxId: string) {
    const b = this.channexBookings.find((x) => x.organizationId === orgId && x.channexBookingId === cxId);
    return b ? { id: b.id, guestId: b.guestId, propertyId: b.propertyId } : null;
  }
}
