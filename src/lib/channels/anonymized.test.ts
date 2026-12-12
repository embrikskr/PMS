import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseChannelStore } from "./supabase-store";

type Row = Record<string, unknown>;

/** Lite liksom-Supabase: tabeller i minnet, bare det upsertBooking bruker. */
function fakeDb(tables: Record<string, Row[]>) {
  const log: { table: string; op: string; row?: Row }[] = [];
  let seq = 0;
  const from = (table: string) => {
    const filters: [string, unknown][] = [];
    let op: "select" | "update" | "insert" = "select";
    let payload: Row = {};
    const rows = () => (tables[table] ??= []).filter((r) => filters.every(([k, v]) => r[k] === v));
    const run = () => {
      if (op === "update") {
        for (const r of rows()) Object.assign(r, payload);
        log.push({ table, op, row: payload });
        return { data: null, error: null };
      }
      if (op === "insert") {
        const row = { id: `${table}-${++seq}`, ...payload };
        (tables[table] ??= []).push(row);
        log.push({ table, op, row });
        return { data: row, error: null };
      }
      return { data: rows(), error: null };
    };
    const q: Record<string, unknown> = {
      select: () => q,
      eq: (k: string, v: unknown) => (filters.push([k, v]), q),
      limit: () => q,
      update: (p: Row) => ((op = "update"), (payload = p), q),
      insert: (p: Row) => ((op = "insert"), (payload = p), q),
      maybeSingle: async () => {
        const r = run();
        return { data: Array.isArray(r.data) ? (r.data[0] ?? null) : r.data, error: null };
      },
      single: async () => {
        const r = run();
        return { data: Array.isArray(r.data) ? r.data[0] : r.data, error: null };
      },
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(run()).then(resolve),
    };
    return q;
  };
  return { db: { from } as unknown as SupabaseClient, log, tables };
}

const input = {
  organizationId: "org",
  propertyId: "p1",
  unitId: "u1",
  channel: "airbnb" as const,
  source: "channex" as const,
  externalRef: "HM123",
  checkIn: "2027-02-01",
  checkOut: "2027-02-05",
  kind: "reservation" as const,
  guestName: "Kari Nordmann",
  guestEmail: "kari@example.no",
  guestPhone: "+4790000000",
  guestNote: "Vi kommer sent",
  raw: { guest: { name: "Kari Nordmann" } },
};

describe("kanalsynk og anonymiserte gjester", () => {
  it("fyller ikke gjestedata inn igjen på en booking der gjesten er anonymisert", async () => {
    const f = fakeDb({
      guests: [{ id: "g1", organization_id: "org", first_name: "Slettet", last_name: "gjest", email: null, anonymized_at: "2027-01-01T00:00:00Z" }],
      bookings: [{ id: "b1", organization_id: "org", channel: "airbnb", external_ref: "HM123", guest_id: "g1", guest_note: null, raw: null, check_in: "2027-02-01", check_out: "2027-02-04" }],
    });
    const id = await new SupabaseChannelStore(f.db).upsertBooking(input);
    expect(id).toBe("b1");
    // Ingen ny gjest, samme (anonymiserte) gjest på bookingen, og ingen persondata i notat/rådata.
    expect(f.tables.guests).toHaveLength(1);
    expect(f.tables.bookings[0]).toMatchObject({ guest_id: "g1", guest_note: null, raw: null, check_out: "2027-02-05" });
    expect(JSON.stringify(f.tables)).not.toContain("Kari");
    expect(JSON.stringify(f.tables)).not.toContain("kari@example.no");
  });

  it("vanlige gjester oppdateres som før", async () => {
    const f = fakeDb({
      guests: [{ id: "g1", organization_id: "org", first_name: "Kari", last_name: "N", email: "kari@example.no", anonymized_at: null }],
      bookings: [{ id: "b1", organization_id: "org", channel: "airbnb", external_ref: "HM123", guest_id: "g1" }],
    });
    await new SupabaseChannelStore(f.db).upsertBooking(input);
    expect(f.tables.bookings[0]).toMatchObject({ guest_id: "g1", guest_note: "Vi kommer sent" });
    expect(f.tables.guests).toHaveLength(1);
    // Ny booking: gjesten opprettes.
    const g = fakeDb({ guests: [], bookings: [] });
    await new SupabaseChannelStore(g.db).upsertBooking(input);
    expect(g.tables.guests).toHaveLength(1);
    expect(g.tables.bookings[0].guest_id).toBe(g.tables.guests[0].id);
  });
});
