import { staysOverlap } from "./dates";
import type {
  BookingUpsert,
  ChannelStore,
  ConflictRecord,
  NewConnection,
  StoredConflict,
  StoredExternalEvent,
  SyncRunRecord,
} from "./store";
import type { ChannelConnection, ChannelId, ProviderId, StayRecord } from "./types";

export interface MemBooking extends BookingUpsert {
  id: string;
  status: string;
}

/** Lagring i minnet – for tester og lokal utvikling uten database. */
export class MemoryChannelStore implements ChannelStore {
  connections = new Map<string, ChannelConnection>();
  events = new Map<string, StoredExternalEvent>();
  bookings = new Map<string, MemBooking>();
  /** Bare åpne konflikter; løste ligger i resolvedConflicts. */
  conflicts: StoredConflict[] = [];
  resolvedConflicts: StoredConflict[] = [];
  runs: SyncRunRecord[] = [];
  /** Token → kobling (med kanalfilter) eller enhet (uten). */
  exportTokens = new Map<string, { connectionId?: string; organizationId?: string; unitId?: string }>();
  unitNames = new Map<string, string>();
  ownerEmails = new Map<string, string[]>();
  /** Språk per organisasjon for varsler (tom = norsk). */
  orgLocales = new Map<string, string>();
  protected seq = 0;

  addConnection(c: ChannelConnection): void {
    this.connections.set(c.id, c);
  }

  /** Legg til en booking direkte (f.eks. direktebooking eller manuell blokk). */
  addBooking(b: Omit<MemBooking, "id" | "status"> & { id?: string; status?: string }): string {
    const id = b.id ?? `b${++this.seq}`;
    this.bookings.set(id, { ...b, id, status: b.status ?? "confirmed" });
    return id;
  }

  async listConnections(filter: { provider?: ProviderId; organizationId?: string } = {}) {
    return [...this.connections.values()].filter(
      (c) =>
        (!filter.provider || c.provider === filter.provider) &&
        (!filter.organizationId || c.organizationId === filter.organizationId),
    );
  }

  async getConnection(id: string) {
    return this.connections.get(id) ?? null;
  }

  async updateConnection(id: string, patch: Partial<ChannelConnection>) {
    const c = this.connections.get(id);
    if (c) this.connections.set(id, { ...c, ...patch });
  }

  async createConnection(input: NewConnection) {
    const c: ChannelConnection = { ...input, id: `conn${++this.seq}-${Math.random().toString(36).slice(2, 8)}`, enabled: true, consecutiveFailures: 0 };
    this.connections.set(c.id, c);
    return c;
  }

  async deleteConnection(id: string) {
    this.connections.delete(id);
    for (const k of [...this.events.keys()]) if (k.startsWith(`${id}|`)) this.events.delete(k);
    for (const [t, v] of [...this.exportTokens]) if (v.connectionId === id) this.exportTokens.delete(t);
  }

  async findConnectionByExternalUnit(provider: ProviderId, ref: string) {
    return (
      [...this.connections.values()].find((c) => c.provider === provider && c.channexRoomTypeId === ref) ?? null
    );
  }

  async listExternalEvents(connectionId: string) {
    return [...this.events.values()].filter((e) => e.connectionId === connectionId);
  }

  async upsertExternalEvent(e: StoredExternalEvent) {
    this.events.set(`${e.connectionId}|${e.uid}`, e);
  }

  async deleteExternalEvent(connectionId: string, uid: string) {
    this.events.delete(`${connectionId}|${uid}`);
  }

  async upsertBooking(input: BookingUpsert) {
    const existing = await this.findBookingByExternalRef(input.organizationId, input.channel, input.externalRef);
    const id = existing ?? `b${++this.seq}`;
    this.bookings.set(id, { ...input, id, status: "confirmed" });
    return id;
  }

  async cancelBooking(id: string) {
    const b = this.bookings.get(id);
    if (b) b.status = "cancelled";
  }

  async findBookingByExternalRef(orgId: string, channel: ChannelId, ref: string) {
    for (const b of this.bookings.values()) {
      if (b.organizationId === orgId && b.channel === channel && b.externalRef === ref) return b.id;
    }
    return null;
  }

  async listActiveStays(unitId: string, from: string, to: string): Promise<StayRecord[]> {
    return [...this.bookings.values()]
      .filter(
        (b) =>
          b.unitId === unitId &&
          b.status !== "cancelled" &&
          staysOverlap(b.checkIn, b.checkOut, from, to),
      )
      .map((b) => this.toStay(b));
  }

