import { NotSupportedError, type ChannelProvider } from "../provider";
import { fetchICal } from "./fetch";
import { parseICal, toSnapshotEvents } from "./parse";

export interface ICalProviderDeps {
  fetchImpl?: typeof fetch;
  resolve?: (host: string) => Promise<string[]>;
}

/**
 * iCal-adapter. Kan bare importere (hente kanalens kalender) og eksportere
 * (vi publiserer en .ics-lenke, se /api/ical/[token]). Priser og
 * restriksjoner kan ikke sendes via iCal.
 */
export function createICalProvider(deps: ICalProviderDeps = {}): ChannelProvider {
  return {
    id: "ical",
    capabilities: {
      importBookings: true,
      exportCalendar: true,
      pushAvailability: false,
      pushRates: false,
      webhooks: false,
      guestDetails: false,
    },
    async pullBookings(connection) {
      if (!connection.icalImportUrl) {
        throw new Error("Koblingen mangler iCal-lenke");
      }
      const res = await fetchICal(
        connection.icalImportUrl,
        { etag: connection.etag, lastModified: connection.lastModified },
        deps,
      );
      if (res.notModified) {
        return { mode: "snapshot", events: [], notModified: true, etag: res.etag, lastModified: res.lastModified };
      }
      return {
        mode: "snapshot",
        events: toSnapshotEvents(parseICal(res.body)),
        notModified: false,
        etag: res.etag,
        lastModified: res.lastModified,
      };
    },
    // Tilgjengelighet går ut via eksportlenken, som kanalene henter selv.
    async pushAvailability() {
      throw new NotSupportedError("ical", "pushAvailability");
    },
    async pushRestrictions() {
      throw new NotSupportedError("ical", "pushRestrictions");
    },
  };
}
