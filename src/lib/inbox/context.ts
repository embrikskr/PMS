import "server-only";

import { mayShareAccessInfo } from "@/lib/autopilot/policy";
import { readChannelConfig } from "@/lib/channels/config";
import { getRepo } from "@/lib/data";
import { getGuidebookService } from "@/lib/guidebook/service";
import { personalGuideUrl } from "@/lib/guidebook/personal";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import type { InboxAccess } from "./access";
import { readDoorCode } from "./door-code";
import { describeSend, type SendMode } from "./send-mode";

/** Ekte fakta om samtalen, til hurtigsvar og AI. Alt som ikke finnes er null (aldri en standardverdi). */
export interface ConversationContext {
  doorCode: string | null;
  guideUrl: string | null;
  address: string | null;
  /** Bookingen er bekreftet og nær nok innsjekk til at AI-en kan få se tilgangsinfo. */
  shareAccessWithAi: boolean;
  send: SendMode;
  /** Demomodus: ingenting sendes på ordentlig. */
  demo: boolean;
}

/** Lenke til guiden. Med booking blir den personlig (dørkode og Wi-Fi vises der på innsjekkdagen). */
async function guideUrl(propertyId: string | null, booking?: { orgId: string; id: string; checkOut: Date } | null): Promise<string | null> {
  if (!propertyId) return null;
  try {
    const svc = await getGuidebookService();
    const guide = await svc?.store.getByProperty(propertyId);
    if (!svc || !guide?.published || !guide.shareToken) return null;
    const url = svc.shareUrl(guide.shareToken);
    return booking ? personalGuideUrl(url, booking.orgId, booking.id, booking.checkOut) : url;
  } catch {
    return null;
  }
}

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function conversationContext(access: InboxAccess, conversationId: string): Promise<ConversationContext | null> {
  const today = new Date().toISOString().slice(0, 10);

  if (access.mode === "demo") {
    const s = await (await getRepo()).snapshot();
    const c = s.conversations.find((x) => x.id === conversationId);
    if (!c) return null;
    const b = s.bookings.find((x) => x.id === c.bookingId) ?? null;
    const g = s.guests.find((x) => x.id === c.guestId) ?? null;
    const status = b?.status === "bekreftet" ? "confirmed" : b?.status === "innsjekket" ? "checked_in" : null;
    return {
      doorCode: await readDoorCode(DEMO_ORG_ID, b?.id ?? null),
      guideUrl: await guideUrl(b?.propertyId ?? c.propertyId ?? null, b ? { orgId: DEMO_ORG_ID, id: b.id, checkOut: new Date(b.checkOut) } : null),
      address: null,
      shareAccessWithAi: mayShareAccessInfo({ bookingStatus: status, checkIn: b ? isoDay(b.checkIn) : null, checkOut: b ? isoDay(b.checkOut) : null, today, daysBefore: 2 }),
      send: describeSend({ channel: c.channel, hasChannelThread: true, channelSendingAvailable: true, guestEmail: g?.email, hostEmail: s.user.email }),
      demo: true,
    };
  }

  const { db, orgId } = access;
  const conv = await db.from("conversations").select("id, booking_id, guest_id, property_id, channel, external_thread_id").eq("organization_id", orgId).eq("id", conversationId).maybeSingle();
  if (conv.error || !conv.data) return null;
  const c = conv.data as { booking_id: string | null; guest_id: string | null; property_id: string | null; channel: string; external_thread_id: string | null };
  const [booking, guest] = await Promise.all([
    c.booking_id ? db.from("bookings").select("status, check_in, check_out, property_id").eq("organization_id", orgId).eq("id", c.booking_id).maybeSingle() : Promise.resolve({ data: null }),
    c.guest_id ? db.from("guests").select("email").eq("organization_id", orgId).eq("id", c.guest_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const b = booking.data as { status: string; check_in: string; check_out: string; property_id: string | null } | null;
  const propertyId = c.property_id ?? b?.property_id ?? null;
  const p = propertyId
    ? ((await db.from("properties").select("address_line1, postal_code, city").eq("organization_id", orgId).eq("id", propertyId).maybeSingle()).data as { address_line1: string | null; postal_code: string | null; city: string | null } | null)
    : null;
  const address = p?.address_line1 ? [p.address_line1, [p.postal_code, p.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") : null;
  const channex = readChannelConfig().channex;
  return {
    doorCode: await readDoorCode(orgId, c.booking_id),
    guideUrl: await guideUrl(propertyId, c.booking_id && b ? { orgId, id: c.booking_id, checkOut: new Date(`${b.check_out}T12:00:00Z`) } : null),
    address,
    shareAccessWithAi: mayShareAccessInfo({ bookingStatus: b?.status ?? null, checkIn: b?.check_in ?? null, checkOut: b?.check_out ?? null, today, daysBefore: 2 }),
    send: describeSend({
      channel: c.channel,
      hasChannelThread: Boolean(c.external_thread_id?.startsWith("cx:")),
      channelSendingAvailable: channex.enabled,
      guestEmail: (guest.data as { email: string | null } | null)?.email,
      hostEmail: access.orgEmail ?? access.userEmail,
    }),
    demo: false,
  };
}
