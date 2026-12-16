import { addDays, todayISO } from "../dates";
import type { ChannelProvider, SnapshotEvent } from "../provider";
import type { ChannelStore, ConflictRecord, StoredExternalEvent } from "../store";
import type { BookingRevision, ChannelConnection } from "../types";
import { findOverlaps, type Overlap } from "./conflicts";

export const CONFLICT_HORIZON_DAYS = 540;
/** Hvis så mange fremtidige opphold forsvinner på én gang, stoler vi ikke på feeden. */
export const MASS_CANCEL_GUARD = 3;

export interface SyncResult {
  connectionId: string;
  ok: boolean;
  skipped: boolean;
  created: number;
  updated: number;
  cancelled: number;
  conflicts: Overlap[];
  warnings: string[];
  error?: string;
  /** Antall opphold/sperringer i kalenderen akkurat nå (null ved 304 eller revisjonsfeed). */
  found?: number | null;
  /** Feil på rad etter denne kjøringen (0 når den gikk bra). */
  consecutiveFailures?: number;
}

export interface SyncDeps {
  store: ChannelStore;
  provider: ChannelProvider;
  now?: Date;
}

/** Synker én kobling. Kaster aldri; feil lagres på koblingen og i synkloggen. */
export async function syncConnection(
  connection: ChannelConnection,
  deps: SyncDeps,
): Promise<SyncResult> {
  const now = deps.now ?? new Date();
  const startedAt = now.toISOString();
  const result: SyncResult = {
    connectionId: connection.id,
    ok: true,
    skipped: false,
    created: 0,
    updated: 0,
    cancelled: 0,
    conflicts: [],
    warnings: [],
  };

  try {
    const pulled = await deps.provider.pullBookings(connection);
    const patch: Partial<ChannelConnection> = {
      lastSyncedAt: startedAt,
      lastAttemptAt: startedAt,
      lastError: null,
      consecutiveFailures: 0,
      failureNotifiedAt: null,
    };
    result.consecutiveFailures = 0;

    if (pulled.mode === "snapshot") {
      patch.etag = pulled.etag ?? null;
      patch.lastModified = pulled.lastModified ?? null;
      if (pulled.notModified) {
        result.skipped = true;
      } else {
        result.found = pulled.events.length;
        await applySnapshot(connection, pulled.events, deps.store, todayISO(now), result);
      }
    } else {
      for (const rev of pulled.revisions) {
        await applyRevision(connection, rev, deps.store, result);
        if (deps.provider.acknowledge) {
          await deps.provider.acknowledge(connection, rev.revisionId);
        }
      }
    }

    result.conflicts = await refreshConflicts(connection, deps.store, now);
    await deps.store.updateConnection(connection.id, patch);
  } catch (err) {
    result.ok = false;
    result.error = (err as Error).message;
    result.consecutiveFailures = (connection.consecutiveFailures ?? 0) + 1;
    await deps.store
      .updateConnection(connection.id, {
        lastError: result.error,
        lastAttemptAt: startedAt,
        consecutiveFailures: result.consecutiveFailures,
      })
      .catch(() => {});
  }

  // Loggen skal vise det som skjedde, ikke hvert tiende minutt uten endringer.
  const worthLogging =
    !result.ok || result.warnings.length > 0 || result.created + result.updated + result.cancelled > 0 || !connection.lastSyncedAt;
  if (!worthLogging) return result;

  await deps.store
    .recordSyncRun({
      connectionId: connection.id,
      organizationId: connection.organizationId,
      provider: connection.provider,
      startedAt,
      finishedAt: new Date().toISOString(),
      ok: result.ok,
      created: result.created,
      updated: result.updated,
      cancelled: result.cancelled,
      conflicts: result.conflicts.length,
      error: result.error ?? (result.warnings.length ? result.warnings.join("; ") : null),
    })
    .catch(() => {});

  return result;
}

/** Sammenligner iCal-øyeblikksbildet med forrige import og lager nye/endrede/avlyste bookinger. */
async function applySnapshot(
  connection: ChannelConnection,
  events: SnapshotEvent[],
  store: ChannelStore,
  today: string,
  result: SyncResult,
): Promise<void> {
  const stored = await store.listExternalEvents(connection.id);
  const storedByUid = new Map(stored.map((e) => [e.uid, e]));
  const incomingUids = new Set(events.map((e) => e.uid));

  for (const ev of events) {
    const prev = storedByUid.get(ev.uid);
    if (prev && prev.hash === ev.hash && prev.bookingId) continue;
    const bookingId = await store.upsertBooking({
      organizationId: connection.organizationId,
      propertyId: connection.propertyId,
      unitId: connection.unitId,
      channel: connection.channel,
      source: "ical",
      externalRef: externalRefFor(connection, ev.uid),
      checkIn: ev.checkIn,
      checkOut: ev.checkOut,
      kind: ev.kind,
      internalNote: calendarNote(ev.description),
    });
    const record: StoredExternalEvent = { ...ev, connectionId: connection.id, bookingId };
    await store.upsertExternalEvent(record);
    if (prev) result.updated++;
    else result.created++;
  }

  // Bare fremtidige/pågående opphold avlyses når de forsvinner: kanalene
  // fjerner gamle opphold fra feeden uten at de er avlyst.
  const vanished = stored.filter((e) => !incomingUids.has(e.uid) && e.checkOut > today);
  const futureStored = stored.filter((e) => e.checkOut > today).length;
  if (
    events.length === 0 &&
    vanished.length >= MASS_CANCEL_GUARD &&
    vanished.length === futureStored
  ) {
    result.warnings.push(
      `Kalenderen fra kanalen var tom, men vi hadde ${vanished.length} kommende opphold. Avlyser ikke automatisk.`,
    );
    return;
  }
  for (const ev of vanished) {
    if (ev.bookingId) await store.cancelBooking(ev.bookingId);
    await store.deleteExternalEvent(connection.id, ev.uid);
    result.cancelled++;
  }
}

