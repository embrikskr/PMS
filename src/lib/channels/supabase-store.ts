import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingUpsert,
  ChannelStore,
  ConflictRecord,
  StoredExternalEvent,
  SyncRunRecord,
} from "./store";
import type { CalendarDay } from "./sync/ari";
import type { ChannelConnection, ChannelId, ProviderId, StayRecord } from "./types";

/**
 * Kolonnenavn i tabeller som eies av database-tråden. Samlet her så de er
 * lette å rette om skjemaet endres.
 */
export const DB = {
  bookings: "bookings",
  units: "units",
  guests: "guests",
  bookingCols: {
    id: "id",
    organizationId: "organization_id",
    propertyId: "property_id",
    unitId: "unit_id",
    guestId: "guest_id",
    checkIn: "check_in",
    checkOut: "check_out",
    status: "status",
    kind: "kind",
    channel: "channel",
    source: "source",
    externalRef: "external_ref",
    adults: "adults",
    children: "children",
    currency: "currency",
    totalAmount: "total_amount",
    guestNote: "guest_note",
    internalNote: "internal_note",
    raw: "raw",
    cancelledAt: "cancelled_at",
  },
  /** Status vi gir bookinger fra kanalene. */
  importedStatus: "confirmed",
  cancelledStatus: "cancelled",
  /** Statuser som ikke opptar enheten. */
  inactiveStatuses: ["cancelled", "no_show", "inquiry"],
} as const;

/** Lager en klient med service_role. Brukes kun på serveren (cron, webhooks, eksport). */
export function createServiceSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Mangler NEXT_PUBLIC_SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

type Row = Record<string, unknown>;

function rowToConnection(r: Row): ChannelConnection {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    propertyId: (r.property_id as string) ?? null,
    unitId: r.unit_id as string,
    provider: r.provider as ProviderId,
    channel: r.channel as ChannelId,
    enabled: r.enabled as boolean,
    icalImportUrl: (r.ical_import_url as string) ?? null,
    channexPropertyId: (r.channex_property_id as string) ?? null,
    channexRoomTypeId: (r.channex_room_type_id as string) ?? null,
    channexRatePlanId: (r.channex_rate_plan_id as string) ?? null,
    etag: (r.etag as string) ?? null,
    lastModified: (r.last_modified as string) ?? null,
    lastSyncedAt: (r.last_synced_at as string) ?? null,
    lastError: (r.last_error as string) ?? null,
  };
}

const CONNECTION_PATCH_COLS: Partial<Record<keyof ChannelConnection, string>> = {
  enabled: "enabled",
  icalImportUrl: "ical_import_url",
  channexPropertyId: "channex_property_id",
  channexRoomTypeId: "channex_room_type_id",
  channexRatePlanId: "channex_rate_plan_id",
  etag: "etag",
  lastModified: "last_modified",
  lastSyncedAt: "last_synced_at",
  lastError: "last_error",
};

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

export class SupabaseChannelStore implements ChannelStore {
  constructor(private readonly db: SupabaseClient) {}

  async listConnections(filter: { provider?: ProviderId; organizationId?: string } = {}) {
    let q = this.db.from("channel_connections").select("*");
    if (filter.provider) q = q.eq("provider", filter.provider);
    if (filter.organizationId) q = q.eq("organization_id", filter.organizationId);
    return (check(await q, "listConnections") as Row[]).map(rowToConnection);
  }

  async getConnection(id: string) {
    const r = check(await this.db.from("channel_connections").select("*").eq("id", id).maybeSingle(), "getConnection");
    return r ? rowToConnection(r as Row) : null;
  }

  async updateConnection(id: string, patch: Partial<ChannelConnection>) {
    const row: Row = {};
    for (const [k, v] of Object.entries(patch)) {
      const col = CONNECTION_PATCH_COLS[k as keyof ChannelConnection];
      if (col) row[col] = v;
    }
    if (Object.keys(row).length === 0) return;
    check(await this.db.from("channel_connections").update(row).eq("id", id), "updateConnection");
  }

  async findConnectionByExternalUnit(provider: ProviderId, ref: string) {
    const r = check(
      await this.db
        .from("channel_connections")
        .select("*")
        .eq("provider", provider)
        .eq("channex_room_type_id", ref)
        .limit(1)
        .maybeSingle(),
      "findConnectionByExternalUnit",
    );
    return r ? rowToConnection(r as Row) : null;
  }

