import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingUpsert,
  ChannelStore,
  ConflictRecord,
  NewConnection,
  StoredConflict,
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

const STAY_COLS = "id,unit_id,check_in,check_out,status,kind,channel,source,external_ref,confirmation_code,guest:guests(full_name)";

function rowToStay(r: Row): StayRecord {
  const guest = (Array.isArray(r.guest) ? r.guest[0] : r.guest) as { full_name?: string | null } | null | undefined;
  return {
    id: r.id as string,
    unitId: r.unit_id as string,
    checkIn: r.check_in as string,
    checkOut: r.check_out as string,
    status: r.status as string,
    kind: r.kind as StayRecord["kind"],
    channel: r.channel as ChannelId,
    externalRef: (r.external_ref as string) ?? null,
    source: (r.source as string) ?? null,
    code: (r.confirmation_code as string) ?? null,
    guestName: guest?.full_name ?? null,
  };
}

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
    lastAttemptAt: (r.last_attempt_at as string) ?? null,
    consecutiveFailures: (r.consecutive_failures as number) ?? 0,
    failureNotifiedAt: (r.failure_notified_at as string) ?? null,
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
  lastAttemptAt: "last_attempt_at",
  consecutiveFailures: "consecutive_failures",
  failureNotifiedAt: "failure_notified_at",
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

  async createConnection(input: NewConnection) {
    const res = await this.db
      .from("channel_connections")
      .insert({
        organization_id: input.organizationId,
        property_id: input.propertyId,
        unit_id: input.unitId,
        provider: input.provider,
        channel: input.channel,
        ical_import_url: input.icalImportUrl ?? null,
      })
      .select("*")
      .single();
    if (res.error) {
      // 23505 = brudd på unik indeks: samme kanal eller samme adresse finnes fra før.
      if ((res.error as { code?: string }).code === "23505") {
        throw new Error("Denne kalenderen er allerede koblet til eiendommen.");
      }
      throw new Error(`createConnection: ${res.error.message}`);
    }
    return rowToConnection(res.data as Row);
  }

  async deleteConnection(id: string) {
    check(await this.db.from("channel_connections").delete().eq("id", id), "deleteConnection");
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
    // Indeksen på (organisasjon, kanal, ekstern ref) er delvis (where external_ref is not null),
    // og kan derfor ikke brukes som ON CONFLICT-mål via PostgREST. Slå opp først.
    const existing = await this.findBookingByExternalRef(input.organizationId, input.channel, input.externalRef);
    // Gjesten er slettet/anonymisert (personvern): kanalen skal ikke fylle persondata inn igjen.
    const anonymized = existing ? await this.guestIsAnonymized(existing) : false;
    if (anonymized) {
      delete row[c.guestNote];
      delete row[c.raw];
    } else {
      const guestId = await this.upsertGuest(input);
      if (guestId) row[c.guestId] = guestId;
    }
    if (existing) {
      row[c.cancelledAt] = null;
      check(await this.db.from(DB.bookings).update(row).eq(c.id, existing), "upsertBooking");
      return existing;
    }
    const res = await this.db.from(DB.bookings).insert(row).select(c.id).single();
    if (res.error) {
      // To synker samtidig: den andre vant. Bruk raden som finnes.
      if ((res.error as { code?: string }).code === "23505") {
        const again = await this.findBookingByExternalRef(input.organizationId, input.channel, input.externalRef);
        if (again) return again;
      }
      throw new Error(`upsertBooking: ${res.error.message}`);
    }
    return (res.data as Row)[c.id] as string;
  }

  /** Er gjesten på denne bookingen anonymisert (guests.anonymized_at satt)? Mangler kolonnen: nei. */
  private async guestIsAnonymized(bookingId: string): Promise<boolean> {
    const c = DB.bookingCols;
    const b = await this.db.from(DB.bookings).select(c.guestId).eq(c.id, bookingId).maybeSingle();
    const guestId = (b.data as Row | null)?.[c.guestId] as string | null | undefined;
    if (b.error || !guestId) return false;
    const g = await this.db.from(DB.guests).select("anonymized_at").eq("id", guestId).maybeSingle();
    if (g.error) return false;
    return Boolean((g.data as Row | null)?.anonymized_at);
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
        .select(STAY_COLS)
        .eq(c.unitId, unitId)
        .lt(c.checkIn, to)
        .gt(c.checkOut, from)
        .not(c.status, "in", `(${DB.inactiveStatuses.join(",")})`),
      "listActiveStays",
    ) as Row[];
    return rows.map(rowToStay);
  }

  async getStays(ids: string[]): Promise<StayRecord[]> {
    if (ids.length === 0) return [];
    const rows = check(await this.db.from(DB.bookings).select(STAY_COLS).in(DB.bookingCols.id, ids), "getStays") as Row[];
    return rows.map(rowToStay);
  }

  async listConflicts(orgId: string, status?: StoredConflict["status"]): Promise<StoredConflict[]> {
    let q = this.db.from("booking_conflicts").select("*").eq("organization_id", orgId);
    if (status) q = q.eq("status", status);
    const rows = check(await q.order("detected_at", { ascending: false }).limit(200), "listConflicts") as Row[];
    return rows.map((r) => ({
      id: r.id as string,
      organizationId: r.organization_id as string,
      unitId: r.unit_id as string,
      severity: r.severity as StoredConflict["severity"],
      bookingAId: r.booking_a_id as string,
      bookingBId: r.booking_b_id as string,
      overlapFrom: r.overlap_from as string,
      overlapTo: r.overlap_to as string,
      status: r.status as StoredConflict["status"],
      detectedAt: r.detected_at as string,
      resolvedAt: (r.resolved_at as string) ?? null,
      notifiedAt: (r.notified_at as string) ?? null,
    }));
  }

  async markConflictsNotified(ids: string[], at: string) {
    if (ids.length === 0) return;
    check(await this.db.from("booking_conflicts").update({ notified_at: at }).in("id", ids), "markConflictsNotified");
  }

  async replaceOpenConflicts(orgId: string, unitId: string, conflicts: ConflictRecord[]) {
    const open = check(
      await this.db
        .from("booking_conflicts")
        .select("id,booking_a_id,booking_b_id,overlap_from,overlap_to,severity")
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
      const w = wanted.get(k);
      if (!w) {
        resolve.push(r.id as string);
        continue;
      }
      existing.add(k);
      // Datoene på et av oppholdene er endret: hold overlappet à jour.
      if (r.overlap_from !== w.overlapFrom || r.overlap_to !== w.overlapTo || r.severity !== w.severity) {
        check(
          await this.db
            .from("booking_conflicts")
            .update({ overlap_from: w.overlapFrom, overlap_to: w.overlapTo, severity: w.severity })
            .eq("id", r.id as string),
          "updateConflict",
        );
      }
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

  async listSyncRuns(orgId: string, limit: number): Promise<SyncRunRecord[]> {
    const rows = check(
      await this.db
        .from("channel_sync_runs")
        .select("*")
        .eq("organization_id", orgId)
        .order("started_at", { ascending: false })
        .limit(limit),
      "listSyncRuns",
    ) as Row[];
    return rows.map((r) => ({
      connectionId: r.connection_id as string,
      organizationId: r.organization_id as string,
      provider: r.provider as ProviderId,
      startedAt: r.started_at as string,
      finishedAt: r.finished_at as string,
      ok: r.ok as boolean,
      created: r.created_count as number,
      updated: r.updated_count as number,
      cancelled: r.cancelled_count as number,
      conflicts: r.conflict_count as number,
      error: (r.error as string) ?? null,
    }));
  }

  async pruneSyncRuns(before: string) {
    check(await this.db.from("channel_sync_runs").delete().lt("started_at", before), "pruneSyncRuns");
  }

  async getUnitExportToken(orgId: string, unitId: string) {
    const rows = check(
      await this.db
        .from("ical_export_tokens")
        .select("token")
        .eq("organization_id", orgId)
        .eq("unit_id", unitId)
        .is("connection_id", null)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(1),
      "getUnitExportToken",
    ) as Row[];
    return (rows[0]?.token as string) ?? null;
  }

  async replaceUnitExportToken(orgId: string, unitId: string, token: string) {
    check(
      await this.db
        .from("ical_export_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("organization_id", orgId)
        .eq("unit_id", unitId)
        .is("connection_id", null)
        .is("revoked_at", null),
      "revokeExportToken",
    );
    check(
      await this.db.from("ical_export_tokens").insert({ organization_id: orgId, unit_id: unitId, token, label: "Eksport" }),
      "createExportToken",
    );
  }

  async listOwnerEmails(orgId: string): Promise<string[]> {
    const members = check(
      await this.db.from("organization_members").select("user_id").eq("organization_id", orgId).eq("role", "owner"),
      "listOwners",
    ) as Row[];
    const ids = members.map((m) => m.user_id as string);
    if (ids.length === 0) return [];
    const profiles = check(await this.db.from("profiles").select("id,email").in("id", ids), "ownerProfiles") as Row[];
    const emails = new Map(profiles.filter((p) => p.email).map((p) => [p.id as string, p.email as string]));
    // Profilen kan mangle e-post; da spør vi auth direkte.
    for (const id of ids) {
      if (emails.has(id)) continue;
      const res = await this.db.auth.admin.getUserById(id).catch(() => null);
      const email = res?.data?.user?.email;
      if (email) emails.set(id, email);
    }
    return [...new Set(emails.values())];
  }

  async getOrgLocale(orgId: string): Promise<string | null> {
    const res = await this.db.from("organizations").select("locale").eq("id", orgId).maybeSingle();
    if (res.error || !res.data) return null;
    return ((res.data as Row).locale as string | null) ?? null;
  }

  async getUnitName(unitId: string): Promise<string> {
    const res = await this.db.from(DB.units).select("name, property:properties(name)").eq("id", unitId).maybeSingle();
    if (res.error || !res.data) return "Enhet";
    const row = res.data as unknown as { name: string | null; property: { name: string | null } | { name: string | null }[] | null };
    const property = Array.isArray(row.property) ? row.property[0] : row.property;
    return property?.name || row.name || "Enhet";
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
    return {
      organizationId: t.organization_id as string,
      unitId: t.unit_id as string,
      unitName: await this.getUnitName(t.unit_id as string),
      excludeChannel: (t.exclude_channel as ChannelId) ?? null,
    };
  }
}