/**
 * Det nyttige fra kalenderens beskrivelse: lenken til bookingen hos kanalen og de fire siste
 * sifrene i gjestens telefonnummer (Airbnb). SUMMARY («Reserved», «Not available») sier ingenting.
 */
export function calendarNote(description: string | null): string | null {
  const d = description ?? "";
  const url = /https:\/\/[^\s]+\/(?:hosting\/)?reservations?\/[^\s]+/i.exec(d)?.[0];
  const phone = /phone number \(last 4 digits\):\s*(\d{4})/i.exec(d)?.[1];
  const parts = [url, phone ? `Telefon slutter på ${phone}` : null].filter(Boolean);
  return parts.length ? parts.join("\n") : null;
}

/** iCal-UID er bare unik per kalender, så vi prefikser med koblingen. */
function externalRefFor(connection: ChannelConnection, uid: string): string {
  return `ical:${connection.id}:${uid}`;
}

/** Lagrer én booking-revisjon (Channex feed eller webhook). */
export async function applyRevision(
  connection: ChannelConnection,
  rev: BookingRevision,
  store: ChannelStore,
  result?: Pick<SyncResult, "created" | "updated" | "cancelled">,
): Promise<string | null> {
  if (rev.status === "cancelled") {
    const id = await store.findBookingByExternalRef(connection.organizationId, rev.channel, rev.externalRef);
    if (id) {
      await store.cancelBooking(id);
      if (result) result.cancelled++;
    }
    return id;
  }
  const existing = await store.findBookingByExternalRef(connection.organizationId, rev.channel, rev.externalRef);
  const id = await store.upsertBooking({
    organizationId: connection.organizationId,
    propertyId: connection.propertyId,
    unitId: connection.unitId,
    channel: rev.channel,
    source: rev.provider,
    externalRef: rev.externalRef,
    checkIn: rev.checkIn,
    checkOut: rev.checkOut,
    kind: rev.kind,
    guestName: rev.guestName,
    guestEmail: rev.guestEmail,
    guestPhone: rev.guestPhone,
    adults: rev.adults,
    children: rev.children,
    amount: rev.amount,
    currency: rev.currency,
    guestNote: rev.notes,
    raw: rev.raw,
  });
  if (result) {
    if (existing) result.updated++;
    else result.created++;
  }
  return id;
}

/** Regner ut konflikter for enheten på nytt og lagrer dem. */
export async function refreshConflicts(
  connection: Pick<ChannelConnection, "organizationId" | "unitId">,
  store: ChannelStore,
  now: Date = new Date(),
): Promise<Overlap[]> {
  const from = todayISO(now);
  const stays = await store.listActiveStays(connection.unitId, from, addDays(from, CONFLICT_HORIZON_DAYS));
  const overlaps = findOverlaps(stays);
  const records: ConflictRecord[] = overlaps.map((o) => ({
    organizationId: connection.organizationId,
    unitId: connection.unitId,
    severity: o.severity,
    bookingAId: o.a.id,
    bookingBId: o.b.id,
    overlapFrom: o.overlapFrom,
    overlapTo: o.overlapTo,
  }));
  await store.replaceOpenConflicts(connection.organizationId, connection.unitId, records);
  return overlaps;
}

/** Synker mange koblinger med begrenset samtidighet. */
export async function syncMany(
  connections: ChannelConnection[],
  providerFor: (c: ChannelConnection) => ChannelProvider | null,
  store: ChannelStore,
  concurrency = 4,
  now?: Date,
): Promise<SyncResult[]> {
  const queue = connections.filter((c) => c.enabled);
  const results: SyncResult[] = [];
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (;;) {
      const c = queue.shift();
      if (!c) return;
      const provider = providerFor(c);
      if (!provider) {
        results.push({
          connectionId: c.id,
          ok: false,
          skipped: true,
          created: 0,
          updated: 0,
          cancelled: 0,
          conflicts: [],
          warnings: [],
          error: `${c.provider} er ikke slått på`,
        });
        continue;
      }
      results.push(await syncConnection(c, { store, provider, now }));
    }
  });
  await Promise.all(workers);
  return results;
}
