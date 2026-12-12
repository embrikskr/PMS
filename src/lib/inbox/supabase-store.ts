import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChannelId } from "@/lib/channels/types";
import type { InboxStore } from "./store";
import type { ConversationRecord, GuestContact, Medium, MessageInsert } from "./types";

type Row = Record<string, unknown>;

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

const CONV_COLS = "id,organization_id,channel,external_thread_id,subject,guest_id,booking_id,property_id,last_message_at";

function toConversation(r: Row): ConversationRecord {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    channel: r.channel as ChannelId,
    threadKey: (r.external_thread_id as string) ?? null,
    subject: (r.subject as string) ?? null,
    guestId: (r.guest_id as string) ?? null,
    bookingId: (r.booking_id as string) ?? null,
    propertyId: (r.property_id as string) ?? null,
    lastMessageAt: (r.last_message_at as string) ?? null,
  };
}

function toGuest(r: Row): GuestContact {
  return {
    id: r.id as string,
    email: (r.email as string) ?? null,
    phone: (r.phone as string) ?? null,
    firstName: (r.first_name as string) ?? null,
  };
}

/** Innboks mot conversations/messages/guests (migrasjon 0003–0004) og inbox_routes. Bruk med service_role. */
export class SupabaseInboxStore implements InboxStore {
  constructor(private readonly db: SupabaseClient) {}

  async getConversation(id: string) {
    const r = check(await this.db.from("conversations").select(CONV_COLS).eq("id", id).maybeSingle(), "getConversation");
    return r ? toConversation(r as Row) : null;
  }

  async findConversation(orgId: string, channel: ChannelId, key: string) {
    const r = check(
      await this.db
        .from("conversations")
        .select(CONV_COLS)
        .eq("organization_id", orgId)
        .eq("channel", channel)
        .eq("external_thread_id", key)
        .maybeSingle(),
      "findConversation",
    );
    return r ? toConversation(r as Row) : null;
  }

  async createConversation(input: Omit<ConversationRecord, "id" | "lastMessageAt">) {
    const r = check(
      await this.db
        .from("conversations")
        .insert({
          organization_id: input.organizationId,
          channel: input.channel,
          external_thread_id: input.threadKey,
          subject: input.subject,
          guest_id: input.guestId,
          booking_id: input.bookingId,
          property_id: input.propertyId,
        })
        .select(CONV_COLS)
        .single(),
      "createConversation",
    );
    return toConversation(r as Row);
  }

  async linkConversation(id: string, patch: { guestId?: string | null; bookingId?: string | null }) {
    const row: Row = {};
    if (patch.guestId !== undefined) row.guest_id = patch.guestId;
    if (patch.bookingId !== undefined) row.booking_id = patch.bookingId;
    if (Object.keys(row).length) check(await this.db.from("conversations").update(row).eq("id", id), "linkConversation");
  }

  async messageExists(orgId: string, ext: string) {
    const r = check(
      await this.db
        .from("messages")
        .select("id")
        .eq("organization_id", orgId)
        .eq("external_message_id", ext)
        .limit(1),
      "messageExists",
    ) as Row[];
    return r.length > 0;
  }

  async insertMessage(m: MessageInsert) {
    const r = check(
      await this.db
        .from("messages")
        .insert({
          organization_id: m.organizationId,
          conversation_id: m.conversationId,
          direction: m.direction,
          sender_type: m.senderType,
          sender_user_id: m.senderUserId ?? null,
          medium: m.medium,
          status: m.status,
          body: m.body,
          external_message_id: m.externalMessageId ?? null,
          attachments: m.attachments ?? [],
          sent_at: m.sentAt ?? null,
          error: m.error ?? null,
          template_id: m.templateId ?? null,
        })
        .select("id")
        .single(),
      "insertMessage",
    ) as Row;
    return r.id as string;
  }

  async lastInbound(conversationId: string) {
    const r = check(
      await this.db
        .from("messages")
        .select("medium,external_message_id")
        .eq("conversation_id", conversationId)
        .eq("direction", "inbound")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      "lastInbound",
    ) as Row | null;
    return r ? { medium: r.medium as Medium, externalMessageId: (r.external_message_id as string) ?? null } : null;
  }

  async getGuest(id: string) {
    const r = check(await this.db.from("guests").select("id,email,phone,first_name").eq("id", id).maybeSingle(), "getGuest");
    return r ? toGuest(r as Row) : null;
  }

  async findGuest(orgId: string, contact: { email?: string | null; phone?: string | null }) {
    for (const [col, value] of [
      ["email", contact.email],
      ["phone", contact.phone],
    ] as const) {
      if (!value) continue;
      const r = check(
        await this.db
          .from("guests")
          .select("id,email,phone,first_name")
          .eq("organization_id", orgId)
          .eq(col, value)
          .limit(1)
          .maybeSingle(),
        "findGuest",
      );
      if (r) return toGuest(r as Row);
    }
    return null;
  }

  async createGuest(orgId: string, contact: { name?: string | null; email?: string | null; phone?: string | null }) {
    const [first, ...rest] = (contact.name ?? "").trim().split(/\s+/);
    const r = check(
      await this.db
        .from("guests")
        .insert({
          organization_id: orgId,
          first_name: first || null,
          last_name: rest.join(" ") || null,
          email: contact.email ?? null,
          phone: contact.phone ?? null,
        })
        .select("id")
        .single(),
      "createGuest",
    ) as Row;
    return r.id as string;
  }

  async resolveRoute(medium: Medium, address: string) {
    const r = check(
      await this.db
        .from("inbox_routes")
        .select("organization_id,property_id")
        .eq("medium", medium)
        .eq("address", address)
        .eq("enabled", true)
        .maybeSingle(),
      "resolveRoute",
    ) as Row | null;
    return r ? { organizationId: r.organization_id as string, propertyId: (r.property_id as string) ?? null } : null;
  }

  async findBookingByChannexId(orgId: string, cxId: string) {
    if (!/^[\w-]+$/.test(cxId)) return null;
    // Kanalsynken lagrer Channex-revisjonen i bookings.raw; booking_id ligger i attributtene.
    const r = check(
      await this.db
        .from("bookings")
        .select("id,guest_id,property_id")
        .eq("organization_id", orgId)
        .eq("source", "channex")
        .or(`raw->>booking_id.eq.${cxId},raw->attributes->>booking_id.eq.${cxId}`)
        .limit(1)
        .maybeSingle(),
      "findBookingByChannexId",
    ) as Row | null;
    return r ? { id: r.id as string, guestId: (r.guest_id as string) ?? null, propertyId: (r.property_id as string) ?? null } : null;
  }
}
