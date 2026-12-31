import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { systemCaller, type AiCaller } from "@/lib/ai/auth";
import { AiErasedMessageError, AiQuotaError } from "@/lib/ai/client";
import { TASKS } from "@/lib/ai/tasks";
import { readDoorCode } from "@/lib/inbox/door-code";
import { hasUnfilled } from "@/lib/inbox/quick-replies";
import { reportError } from "@/lib/observability";
import { decide, mayShareAccessInfo, type Confidence } from "./policy";
import { isSensitive, topicLevel } from "./topics";
import { AutopilotSettingsInput, DEFAULT_AUTOPILOT, rowToSettings, settingsToRow, type AutopilotSettings } from "./settings";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = SupabaseClient<any, any, any>;

export class AutopilotError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const CONFIDENCE_SCORE: Record<Confidence, number> = { high: 0.9, medium: 0.7, low: 0.4 };
const PENDING_AI_STATUSES = ["draft", "queued", "scheduled"];

function fail(error: { message: string } | null) {
  if (error) throw new AutopilotError(error.message, 500);
}

// ---------------------------------------------------------------------------
// Innstillinger
// ---------------------------------------------------------------------------

export async function getAutopilotSettings(db: Db, orgId: string, propertyId?: string | null) {
  let q = db.from("autopilot_settings").select("*").eq("organization_id", orgId);
  q = propertyId ? q.or(`property_id.is.null,property_id.eq.${propertyId}`) : q.is("property_id", null);
  const { data, error } = await q;
  fail(error);
  const orgRow = (data ?? []).find((r) => r.property_id == null);
  const propRow = propertyId ? (data ?? []).find((r) => r.property_id === propertyId) : null;
  const org = orgRow ? rowToSettings(orgRow) : DEFAULT_AUTOPILOT;
  const property = propRow ? rowToSettings(propRow) : null;
  return { org, property, effective: property ?? org };
}

export async function saveAutopilotSettings(
  db: Db,
  orgId: string,
  propertyId: string | null,
  input: unknown,
  userId?: string | null,
): Promise<AutopilotSettings> {
  // Felt som ikke er med i forespørselen beholder verdien de har, så en enkel nivåbryter aldri nullstiller temaene.
  const current = (await getAutopilotSettings(db, orgId, propertyId)).effective;
  const parsed = AutopilotSettingsInput.safeParse({ ...current, ...(input && typeof input === "object" ? input : {}) });
  if (!parsed.success) throw new AutopilotError("Ugyldige innstillinger for AI-svar");
  const row = {
    organization_id: orgId,
    property_id: propertyId,
    ...settingsToRow(parsed.data),
    updated_by: userId && userId !== "demo" ? userId : null,
  };
  // Unik indeks bruker coalesce(property_id), så vi oppdaterer/setter inn manuelt.
  let q = db.from("autopilot_settings").select("id").eq("organization_id", orgId);
  q = propertyId ? q.eq("property_id", propertyId) : q.is("property_id", null);
  const existing = await q.maybeSingle();
  fail(existing.error);
  const res = existing.data
    ? await db.from("autopilot_settings").update(row).eq("id", existing.data.id)
    : await db.from("autopilot_settings").insert(row);
  fail(res.error);
  return parsed.data;
}

/** Standarden og alle eiendommer med egne nivåer. */
export async function listAutopilotSettings(db: Db, orgId: string): Promise<{ org: AutopilotSettings; properties: Record<string, AutopilotSettings> }> {
  const { data, error } = await db.from("autopilot_settings").select("*").eq("organization_id", orgId).limit(5000);
  fail(error);
  const rows = data ?? [];
  const org = rows.find((r) => r.property_id == null);
  return {
    org: org ? rowToSettings(org) : DEFAULT_AUTOPILOT,
    properties: Object.fromEntries(rows.filter((r) => r.property_id != null).map((r) => [r.property_id as string, rowToSettings(r)])),
  };
}

/** Fjern eiendomsoverstyring (da gjelder organisasjonens standard). */
export async function clearPropertyOverride(db: Db, orgId: string, propertyId: string) {
  const { error } = await db.from("autopilot_settings").delete().eq("organization_id", orgId).eq("property_id", propertyId);
  fail(error);
}

