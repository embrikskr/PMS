/**
 * Live-modus: leser kontekst og utfører handlinger direkte mot Supabase.
 * Brukes av cron med service_role-klient, og av dashboardet for forhåndsvisning.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import { isUuid } from "./supabase-store";
import type { AutomationSink, SinkMessage, SinkNotification, SinkTask } from "./engine";
import type { AutoBooking, AutoGuest, AutomationContext, AutoProperty, TaskKind } from "./types";

type Db = SupabaseClient<Database>;

const hhmm = (t: string | null | undefined, fallback: string) => (t ? t.slice(0, 5) : fallback);

export async function loadLiveContext(
  db: Db,
  orgId: string,
  opts: { now: Date; lookbackMs: number; horizonDays?: number; siteUrl: string },
): Promise<AutomationContext> {
  const now = opts.now.getTime();
  const since = new Date(now - opts.lookbackMs).toISOString();
  const day = (offset: number) => new Date(now + offset * 86_400_000).toISOString().slice(0, 10);

  const [org, props, guides, byStay, byChange, inbound, done] = await Promise.all([
    db.from("organizations").select("id, name").eq("id", orgId).single(),
    db.from("properties").select("*, owner:owners(name)").eq("organization_id", orgId),
    db.from("guidebooks").select("property_id, share_token, published").eq("organization_id", orgId),
    // Opphold rundt nå (dekker forskyvninger opptil ±45 dager)
    db.from("bookings").select("*").eq("organization_id", orgId).eq("kind", "reservation").gte("check_out", day(-45)).lte("check_in", day(opts.horizonDays ?? 60)),
    // Nylig opprettet/endret/avbestilt
    db.from("bookings").select("*").eq("organization_id", orgId).eq("kind", "reservation").gte("updated_at", since),
    db.from("messages").select("id, body, created_at, conversation_id, conversation:conversations(booking_id)").eq("organization_id", orgId).eq("direction", "inbound").gte("created_at", since),
    db.from("tasks").select("id, booking_id, property_id, type, title, completed_at").eq("organization_id", orgId).eq("status", "done").gte("completed_at", since),
  ]);
  for (const r of [org, props, guides, byStay, byChange, inbound, done]) if (r.error) throw new Error(r.error.message);

  const bookingRows = new Map([...(byStay.data ?? []), ...(byChange.data ?? [])].map((b) => [b.id, b]));
  const guestIds = [...new Set([...bookingRows.values()].map((b) => b.guest_id).filter(isUuid))];

  const [guestRows, stays, members] = await Promise.all([
    guestIds.length ? db.from("guests").select("*").in("id", guestIds) : Promise.resolve({ data: [], error: null }),
    guestIds.length
      ? db.from("bookings").select("guest_id").eq("organization_id", orgId).in("guest_id", guestIds).in("status", ["confirmed", "checked_in", "checked_out"])
      : Promise.resolve({ data: [], error: null }),
    db.from("organization_members").select("role, profile:profiles(full_name)").eq("organization_id", orgId).eq("role", "owner").limit(1),
  ]);
  const stayCount = new Map<string, number>();
  for (const r of (stays.data ?? []) as { guest_id: string | null }[]) if (r.guest_id) stayCount.set(r.guest_id, (stayCount.get(r.guest_id) ?? 0) + 1);

  const guideUrl = new Map((guides.data ?? []).filter((g) => g.published).map((g) => [g.property_id, `${opts.siteUrl}/guide/${g.share_token}`]));

  // Fast renholder per eiendom = siste person som fikk en vaskeoppgave der.
  const cleaners = await db
    .from("tasks")
    .select("property_id, assignee_name")
    .eq("organization_id", orgId)
    .eq("type", "cleaning")
    .not("assignee_name", "is", null)
    .order("created_at", { ascending: false })
    .limit(200);
  const cleanerOf = new Map<string, string>();
  for (const t of cleaners.data ?? []) if (t.property_id && t.assignee_name && !cleanerOf.has(t.property_id)) cleanerOf.set(t.property_id, t.assignee_name);

  const properties: AutoProperty[] = (props.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    city: p.city,
    address: [p.address_line1, p.postal_code, p.city].filter(Boolean).join(", ") || null,
    timezone: p.timezone || "Europe/Oslo",
    checkInTime: hhmm(p.check_in_time, "15:00"),
    checkOutTime: hhmm(p.check_out_time, "11:00"),
    wifiName: p.wifi_name,
    wifiPassword: p.wifi_password,
    accessInstructions: p.access_instructions,
    parkingInfo: p.parking_info,
    doorCode: null,
    cleaner: cleanerOf.get(p.id) ?? null,
    owner: (p.owner as { name?: string } | null)?.name ?? null,
    guidebookUrl: guideUrl.get(p.id) ?? null,
  }));

  const guests: AutoGuest[] = (guestRows.data ?? []).map((g) => ({
    id: g.id,
    firstName: g.first_name ?? g.full_name?.split(" ")[0] ?? "",
    lastName: g.last_name ?? undefined,
    email: g.email,
    phone: g.phone,
    language: (g.language || "nb").slice(0, 2),
    country: g.country,
    stays: stayCount.get(g.id) ?? 1,
    tags: g.tags,
  }));

  const bookings: AutoBooking[] = [...bookingRows.values()].map((b) => ({
    id: b.id,
    code: b.confirmation_code,
    propertyId: b.property_id,
    guestId: b.guest_id,
    channel: b.channel,
    status: b.status,
    checkIn: b.check_in,
    checkOut: b.check_out,
    nights: b.nights ?? 0,
    adults: b.adults,
    children: b.children,
    total: Number(b.total_amount),
    paid: Number(b.paid_amount),
    currency: b.currency,
    bookedAt: b.confirmed_at ?? b.booked_at,
    cancelledAt: b.cancelled_at,
  }));

  const owner = (members.data?.[0]?.profile as { full_name?: string | null } | null)?.full_name;

  return {
    orgId,
    orgName: org.data!.name,
    hostName: owner?.split(" ")[0] || org.data!.name,
    properties,
    guests,
    bookings,
    messages: (inbound.data ?? []).map((m) => ({
      id: m.id,
      body: m.body,
      receivedAt: m.created_at,
      conversationId: m.conversation_id,
      bookingId: (m.conversation as { booking_id: string | null } | null)?.booking_id ?? null,
    })),
    completedTasks: (done.data ?? []).map((t) => ({
      id: t.id,
      bookingId: t.booking_id,
      propertyId: t.property_id,
      type: t.type as TaskKind,
      title: t.title,
      completedAt: t.completed_at!,
    })),
  };
}

/** Sender en ferdig melding i en samtale (innboksens utsending: kanal, e-post eller SMS). */
export type Deliver = (conversationId: string, body: string, opts: { medium: SinkMessage["medium"]; templateId?: string | null }) => Promise<{ id: string }>;

