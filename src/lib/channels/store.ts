import type { SnapshotEvent } from "./provider";
import type { CalendarDay } from "./sync/ari";
import type {
  BookingKind,
  ChannelConnection,
  ChannelId,
  ISODate,
  ProviderId,
  StayRecord,
} from "./types";

/** En importert iCal-hendelse slik vi husket den fra forrige synk. */
export interface StoredExternalEvent extends SnapshotEvent {
  connectionId: string;
  bookingId: string | null;
}

export interface BookingUpsert {
  organizationId: string;
  propertyId: string | null;
  unitId: string;
  channel: ChannelId;
  source: ProviderId;
  externalRef: string;
  checkIn: ISODate;
  checkOut: ISODate;
  kind: BookingKind;
  guestName?: string | null;
  guestEmail?: string | null;
  guestPhone?: string | null;
  adults?: number | null;
  children?: number | null;
  amount?: string | null;
  currency?: string | null;
  /** Melding fra gjesten (Channex). */
  guestNote?: string | null;
  /** Intern merknad, f.eks. SUMMARY fra iCal. */
  internalNote?: string | null;
  /** Rådata fra kanalen. */
  raw?: unknown;
}

export interface ConflictRecord {
  organizationId: string;
  unitId: string;
  severity: "double_booking" | "possible_echo";
  bookingAId: string;
  bookingBId: string;
  overlapFrom: ISODate;
  overlapTo: ISODate;
}

export interface SyncRunRecord {
  connectionId: string;
  organizationId: string;
  provider: ProviderId;
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  created: number;
  updated: number;
  cancelled: number;
  conflicts: number;
  error?: string | null;
}

/**
 * Lagringsporten kanallaget trenger. Supabase-implementasjonen ligger i
 * supabase-store.ts; tester bruker MemoryChannelStore.
 */
export interface ChannelStore {
  listConnections(filter?: { provider?: ProviderId; organizationId?: string }): Promise<ChannelConnection[]>;
  getConnection(id: string): Promise<ChannelConnection | null>;
  updateConnection(id: string, patch: Partial<ChannelConnection>): Promise<void>;

  /** Finn kobling for en Channex room type (brukes av webhook og feed). */
  findConnectionByExternalUnit(provider: ProviderId, externalUnitRef: string): Promise<ChannelConnection | null>;

  listExternalEvents(connectionId: string): Promise<StoredExternalEvent[]>;
  upsertExternalEvent(event: StoredExternalEvent): Promise<void>;
  deleteExternalEvent(connectionId: string, uid: string): Promise<void>;

  /** Opprett eller oppdater booking via (organization, channel, externalRef). Returnerer booking-ID. */
  upsertBooking(input: BookingUpsert): Promise<string>;
  cancelBooking(bookingId: string): Promise<void>;
  findBookingByExternalRef(organizationId: string, channel: ChannelId, externalRef: string): Promise<string | null>;

  /** Aktive (ikke avlyste) opphold på en enhet som berører [from, to). */
  listActiveStays(unitId: string, from: ISODate, to: ISODate): Promise<StayRecord[]>;

  /** Erstatt alle åpne konflikter for enheten med denne listen. */
  replaceOpenConflicts(organizationId: string, unitId: string, conflicts: ConflictRecord[]): Promise<void>;

  recordSyncRun(run: SyncRunRecord): Promise<void>;

  /** Priser/restriksjoner per dag for enheten (unit_calendar). */
  listCalendar(unitId: string, from: ISODate, to: ISODate): Promise<CalendarDay[]>;

  /** Slå opp eksport-token til kobling/enhet. */
  resolveExportToken(token: string): Promise<{
    organizationId: string;
    unitId: string;
    unitName: string;
    /** Kanalen som henter lenken – dens egne bookinger utelates for å unngå ekko. */
    excludeChannel: ChannelId | null;
  } | null>;
}
