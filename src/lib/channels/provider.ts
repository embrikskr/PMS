import type {
  AvailabilityUpdate,
  BookingRevision,
  ChannelConnection,
  ProviderCapabilities,
  ProviderId,
  RestrictionUpdate,
} from "./types";

/** Resultat fra en import: enten et fullt øyeblikksbilde (iCal) eller revisjoner (Channex). */
export type PullResult =
  | {
      mode: "snapshot";
      /** Alle kjente opphold/blokker i kalenderen akkurat nå. */
      events: SnapshotEvent[];
      /** true hvis kilden svarte 304 Not Modified (ingenting å gjøre). */
      notModified: boolean;
      etag?: string | null;
      lastModified?: string | null;
    }
  | {
      mode: "revisions";
      revisions: BookingRevision[];
    };

export interface SnapshotEvent {
  uid: string;
  checkIn: string;
  checkOut: string;
  summary: string | null;
  description: string | null;
  kind: BookingRevision["kind"];
  /** Endres når innholdet endres; brukes for å oppdage "modified". */
  hash: string;
}

export interface PushResult {
  ok: boolean;
  /** Antall verdier akseptert. */
  accepted: number;
  /** Advarsler fra kanalen (Channex: meta.warnings). */
  warnings: string[];
}

/**
 * Felles kontrakt for alle kanalintegrasjoner.
 * Metoder som en provider ikke støtter (se capabilities) kaster NotSupportedError.
 */
export interface ChannelProvider {
  readonly id: ProviderId;
  readonly capabilities: ProviderCapabilities;

  /** Hent bookinger/blokker for en kobling. */
  pullBookings(connection: ChannelConnection): Promise<PullResult>;

  /** Bekreft at en revisjon er lagret (Channex krever ack). */
  acknowledge?(connection: ChannelConnection, revisionId: string): Promise<void>;

  /** Push tilgjengelighet. */
  pushAvailability(
    connection: ChannelConnection,
    updates: AvailabilityUpdate[],
  ): Promise<PushResult>;

  /** Push priser og restriksjoner. */
  pushRestrictions(
    connection: ChannelConnection,
    updates: RestrictionUpdate[],
  ): Promise<PushResult>;
}

export class NotSupportedError extends Error {
  constructor(provider: ProviderId, op: string) {
    super(`${provider} støtter ikke ${op}`);
    this.name = "NotSupportedError";
  }
}

export class ProviderDisabledError extends Error {
  constructor(provider: ProviderId) {
    super(`${provider} er ikke slått på i konfigurasjonen`);
    this.name = "ProviderDisabledError";
  }
}