export class SupabaseSink implements AutomationSink {
  constructor(
    private db: Db,
    private orgId: string,
    public personalize?: AutomationSink["personalize"],
    /** Uten deliver legges meldingen i køen som status 'queued'. */
    private deliver?: Deliver,
  ) {}

  private async conversationFor(m: SinkMessage): Promise<string> {
    if (isUuid(m.conversationId)) return m.conversationId;
    if (m.booking && isUuid(m.booking.id)) {
      const { data } = await this.db
        .from("conversations")
        .select("id")
        .eq("organization_id", this.orgId)
        .eq("booking_id", m.booking.id)
        .order("created_at")
        .limit(1)
        .maybeSingle();
      if (data) return data.id;
    }
    const { data, error } = await this.db
      .from("conversations")
      .insert({
        organization_id: this.orgId,
        booking_id: isUuid(m.booking?.id) ? m.booking!.id : null,
        guest_id: isUuid(m.guest?.id) ? m.guest!.id : null,
        property_id: isUuid(m.property?.id) ? m.property!.id : null,
        channel: m.booking?.channel ?? "direct",
        subject: m.subject ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return data.id;
  }

  /** Lagrer en melding som allerede er sendt (e-post til direktegjest) i samtalen, uten å sende den igjen. */
  async recordSent(m: SinkMessage) {
    const conversationId = await this.conversationFor(m);
    const { data, error } = await this.db
      .from("messages")
      .insert({
        organization_id: this.orgId,
        conversation_id: conversationId,
        direction: "outbound",
        sender_type: "system",
        medium: m.medium,
        status: "sent",
        body: m.subject ? `${m.subject}\n\n${m.body}` : m.body,
        language: m.guest?.language ?? null,
        template_id: isUuid(m.templateId) ? m.templateId : null,
        ai_generated: false,
        sent_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ref: data.id };
  }

  async sendMessage(m: SinkMessage) {
    const conversationId = await this.conversationFor(m);
    const body = m.subject && m.medium === "email" ? `${m.subject}\n\n${m.body}` : m.body;
    if (!m.draft && this.deliver) {
      const sent = await this.deliver(conversationId, body, { medium: m.medium, templateId: isUuid(m.templateId) ? m.templateId : null });
      return { ref: sent.id };
    }
    // Utkast til godkjenning, eller uten utsending satt opp: lagres i innboksen som 'draft' / 'queued'.
    const { data, error } = await this.db
      .from("messages")
      .insert({
        organization_id: this.orgId,
        conversation_id: conversationId,
        direction: "outbound",
        sender_type: "system",
        medium: m.medium,
        status: m.draft ? "draft" : "queued",
        body,
        language: m.guest?.language ?? null,
        template_id: isUuid(m.templateId) ? m.templateId : null,
        ai_generated: false,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ref: data.id };
  }

  async createTask(t: SinkTask) {
    // Databasen lager allerede vaskeoppgave ved bekreftet booking (auto_cleaning_tasks); ikke lag to.
    if (t.type === "cleaning" && isUuid(t.bookingId)) {
      const { data } = await this.db.from("tasks").select("id").eq("organization_id", this.orgId).eq("booking_id", t.bookingId).eq("type", "cleaning").limit(1);
      if (data?.length) return { ref: data[0].id };
    }
    const { data, error } = await this.db
      .from("tasks")
      .insert({
        organization_id: this.orgId,
        property_id: t.propertyId,
        booking_id: isUuid(t.bookingId) ? t.bookingId : null,
        type: t.type,
        title: t.title,
        description: t.description ?? null,
        priority: t.priority,
        due_at: t.due.toISOString(),
        assignee_name: t.assignee ?? null,
        checklist: t.checklist.map((label) => ({ label, done: false })) as unknown as Json,
        auto_created: true,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ref: data.id };
  }

  async notify(n: SinkNotification) {
    const { data, error } = await this.db
      .from("notifications")
      .insert({
        organization_id: this.orgId,
        recipient: n.to,
        via: n.via,
        title: n.title,
        body: n.body,
        link: isUuid(n.bookingId) ? `/app/bookinger/${n.bookingId}` : null,
        booking_id: isUuid(n.bookingId) ? n.bookingId : null,
        property_id: isUuid(n.propertyId) ? n.propertyId : null,
        automation_id: isUuid(n.automationId) ? n.automationId : null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ref: data.id };
  }

  async addTag(target: "guest" | "booking", id: string, tag: string) {
    if (target === "guest") {
      const { data } = await this.db.from("guests").select("tags").eq("id", id).eq("organization_id", this.orgId).single();
      const tags = new Set(data?.tags ?? []);
      tags.add(tag);
      const { error } = await this.db.from("guests").update({ tags: [...tags] }).eq("id", id).eq("organization_id", this.orgId);
      if (error) throw new Error(error.message);
    } else {
      const { data } = await this.db.from("bookings").select("internal_note").eq("id", id).eq("organization_id", this.orgId).single();
      const note = data?.internal_note ?? "";
      if (note.includes(`#${tag}`)) return;
      const { error } = await this.db.from("bookings").update({ internal_note: `#${tag} ${note}`.trim() }).eq("id", id).eq("organization_id", this.orgId);
      if (error) throw new Error(error.message);
    }
  }
}