  async listExternalEvents(connectionId: string): Promise<StoredExternalEvent[]> {
    const rows = check(
      await this.db.from("channel_external_events").select("*").eq("connection_id", connectionId),
      "listExternalEvents",
    ) as Row[];
    return rows.map((r) => ({
      connectionId: r.connection_id as string,
      uid: r.uid as string,
      checkIn: r.check_in as string,
      checkOut: r.check_out as string,
      summary: (r.summary as string) ?? null,
      description: (r.description as string) ?? null,
      kind: r.kind as StoredExternalEvent["kind"],
      hash: r.hash as string,
      bookingId: (r.booking_id as string) ?? null,
    }));
  }

  async upsertExternalEvent(e: StoredExternalEvent) {
    const conn = await this.getConnection(e.connectionId);
    if (!conn) throw new Error("Ukjent kobling");
    check(
      await this.db.from("channel_external_events").upsert(
        {
          connection_id: e.connectionId,
          uid: e.uid,
          organization_id: conn.organizationId,
          check_in: e.checkIn,
          check_out: e.checkOut,
          summary: e.summary,
          description: e.description,
          kind: e.kind,
          hash: e.hash,
          booking_id: e.bookingId,
        },
        { onConflict: "connection_id,uid" },
      ),
      "upsertExternalEvent",
    );
  }

  async deleteExternalEvent(connectionId: string, uid: string) {
    check(
      await this.db.from("channel_external_events").delete().eq("connection_id", connectionId).eq("uid", uid),
      "deleteExternalEvent",
    );
  }

  async upsertBooking(input: BookingUpsert): Promise<string> {
    const c = DB.bookingCols;
    const row: Row = {
      [c.organizationId]: input.organizationId,
      [c.propertyId]: input.propertyId,
      [c.unitId]: input.unitId,
      [c.checkIn]: input.checkIn,
      [c.checkOut]: input.checkOut,
      [c.status]: DB.importedStatus,
      [c.kind]: input.kind,
      [c.channel]: input.channel,
      [c.source]: input.source,
      [c.externalRef]: input.externalRef,
    };
    const optional: [string, unknown][] = [
      [c.adults, input.adults],
      [c.children, input.children],
      [c.currency, input.currency],
      [c.totalAmount, input.amount],
      [c.guestNote, input.guestNote],
      [c.internalNote, input.internalNote],
      [c.raw, input.raw],
    ];
    for (const [col, v] of optional) if (v !== undefined && v !== null) row[col] = v;
    const guestId = await this.upsertGuest(input);
    if (guestId) row[c.guestId] = guestId;
    const data = check(
      await this.db
        .from(DB.bookings)
        .upsert(row, { onConflict: `${c.organizationId},${c.channel},${c.externalRef}` })
        .select(c.id)
        .single(),
      "upsertBooking",
    ) as Row;
    return data[c.id] as string;
  }

  /** Lager gjest når kanalen gir oss navn/e-post (Channex). iCal gir ingen gjestedata. */
  private async upsertGuest(input: BookingUpsert): Promise<string | null> {
    if (!input.guestName && !input.guestEmail) return null;
    if (input.guestEmail) {
      const found = await this.db
        .from(DB.guests)
        .select("id")
        .eq("organization_id", input.organizationId)
        .eq("email", input.guestEmail)
        .limit(1)
        .maybeSingle();
      if (!found.error && found.data) return (found.data as Row).id as string;
    }
    const [firstName, ...rest] = (input.guestName ?? "").trim().split(/\s+/);
    const res = await this.db
      .from(DB.guests)
      .insert({
        organization_id: input.organizationId,
        // full_name er generert i databasen; vi skriver fornavn/etternavn.
        first_name: firstName || null,
        last_name: rest.join(" ") || null,
        email: input.guestEmail ?? null,
        phone: input.guestPhone ?? null,
      })
      .select("id")
      .single();
    // Gjestetabellen kan ha et annet format; bookingen er viktigere enn gjesten.
    if (res.error) return null;
    return (res.data as Row).id as string;
  }

  async cancelBooking(id: string) {
    check(
      await this.db.from(DB.bookings).update({
          [DB.bookingCols.status]: DB.cancelledStatus,
          [DB.bookingCols.cancelledAt]: new Date().toISOString(),
        }).eq(DB.bookingCols.id, id),
      "cancelBooking",
    );
  }

  async findBookingByExternalRef(orgId: string, channel: ChannelId, ref: string) {
    const c = DB.bookingCols;
    const r = check(
      await this.db
        .from(DB.bookings)
        .select(c.id)
        .eq(c.organizationId, orgId)
        .eq(c.channel, channel)
        .eq(c.externalRef, ref)
        .maybeSingle(),
      "findBookingByExternalRef",
    ) as Row | null;
    return r ? (r[c.id] as string) : null;
  }

