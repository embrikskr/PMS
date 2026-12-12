import { staysOverlap } from "./dates";
import type {
  BookingUpsert,
  ChannelStore,
  ConflictRecord,
  StoredExternalEvent,
  SyncRunRecord,
} from "./store";
import type { ChannelConnection, ChannelId, ProviderId, StayRecord } from "./types";

interface MemBooking extends BookingUpsert {
  id: string;
  status: string;
}

/** Lagring i minnet – for tester og lokal utvikling uten database. */
export class MemoryChannelStore implements ChannelStore {
  connections = new Map<string, ChannelConnection>();
  events = new Map<string, StoredExternalEvent>();
  bookings = new Map<string, MemBooking>();
  conflicts: ConflictRecord[] = [];
  runs: SyncRunRecord[] = [];
  exportTokens = new Map<string, { connectionId: string }>();
  unitNames = new Map<string, string>();
  private seq = 0;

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
      .map((b) => ({
        id: b.id,
        unitId: b.unitId,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        status: b.status,
        kind: b.kind,
        channel: b.channel,
        externalRef: b.externalRef,
        guestName: b.guestName ?? null,
      }));
  }

  async replaceOpenConflicts(orgId: string, unitId: string, conflicts: ConflictRecord[]) {
    this.conflicts = this.conflicts.filter((c) => !(c.organizationId === orgId && c.unitId === unitId));
    this.conflicts.push(...conflicts);
  }

  calendar: (import("./sync/ari").CalendarDay & { unitId: string })[] = [];

  async listCalendar(unitId: string, from: string, to: string) {
    return this.calendar.filter((d) => d.unitId === unitId && d.date >= from && d.date < to);
  }

  async recordSyncRun(run: SyncRunRecord) {
    this.runs.push(run);
  }

  async resolveExportToken(token: string) {
    const t = this.exportTokens.get(token);
    if (!t) return null;
    const c = this.connections.get(t.connectionId);
    if (!c) return null;
    return {
      organizationId: c.organizationId,
      unitId: c.unitId,
      unitName: this.unitNames.get(c.unitId) ?? "Enhet",
      excludeChannel: c.channel,
    };
  }
}
