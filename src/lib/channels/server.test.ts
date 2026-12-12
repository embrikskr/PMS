import { describe, expect, it } from "vitest";
import { demoOutbox } from "@/lib/email";
import { DemoRepo } from "@/lib/data/demo";
import { buildOverview } from "./manage";
import { DEMO_ORG_ID, ensureDemoExamples, getChannelService, getChannelStore, isChannelDemo, listOpenConflicts, syncIfStale, waitForBackgroundSync } from "./server";
import { exportCalendar } from "./service";

/**
 * Hele veien i demomodus (ingen Supabase-nøkler i testmiljøet): ekte demodata fra
 * datalaget, eksempelkalendere, konflikt, e-post i demo-utboksen og reservesynk.
 */
// Kjøres bare uten Supabase-nøkler (demomodus), slik testene vanligvis kjøres.
describe.skipIf(!isChannelDemo)("kanaler i demomodus, mot datalagets demodata", () => {
  it("eksempelkalenderne importeres og vises i dashbordets bookinger", async () => {
    const repo = new DemoRepo();
    const before = (await repo.snapshot()).bookings.length;
    await ensureDemoExamples();
    await ensureDemoExamples();

    const snapshot = await repo.snapshot();
    const imported = snapshot.bookings.filter((b) => b.source === "ical");
    expect(imported.length).toBeGreaterThanOrEqual(3);
    expect(snapshot.bookings.length).toBe(before + imported.length);
    expect(imported.some((b) => b.kind === "block")).toBe(true);
    // Importerte sperringer og bookinger opptar kalenderen, så direktebooking ikke kan legges oppå.
    const first = imported[0];
    const busy = await repo.busyNights(first.propertyId, first.checkIn, first.checkOut);
    expect(busy.length).toBe(first.nights);

    const properties = snapshot.properties.map((p) => ({ id: p.id, unitId: p.unitId ?? p.id, name: p.name }));
    const overview = await buildOverview(getChannelStore(), DEMO_ORG_ID, properties, { createExportTokens: true });
    const connections = overview.properties.flatMap((p) => p.connections);
    expect(connections.map((c) => [c.channel, c.demo, c.lastError])).toEqual([
      ["airbnb", true, null],
      ["booking", true, null],
    ]);
    expect(overview.stale).toBe(false);
    expect(overview.log.length).toBe(2);

    // Eksportadressen virker og viser også importerte opphold, uten gjestedata.
    const token = overview.properties[0].exportToken!;
    const ics = await exportCalendar(getChannelService(), token);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Not available");
    for (const g of snapshot.guests) expect(ics).not.toContain(g.name);
  });

  it("listOpenConflicts gir demokonflikten, og eier er varslet én gang", async () => {
    const conflicts = await listOpenConflicts(DEMO_ORG_ID);
    // Avhenger av at demodataene har en kommende booking på eiendom nr. 2 (det har de).
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].b.label === "Booking.com (kalender)" || conflicts[0].a.label === "Booking.com (kalender)").toBe(true);
    const mails = demoOutbox().filter((m) => m.tag === "double-booking");
    expect(mails).toHaveLength(1);
    expect(await listOpenConflicts("finnes-ikke")).toEqual([]);
  });

  it("syncIfStale kaster aldri, synker ikke ferske kalendere, og synker utdaterte i bakgrunnen", async () => {
    const store = getChannelStore();
    const runsBefore = (await store.listSyncRuns(DEMO_ORG_ID, 100)).length;
    expect(() => syncIfStale(DEMO_ORG_ID)).not.toThrow();
    await waitForBackgroundSync(DEMO_ORG_ID);
    const [c] = await store.listConnections({ organizationId: DEMO_ORG_ID });
    const fresh = c.lastSyncedAt;

    // Gjør kalenderen gammel. Sjekken er strupet til én gang i minuttet per organisasjon.
    await store.updateConnection(c.id, { lastSyncedAt: new Date(Date.now() - 3_600_000).toISOString(), lastAttemptAt: null });
    syncIfStale(DEMO_ORG_ID);
    await waitForBackgroundSync(DEMO_ORG_ID);
    expect((await store.getConnection(c.id))!.lastSyncedAt).not.toBe(fresh);
    expect(Date.parse((await store.getConnection(c.id))!.lastSyncedAt!)).toBeLessThan(Date.now() - 3_000_000);

    (globalThis as unknown as { __fjordlyChannelLazy: { checked: Map<string, number> } }).__fjordlyChannelLazy.checked.clear();
    syncIfStale(DEMO_ORG_ID);
    await waitForBackgroundSync(DEMO_ORG_ID);
    expect(Date.parse((await store.getConnection(c.id))!.lastSyncedAt!)).toBeGreaterThan(Date.now() - 60_000);
    // Uendret kalender gir ingen ny linje i loggen og ingen ny e-post.
    expect((await store.listSyncRuns(DEMO_ORG_ID, 100)).length).toBe(runsBefore);
    expect(demoOutbox().filter((m) => m.tag === "double-booking")).toHaveLength(1);
    expect(() => syncIfStale("")).not.toThrow();
  });
});
