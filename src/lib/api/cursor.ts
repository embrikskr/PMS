/**
 * Sidemerker. Lister går på (updated_at, id) stigende: en rad som endres underveis flytter seg bakover,
 * så den kan komme to ganger, men aldri bli borte.
 */
import { invalid } from "./errors";

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(\+00:00|Z)$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (v: string) => UUID.test(v);

export function encodeCursor(row: { updated_at: string; id: string }): string {
  return Buffer.from(JSON.stringify([row.updated_at, row.id])).toString("base64url");
}

/** Formen sjekkes strengt, fordi verdiene settes rett inn i et PostgREST-filter. */
export function decodeCursor(cursor: string): { updatedAt: string; id: string } {
  try {
    const v = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as unknown;
    if (Array.isArray(v) && v.length === 2 && TIMESTAMP.test(String(v[0])) && UUID.test(String(v[1]))) {
      return { updatedAt: String(v[0]), id: String(v[1]) };
    }
  } catch {
    // Samme feil under.
  }
  throw invalid("The cursor is not valid. Use next_cursor from the previous page.");
}