// ---------------------------------------------------------------------------
// Svar på en samtale
// ---------------------------------------------------------------------------

export type AutopilotResult =
  | { action: "skipped"; reason: string }
  | {
      action: "draft" | "scheduled" | "queued";
      reason: string;
      messageId: string;
      body: string;
      language: string;
      confidence: Confidence;
      needsHost: boolean;
      scheduledFor?: string;
    };

function isoDay(d: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/**
 * Lager et AI-svar på siste gjestemelding i samtalen. trigger "manual" gir
 * alltid et utkast. "auto" følger nivået kunden har valgt for temaet: av (ingen
 * ting), forslag (utkast) eller sender selv (status queued/scheduled, levert
 * av deliverDueReplies).
 */
export async function replyToConversation(
  db: Db,
  opts: { orgId: string; conversationId: string; caller: AiCaller | null; trigger: "manual" | "auto"; now?: Date; signal?: AbortSignal },
): Promise<AutopilotResult> {
  const now = opts.now ?? new Date();
  const conv = await db
    .from("conversations")
    .select("id, booking_id, guest_id, property_id, channel, ai_autopilot, ai_skipped_message_id, status")
    .eq("organization_id", opts.orgId)
    .eq("id", opts.conversationId)
    .maybeSingle();
  fail(conv.error);
  if (!conv.data) throw new AutopilotError("Samtalen finnes ikke", 404);
  const c = conv.data;

  const msgs = await db
    .from("messages")
    .select("id, direction, sender_type, status, body, language, ai_generated, created_at, sent_at")
    .eq("organization_id", opts.orgId)
    .eq("conversation_id", c.id)
    .order("created_at", { ascending: false })
    .limit(40);
  fail(msgs.error);
  const all = (msgs.data ?? []).reverse();
  const lastInbound = [...all].reverse().find((m) => m.direction === "inbound");
  if (!lastInbound) return { action: "skipped", reason: "Ingen melding fra gjesten å svare på" };

  const after = all.filter((m) => m.created_at > lastInbound.created_at && m.direction === "outbound");
  if (opts.trigger === "auto") {
    if (after.some((m) => !PENDING_AI_STATUSES.includes(m.status))) return { action: "skipped", reason: "Allerede besvart" };
    if (after.some((m) => m.ai_generated && PENDING_AI_STATUSES.includes(m.status))) {
      return { action: "skipped", reason: "Et AI-svar venter allerede" };
    }
    // AI er av for temaet i denne meldingen: ikke bruk et nytt AI-kall på den hver gang cron kjører.
    if (c.ai_skipped_message_id === lastInbound.id) return { action: "skipped", reason: "AI er av for dette temaet" };
  }

  const [booking, guest, property, org] = await Promise.all([
    c.booking_id
      ? db
          .from("bookings")
          .select("status, check_in, check_out, nights, channel, adults, children, pets, arrival_time, guest_note")
          .eq("organization_id", opts.orgId)
          .eq("id", c.booking_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    c.guest_id
      ? db.from("guests").select("first_name, full_name, language, country").eq("organization_id", opts.orgId).eq("id", c.guest_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    c.property_id
      ? db
          .from("properties")
          .select(
            "id, name, type, city, address_line1, postal_code, timezone, check_in_time, check_out_time, max_guests, bedrooms, amenities, house_rules, pets_allowed, smoking_allowed, events_allowed, parking_info, guidebook, wifi_name, wifi_password, access_instructions",
          )
          .eq("organization_id", opts.orgId)
          .eq("id", c.property_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    db.from("organizations").select("name, timezone").eq("id", opts.orgId).maybeSingle(),
  ]);
  for (const r of [booking, guest, property, org]) fail(r.error);
  const b = booking.data;
  const p = property.data;
  const timeZone = p?.timezone || org.data?.timezone || "Europe/Oslo";

  const { effective: settings } = await getAutopilotSettings(db, opts.orgId, c.property_id);
  if (opts.trigger === "auto" && settings.mode === "off") {
    return { action: "skipped", reason: "AI-svar er av" };
  }

  const today = isoDay(now, timeZone);
  const shareAccess = mayShareAccessInfo({
    bookingStatus: b?.status ?? null,
    checkIn: b?.check_in ?? null,
    checkOut: b?.check_out ?? null,
    today,
    daysBefore: settings.shareAccessInfoDaysBefore,
  });

  const facts: Record<string, unknown> = p
    ? {
        adresse: [p.address_line1, p.postal_code, p.city].filter(Boolean).join(", ") || undefined,
        type: p.type,
        checkInTime: p.check_in_time?.slice(0, 5),
        checkOutTime: p.check_out_time?.slice(0, 5),
        maxGjester: p.max_guests,
        soverom: p.bedrooms,
        amenities: p.amenities,
        husregler: p.house_rules,
        dyrTillatt: p.pets_allowed,
        røykingTillatt: p.smoking_allowed,
        festerTillatt: p.events_allowed,
        parkering: p.parking_info,
        guidebok: p.guidebook,
      }
    : {};
  // Tilgangsinfo bare for bekreftet booking nær innsjekk, og bare det som faktisk finnes.
  // Dørkoden leses fra smartlås-laget; finnes den ikke, får AI-en «ukjent» og skal ikke oppgi noen kode.
  const access = p && shareAccess
    ? {
        doorCode: await readDoorCode(opts.orgId, c.booking_id),
        wifiName: p.wifi_name ?? null,
        wifiPassword: p.wifi_password ?? null,
        instructions: p.access_instructions ?? null,
      }
    : null;
  if (p && !shareAccess) {
    facts.adkomst = "Dørkode, nøkkel og wifi sendes nærmere innsjekk. Ikke oppgi dem nå.";
  }

  const history = all
    .filter((m) => m.id !== lastInbound.id && m.status !== "draft" && m.status !== "failed")
    .slice(-20)
    .map((m) => ({ fra: m.direction === "inbound" ? "gjest" : "vert", tekst: m.body.slice(0, 2000), tid: m.sent_at ?? m.created_at }));

  const g = guest.data;
  let ai: Awaited<ReturnType<typeof TASKS.reply.run>>;
  try {
    ai = await TASKS.reply.run(
      {
        guestName: g?.first_name ?? g?.full_name ?? null,
        guestLanguage: g?.language ?? lastInbound.language ?? null,
        propertyName: p?.name ?? null,
        message: lastInbound.body,
        history,
        booking: b
          ? {
              status: b.status,
              checkIn: b.check_in,
              checkOut: b.check_out,
              nights: b.nights,
              channel: b.channel,
              gjester: { voksne: b.adults, barn: b.children, dyr: b.pets },
              ankomsttid: b.arrival_time,
              notatFraGjest: b.guest_note,
            }
          : null,
        propertyFacts: facts,
        access,
        hostName: org.data?.name ?? null,
      },
      { caller: opts.caller, signal: opts.signal },
    );
  } catch (err) {
    // Gjestens melding er slettet/anonymisert: det finnes ikke noe å svare på. Hopp stille over.
    if (err instanceof AiErasedMessageError) return { action: "skipped", reason: "Meldingen er slettet" };
    throw err;
  }
  const data = ai.data as { language: string; needsHost: boolean; confidence: Confidence; topic?: string };

  let body = ai.text;
  if (settings.signature) body = `${body}\n\n${settings.signature}`;

  let action: "draft" | "scheduled" | "queued" = "draft";
  let reason = "Utkast laget på forespørsel";
  let scheduledFor: Date | null = null;
  if (opts.trigger === "auto") {
    const since = new Date(now.getTime() - 24 * 3600_000).toISOString();
    const count = await db
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", opts.orgId)
      .eq("conversation_id", c.id)
      .eq("sender_type", "ai")
      .in("status", ["queued", "scheduled", "sent", "delivered", "read"])
      .gte("created_at", since);
    fail(count.error);
    const decision = decide({
      settings,
      ai: { needsHost: data.needsHost, confidence: data.confidence, topic: data.topic },
      sensitive: isSensitive(lastInbound.body),
      bookingStatus: b?.status ?? null,
      autoRepliesToday: count.count ?? 0,
      now,
      timeZone,
    });
    reason = decision.reason;
    if (decision.action === "skip") {
      const upd = await db.from("conversations").update({ ai_skipped_message_id: lastInbound.id }).eq("organization_id", opts.orgId).eq("id", c.id);
      fail(upd.error);
      return { action: "skipped", reason };
    }
    // Et svar med felt som ikke er fylt ut sendes aldri automatisk.
    if (decision.action === "send" && hasUnfilled(body)) {
      reason = "Svaret har felt som må fylles inn";
    } else if (decision.action === "send") {
      scheduledFor = decision.scheduledFor;
      action = scheduledFor.getTime() - now.getTime() > 60_000 ? "scheduled" : "queued";
    }
  }

  const ins = await db
    .from("messages")
    .insert({
      organization_id: opts.orgId,
      conversation_id: c.id,
      direction: "outbound",
      sender_type: "ai",
      medium: "channel",
      status: action,
      body,
      language: data.language,
      ai_generated: true,
      ai_confidence: CONFIDENCE_SCORE[data.confidence],
      ai_topic: data.topic ?? "other",
      scheduled_for: scheduledFor?.toISOString() ?? null,
    })
    .select("id")
    .single();
  fail(ins.error);

  return {
    action,
    reason,
    messageId: ins.data!.id,
    body,
    language: data.language,
    confidence: data.confidence,
    needsHost: data.needsHost,
    scheduledFor: scheduledFor?.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Rydding: gamle morgenbriefer
// ---------------------------------------------------------------------------

/** Morgenbriefer kan inneholde gjestenavn i fritekst, så de slettes etter 14 dager. */
export const BRIEF_RETENTION_DAYS = 14;
const BRIEF_PURGE_INTERVAL_MS = 60 * 60_000;
const purgeState = globalThis as unknown as { __briefPurgedAt?: number };

/** Dagen (YYYY-MM-DD, UTC) som er eldste brief vi beholder. Alt før den slettes. */
export function briefCutoffDay(now: Date, days = BRIEF_RETENTION_DAYS): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Sletter rader i ai_briefs som er eldre enn 14 dager, for alle organisasjoner. Kalles fra
 * cron-kjøringen for AI-svar (hvert 2.–5. minutt), men gjør selve slettingen høyst én gang i timen.
 * Kaster aldri: en feil her skal ikke stoppe resten av kjøringen. Returnerer antall slettet, eller null når den hoppet over.
 */
export async function purgeOldBriefs(admin: Db, opts: { now?: Date; force?: boolean } = {}): Promise<number | null> {
  const now = opts.now ?? new Date();
  if (!opts.force && purgeState.__briefPurgedAt && now.getTime() - purgeState.__briefPurgedAt < BRIEF_PURGE_INTERVAL_MS) return null;
  try {
    const { error, count } = await admin.from("ai_briefs").delete({ count: "exact" }).lt("day", briefCutoffDay(now));
    if (error) throw new Error(error.message);
    purgeState.__briefPurgedAt = now.getTime();
    return count ?? 0;
  } catch (err) {
    void reportError(err, { area: "cron", job: "ai_briefs_purge" });
    return null;
  }
}

// ---------------------------------------------------------------------------
// Cron: gå gjennom ubesvarte samtaler
// ---------------------------------------------------------------------------

/**
 * Finner samtaler der siste melding er fra gjesten og AI-svar er på, og lager svar. Kjøres hvert 2.–5. minutt med
 * admin-klient. Organisasjoner som har brukt opp månedens AI-kvote hoppes over.
 */
export async function runAutopilotSweep(admin: Db, opts: { now?: Date; limit?: number } = {}) {
  const now = opts.now ?? new Date();
  const since = new Date(now.getTime() - 48 * 3600_000).toISOString();

  const enabled = await admin.from("autopilot_settings").select("organization_id, property_id, mode, reply_delay_minutes");
  fail(enabled.error);
  const settingRows = enabled.data ?? [];
  const orgsWithSettings = new Set(settingRows.filter((r) => r.mode !== "off").map((r) => r.organization_id as string));

  const convs = await admin
    .from("conversations")
    .select("id, organization_id, property_id, ai_autopilot, last_message_at")
    .neq("status", "closed")
    .gte("last_message_at", since)
    .order("last_message_at", { ascending: true })
    .limit(500);
  fail(convs.error);

  const candidates = (convs.data ?? []).filter((c) => orgsWithSettings.has(c.organization_id));
  const results: { conversationId: string; result?: AutopilotResult; error?: string }[] = [];
  const overQuota = new Set<string>();
  for (const c of candidates.slice(0, opts.limit ?? 25)) {
    if (overQuota.has(c.organization_id)) continue;
    // Respekter svarforsinkelsen: vent til siste melding er gammel nok.
    const row =
      settingRows.find((r) => r.organization_id === c.organization_id && r.property_id === c.property_id) ??
      settingRows.find((r) => r.organization_id === c.organization_id && r.property_id == null);
    if (!row || row.mode === "off") continue;
    const delay = (row?.reply_delay_minutes ?? 2) * 60_000;
    const last = await admin
      .from("messages")
      .select("direction, created_at")
      .eq("conversation_id", c.id)
      .neq("status", "draft")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last.error || !last.data || last.data.direction !== "inbound") continue;
    if (now.getTime() - Date.parse(last.data.created_at) < delay) continue;
    try {
      const result = await replyToConversation(admin, { orgId: c.organization_id, conversationId: c.id, caller: systemCaller(admin, c.organization_id), trigger: "auto", now });
      if (result.action !== "skipped") results.push({ conversationId: c.id, result });
    } catch (err) {
      if (err instanceof AiQuotaError) {
        overQuota.add(c.organization_id);
        continue;
      }
      void reportError(err, { area: "ai", step: "auto_reply" });
      results.push({ conversationId: c.id, error: (err as Error).message });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// Levering av planlagte halvautomatiske svar
// ---------------------------------------------------------------------------

export type SendFn = (
  conversationId: string,
  text: string,
  opts: { organizationId: string; senderType: "ai" },
) => Promise<{ status: string; error: string | null }>;

/**
 * Sender AI-svar som står i kø (queued/scheduled) og er klare. Sjekker på nytt
 * rett før sending at temaet fortsatt står på «sender selv» og at ingen har skrevet
 * i samtalen i mellomtiden. Ellers blir svaret et utkast som venter på verten.
 */
export async function deliverDueReplies(admin: Db, send: SendFn, opts: { now?: Date; limit?: number } = {}) {
  const now = opts.now ?? new Date();
  const due = await admin
    .from("messages")
    .select("id, organization_id, conversation_id, body, ai_topic, created_at, scheduled_for")
    .eq("ai_generated", true)
    .eq("direction", "outbound")
    .in("status", ["queued", "scheduled"])
    .or(`scheduled_for.is.null,scheduled_for.lte.${now.toISOString()}`)
    .order("created_at", { ascending: true })
    .limit(opts.limit ?? 50);
  fail(due.error);

  const out = { sent: 0, heldBack: 0, failed: 0 };
  const toDraft = async (id: string, error?: string) => {
    await admin.from("messages").update({ status: "draft", scheduled_for: null, error: error ?? null }).eq("id", id);
  };
  for (const m of due.data ?? []) {
    try {
      const conv = await admin.from("conversations").select("property_id, status").eq("id", m.conversation_id).maybeSingle();
      const { effective } = await getAutopilotSettings(admin, m.organization_id, conv.data?.property_id ?? null);
      const newer = await admin
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", m.conversation_id)
        .neq("id", m.id)
        .neq("status", "draft")
        .gt("created_at", m.created_at);
      if (topicLevel(effective, m.ai_topic) !== "auto" || conv.data?.status === "closed" || (newer.count ?? 0) > 0 || hasUnfilled(m.body)) {
        await toDraft(m.id);
        out.heldBack++;
        continue;
      }
      const res = await send(m.conversation_id, m.body, { organizationId: m.organization_id, senderType: "ai" });
      if (res.status === "failed") {
        // Sendingen feilet (lagret som egen mislykket melding). Behold teksten som utkast til verten.
        await toDraft(m.id, res.error ?? "Sending feilet");
        out.failed++;
      } else {
        await admin.from("messages").delete().eq("id", m.id);
        out.sent++;
      }
    } catch (err) {
      void reportError(err, { area: "ai", step: "deliver_auto_reply" });
      out.failed++;
    }
  }
  return out;
}
