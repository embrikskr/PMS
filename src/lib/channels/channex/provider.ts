import type { ChannelProvider, PullResult, PushResult } from "../provider";
import type { AvailabilityUpdate, ChannelConnection, RestrictionUpdate } from "../types";
import type { ChannexClient } from "./client";
import {
  fromChannexRevision,
  MissingChannexMappingError,
  toChannexAvailability,
  toChannexRestrictions,
} from "./mapping";

export function createChannexProvider({ client }: { client: ChannexClient }): ChannelProvider {
  return {
    id: "channex",
    capabilities: {
      importBookings: true,
      exportCalendar: false,
      pushAvailability: true,
      pushRates: true,
      webhooks: true,
      guestDetails: true,
    },

    async pullBookings(connection: ChannelConnection): Promise<PullResult> {
      const propertyId = connection.channexPropertyId;
      if (!propertyId) throw new MissingChannexMappingError(connection.id, "channexPropertyId");
      const res = await client.getBookingRevisionsFeed({ propertyId });
      const revisions = (res.data ?? [])
        .map(fromChannexRevision)
        .filter(
          (r) =>
            !connection.channexRoomTypeId ||
            !r.externalUnitRef ||
            r.externalUnitRef === connection.channexRoomTypeId,
        );
      return { mode: "revisions", revisions };
    },

    async acknowledge(_connection, revisionId) {
      await client.ackBookingRevision(revisionId);
    },

    async pushAvailability(connection, updates: AvailabilityUpdate[]): Promise<PushResult> {
      if (updates.length === 0) return { ok: true, accepted: 0, warnings: [] };
      const r = await client.updateAvailability(toChannexAvailability(connection, updates));
      return { ok: r.warnings.length === 0, ...r };
    },

    async pushRestrictions(connection, updates: RestrictionUpdate[]): Promise<PushResult> {
      if (updates.length === 0) return { ok: true, accepted: 0, warnings: [] };
      const r = await client.updateRestrictions(toChannexRestrictions(connection, updates));
      return { ok: r.warnings.length === 0, ...r };
    },
  };
}