  async replaceOpenConflicts(orgId: string, unitId: string, conflicts: ConflictRecord[]) {
    const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const wanted = new Map(conflicts.map((c) => [key(c.bookingAId, c.bookingBId), c]));
    const now = new Date().toISOString();
    const keep: StoredConflict[] = [];
    for (const c of this.conflicts) {
      if (c.organizationId !== orgId || c.unitId !== unitId) {
        keep.push(c);
        continue;
      }
      const k = key(c.bookingAId, c.bookingBId);
      const w = wanted.get(k);
      if (w) {
        // Fortsatt en konflikt: behold ID og varslingsstatus, oppdater datoene.
        keep.push({ ...c, severity: w.severity, overlapFrom: w.overlapFrom, overlapTo: w.overlapTo });
        wanted.delete(k);
      } else {
        this.resolvedConflicts.push({ ...c, status: "resolved", resolvedAt: now });
      }
    }
    for (const c of wanted.values()) {
      keep.push({ ...c, id: `k${++this.seq}`, status: "open", detectedAt: now, notifiedAt: null });
    }
    this.conflicts = keep;
  }

  async listConflicts(orgId: string, status?: StoredConflict["status"]) {
    return [...this.conflicts, ...this.resolvedConflicts]
      .filter((c) => c.organizationId === orgId && (!status || c.status === status))
      .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
  }

  async markConflictsNotified(ids: string[], at: string) {
    for (const c of this.conflicts) if (ids.includes(c.id)) c.notifiedAt = at;
  }

  async getStays(ids: string[]): Promise<StayRecord[]> {
    return ids
      .map((id) => this.bookings.get(id))
      .filter((b): b is MemBooking => !!b)
      .map((b) => this.toStay(b));
  }

  protected toStay(b: MemBooking): StayRecord {
    return {
      id: b.id,
      unitId: b.unitId,
      checkIn: b.checkIn,
      checkOut: b.checkOut,
      status: b.status,
      kind: b.kind,
      channel: b.channel,
      externalRef: b.externalRef,
      guestName: b.guestName ?? null,
      source: b.source,
    };
  }

  calendar: (import("./sync/ari").CalendarDay & { unitId: string })[] = [];

  async listCalendar(unitId: string, from: string, to: string) {
    return this.calendar.filter((d) => d.unitId === unitId && d.date >= from && d.date < to);
  }

  async recordSyncRun(run: SyncRunRecord) {
    this.runs.push(run);
  }

  async listSyncRuns(orgId: string, limit: number) {
    return this.runs
      .filter((r) => r.organizationId === orgId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, limit);
  }

  async pruneSyncRuns(before: string) {
    this.runs = this.runs.filter((r) => r.startedAt >= before);
  }

  async getUnitExportToken(orgId: string, unitId: string) {
    for (const [token, v] of this.exportTokens) {
      if (!v.connectionId && v.organizationId === orgId && v.unitId === unitId) return token;
    }
    return null;
  }

  async replaceUnitExportToken(orgId: string, unitId: string, token: string) {
    for (const [t, v] of [...this.exportTokens]) {
      if (!v.connectionId && v.organizationId === orgId && v.unitId === unitId) this.exportTokens.delete(t);
    }
    this.exportTokens.set(token, { organizationId: orgId, unitId });
  }

  async listOwnerEmails(orgId: string) {
    return this.ownerEmails.get(orgId) ?? [];
  }

  async getOrgLocale(orgId: string) {
    return this.orgLocales.get(orgId) ?? null;
  }

  async getUnitName(unitId: string) {
    return this.unitNames.get(unitId) ?? "Enhet";
  }

  async resolveExportToken(token: string) {
    const t = this.exportTokens.get(token);
    if (!t) return null;
    if (t.connectionId) {
      const c = this.connections.get(t.connectionId);
      if (!c) return null;
      return {
        organizationId: c.organizationId,
        unitId: c.unitId,
        unitName: await this.getUnitName(c.unitId),
        excludeChannel: c.channel,
      };
    }
    if (!t.organizationId || !t.unitId) return null;
    return {
      organizationId: t.organizationId,
      unitId: t.unitId,
      unitName: await this.getUnitName(t.unitId),
      excludeChannel: null,
    };
  }
}