  async listActiveStays(unitId: string, from: string, to: string): Promise<StayRecord[]> {
    const c = DB.bookingCols;
    const rows = check(
      await this.db
        .from(DB.bookings)
        .select(`${c.id},${c.unitId},${c.checkIn},${c.checkOut},${c.status},${c.kind},${c.channel},${c.externalRef}`)
        .eq(c.unitId, unitId)
        .lt(c.checkIn, to)
        .gt(c.checkOut, from)
        .not(c.status, "in", `(${DB.inactiveStatuses.join(",")})`),
      "listActiveStays",
    ) as Row[];
    return rows.map((r) => ({
      id: r[c.id] as string,
      unitId: r[c.unitId] as string,
      checkIn: r[c.checkIn] as string,
      checkOut: r[c.checkOut] as string,
      status: r[c.status] as string,
      kind: r[c.kind] as StayRecord["kind"],
      channel: r[c.channel] as ChannelId,
      externalRef: (r[c.externalRef] as string) ?? null,
    }));
  }

  async replaceOpenConflicts(orgId: string, unitId: string, conflicts: ConflictRecord[]) {
    const open = check(
      await this.db
        .from("booking_conflicts")
        .select("id,booking_a_id,booking_b_id")
        .eq("organization_id", orgId)
        .eq("unit_id", unitId)
        .eq("status", "open"),
      "replaceOpenConflicts",
    ) as Row[];
    const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const wanted = new Map(conflicts.map((c) => [key(c.bookingAId, c.bookingBId), c]));
    const existing = new Set<string>();
    const resolve: string[] = [];
    for (const r of open) {
      const k = key(r.booking_a_id as string, r.booking_b_id as string);
      if (wanted.has(k)) existing.add(k);
      else resolve.push(r.id as string);
    }
    if (resolve.length) {
      check(
        await this.db
          .from("booking_conflicts")
          .update({ status: "resolved", resolved_at: new Date().toISOString() })
          .in("id", resolve),
        "resolveConflicts",
      );
    }
    const inserts = [...wanted.entries()]
      .filter(([k]) => !existing.has(k))
      .map(([, c]) => {
        const [a, b] = c.bookingAId < c.bookingBId ? [c.bookingAId, c.bookingBId] : [c.bookingBId, c.bookingAId];
        return {
          organization_id: c.organizationId,
          unit_id: c.unitId,
          booking_a_id: a,
          booking_b_id: b,
          severity: c.severity,
          overlap_from: c.overlapFrom,
          overlap_to: c.overlapTo,
        };
      });
    if (inserts.length) {
      check(await this.db.from("booking_conflicts").insert(inserts), "insertConflicts");
    }
  }

  async recordSyncRun(run: SyncRunRecord) {
    check(
      await this.db.from("channel_sync_runs").insert({
        organization_id: run.organizationId,
        connection_id: run.connectionId,
        provider: run.provider,
        started_at: run.startedAt,
        finished_at: run.finishedAt,
        ok: run.ok,
        created_count: run.created,
        updated_count: run.updated,
        cancelled_count: run.cancelled,
        conflict_count: run.conflicts,
        error: run.error ?? null,
      }),
      "recordSyncRun",
    );
  }

  async listCalendar(unitId: string, from: string, to: string): Promise<CalendarDay[]> {
    const rows = check(
      await this.db
        .from("unit_calendar")
        .select("date,price,min_stay,closed")
        .eq("unit_id", unitId)
        .gte("date", from)
        .lt("date", to),
      "listCalendar",
    ) as Row[];
    return rows.map((r) => ({
      date: r.date as string,
      price: r.price == null ? null : Number(r.price).toFixed(2),
      minStay: (r.min_stay as number) ?? null,
      closed: !!r.closed,
    }));
  }

  async resolveExportToken(token: string) {
    const t = check(
      await this.db
        .from("ical_export_tokens")
        .select("organization_id,unit_id,exclude_channel,revoked_at")
        .eq("token", token)
        .maybeSingle(),
      "resolveExportToken",
    ) as Row | null;
    if (!t || t.revoked_at) return null;
    const unit = check(
      await this.db.from(DB.units).select("name").eq("id", t.unit_id as string).maybeSingle(),
      "unitName",
    ) as Row | null;
    return {
      organizationId: t.organization_id as string,
      unitId: t.unit_id as string,
      unitName: (unit?.name as string) ?? "Enhet",
      excludeChannel: (t.exclude_channel as ChannelId) ?? null,
    };
  }
}
