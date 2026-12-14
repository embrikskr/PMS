import { describe, expect, it, vi } from "vitest";
import { MemoryChannelStore } from "../memory-store";
import type { ChannelProvider, PullResult, SnapshotEvent } from "../provider";
import type { BookingRevision, ChannelConnection, StayRecord } from "../types";
import { ProviderRegistry } from "../config";
import { buildAvailability, buildRestrictions } from "./ari";
import { findOverlaps } from "./conflicts";
import { syncConnection } from "./engine";
import { exportCalendar, handleChannexWebhook, pushAvailabilityForUnit, type ChannelService } from "../service";


const NOW = new Date("2027-01-01T08:00:00Z");

function conn(over: Partial<ChannelConnection> = {}): ChannelConnection {
  return {
    id: "c-airbnb",
    organizationId: "org",
    propertyId: "prop",
    unitId: "u1",
    provider: "ical",
    channel: "airbnb",
    enabled: true,
    icalImportUrl: "https://www.airbnb.com/calendar/ical/1.ics",
    ...over,
  };
}

function ev(uid: string, checkIn: string, checkOut: string, kind: SnapshotEvent["kind"] = "reservation"): SnapshotEvent {
  return { uid, checkIn, checkOut, summary: "Reserved", description: null, kind, hash: `${checkIn}|${checkOut}|${kind}` };
}

function snapshotProvider(script: SnapshotEvent[][]): ChannelProvider {
  let i = 0;
  return {
    id: "ical",
    capabilities: { importBookings: true, exportCalendar: true, pushAvailability: false, pushRates: false, webhooks: false, guestDetails: false },
    async pullBookings(): Promise<PullResult> {
      const events = script[Math.min(i++, script.length - 1)];
      return { mode: "snapshot", events, notModified: false, etag: `"e${i}"`, lastModified: null };
    },
    pushAvailability: vi.fn(),
    pushRestrictions: vi.fn(),
  };
}

function stay(id: string, checkIn: string, checkOut: string, over: Partial<StayRecord> = {}): StayRecord {
  return { id, unitId: "u1", checkIn, checkOut, status: "confirmed", kind: "reservation", channel: "airbnb", ...over };
}

describe("iCal-synk", () => {
  it("oppretter, endrer og avlyser bookinger fra kalenderen", async () => {
    const store = new MemoryChannelStore();
    const c = conn();
    store.addConnection(c);
    const provider = snapshotProvider([
      [ev("a", "2027-01-10", "2027-01-12"), ev("b", "2027-02-01", "2027-02-05")],
      [ev("a", "2027-01-10", "2027-01-13")],
    ]);

    const r1 = await syncConnection(c, { store, provider, now: NOW });
    expect(r1).toMatchObject({ ok: true, created: 2, updated: 0, cancelled: 0 });
    expect(store.bookings.size).toBe(2);
    expect((await store.getConnection(c.id))?.etag).toBe('"e1"');

    const r2 = await syncConnection(c, { store, provider, now: NOW });
    expect(r2).toMatchObject({ ok: true, created: 0, updated: 1, cancelled: 1 });
    const all = [...store.bookings.values()];
    expect(all.find((b) => b.checkIn === "2027-01-10")).toMatchObject({ checkOut: "2027-01-13", status: "confirmed", source: "ical" });
    expect(all.find((b) => b.checkIn === "2027-02-01")?.status).toBe("cancelled");
    expect(store.runs).toHaveLength(2);
  });

  it("gjør ingenting når kalenderen er uendret", async () => {
    const store = new MemoryChannelStore();
    const c = conn();
    store.addConnection(c);
    const provider = snapshotProvider([[ev("a", "2027-01-10", "2027-01-12")]]);
    await syncConnection(c, { store, provider, now: NOW });
    const r = await syncConnection(c, { store, provider, now: NOW });
    expect(r).toMatchObject({ created: 0, updated: 0, cancelled: 0 });
  });

  it("avlyser ikke opphold som er over når de forsvinner fra feeden", async () => {
    const store = new MemoryChannelStore();
    const c = conn();
    store.addConnection(c);
    const provider = snapshotProvider([
      [ev("old", "2026-12-20", "2026-12-24"), ev("new", "2027-01-10", "2027-01-12")],
      [ev("new", "2027-01-10", "2027-01-12")],
    ]);
    await syncConnection(c, { store, provider, now: NOW });
    const r = await syncConnection(c, { store, provider, now: NOW });
    expect(r.cancelled).toBe(0);
    expect([...store.bookings.values()].every((b) => b.status === "confirmed")).toBe(true);
  });

  it("avlyser ikke alt hvis feeden plutselig er tom", async () => {
    const store = new MemoryChannelStore();
    const c = conn();
    store.addConnection(c);
    const provider = snapshotProvider([
      [ev("a", "2027-01-10", "2027-01-12"), ev("b", "2027-02-10", "2027-02-12"), ev("c", "2027-03-10", "2027-03-12")],
      [],
    ]);
    await syncConnection(c, { store, provider, now: NOW });
    const r = await syncConnection(c, { store, provider, now: NOW });
    expect(r.cancelled).toBe(0);
    expect(r.warnings[0]).toMatch(/tom/);
  });

  it("lagrer feil på koblingen uten å kaste", async () => {
    const store = new MemoryChannelStore();
    const c = conn();
    store.addConnection(c);
    const provider = snapshotProvider([]);
    provider.pullBookings = async () => {
      throw new Error("Kanalen svarte 500");
    };
    const r = await syncConnection(c, { store, provider, now: NOW });
    expect(r.ok).toBe(false);
    expect((await store.getConnection(c.id))?.lastError).toBe("Kanalen svarte 500");
    expect(store.runs[0].ok).toBe(false);
  });

  it("oppdager dobbeltbooking mellom Airbnb og en direktebooking", async () => {
    const store = new MemoryChannelStore();
    const c = conn();
    store.addConnection(c);
    store.addBooking({
      organizationId: "org", propertyId: "prop", unitId: "u1", channel: "direct", source: "ical",
      externalRef: "direct-1", checkIn: "2027-01-11", checkOut: "2027-01-14", kind: "reservation",
    });
    const provider = snapshotProvider([[ev("a", "2027-01-10", "2027-01-12")]]);
    const r = await syncConnection(c, { store, provider, now: NOW });
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0]).toMatchObject({ severity: "double_booking", overlapFrom: "2027-01-11", overlapTo: "2027-01-12" });
    expect(store.conflicts).toHaveLength(1);
  });
});

describe("konfliktsjekk", () => {
  it("utsjekk og innsjekk samme dag er ikke konflikt", () => {
    expect(findOverlaps([stay("a", "2027-01-01", "2027-01-05"), stay("b", "2027-01-05", "2027-01-07")])).toEqual([]);
  });

  it("ekko-blokk med samme datoer fra annen kanal ignoreres", () => {
    expect(
      findOverlaps([stay("a", "2027-01-01", "2027-01-05"), stay("b", "2027-01-01", "2027-01-05", { channel: "booking", kind: "block" })]),
    ).toEqual([]);
  });

  it("to reservasjoner med samme datoer fra ulike kanaler er mulig ekko", () => {
    const [o] = findOverlaps([stay("a", "2027-01-01", "2027-01-05"), stay("b", "2027-01-01", "2027-01-05", { channel: "booking" })]);
    expect(o.severity).toBe("possible_echo");
  });

  it("finner overlapp også bak et langt opphold", () => {
    const res = findOverlaps([
      stay("long", "2027-01-01", "2027-01-30"),
      stay("x", "2027-01-05", "2027-01-07", { channel: "booking" }),
      stay("y", "2027-01-20", "2027-01-22", { channel: "vrbo" }),
    ]);
    expect(res.map((o) => [o.a.id, o.b.id])).toEqual([["long", "x"], ["long", "y"]]);
  });
});

describe("ARI", () => {
  it("slår sammen ledige og opptatte dager", () => {
    const res = buildAvailability("u1", [stay("a", "2027-01-03", "2027-01-05")], "2027-01-01", "2027-01-08");
    expect(res).toEqual([
      { unitId: "u1", dateFrom: "2027-01-01", dateTo: "2027-01-02", availability: 1 },
      { unitId: "u1", dateFrom: "2027-01-03", dateTo: "2027-01-04", availability: 0 },
      { unitId: "u1", dateFrom: "2027-01-05", dateTo: "2027-01-07", availability: 1 },
    ]);
  });

  it("slår sammen like priser", () => {
    const res = buildRestrictions("u1", "rp", [
      { date: "2027-01-01", price: "1000.00", minStay: 2, closed: false },
      { date: "2027-01-02", price: "1000.00", minStay: 2, closed: false },
      { date: "2027-01-03", price: "1400.00", minStay: 2, closed: false },
    ]);
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({ dateFrom: "2027-01-01", dateTo: "2027-01-02", rate: "1000.00", minStay: 2, stopSell: false });
  });
});

describe("tjenestelaget", () => {
  function channexProvider(revisions: BookingRevision[]) {
    const acked: string[] = [];
    const pushed: unknown[] = [];
    const p: ChannelProvider = {
      id: "channex",
      capabilities: { importBookings: true, exportCalendar: false, pushAvailability: true, pushRates: true, webhooks: true, guestDetails: true },
      async pullBookings() {
        return { mode: "revisions", revisions };
      },
      async acknowledge(_c, id) {
        acked.push(id);
      },
      async pushAvailability(_c, updates) {
        pushed.push(updates);
        return { ok: true, accepted: updates.length, warnings: [] };
      },
      async pushRestrictions(_c, updates) {
        pushed.push(updates);
        return { ok: true, accepted: updates.length, warnings: [] };
      },
    };
    return { p, acked, pushed };
  }

  function svcWith(store: MemoryChannelStore, providers: ChannelProvider[], secret = "s3cret"): ChannelService {
    return {
      config: { channex: { enabled: true, apiKey: "k", baseUrl: "x", webhookSecret: secret }, cronSecret: "c", icalUidDomain: "northguest.com" },
      store,
      registry: new ProviderRegistry(providers),
    };
  }

  it("eksporterer kalender uten bookingene til kanalen som henter den", async () => {
    const store = new MemoryChannelStore();
    const c = conn();
    store.addConnection(c);
    store.unitNames.set("u1", "Hytta");
    store.exportTokens.set("t".repeat(64), { connectionId: c.id });
    store.addBooking({ organizationId: "org", propertyId: "prop", unitId: "u1", channel: "airbnb", source: "ical", externalRef: "x", checkIn: "2027-01-10", checkOut: "2027-01-12", kind: "reservation" });
    store.addBooking({ organizationId: "org", propertyId: "prop", unitId: "u1", channel: "booking", source: "ical", externalRef: "y", checkIn: "2027-02-10", checkOut: "2027-02-12", kind: "reservation" });
    const ics = await exportCalendar(svcWith(store, []), "t".repeat(64), NOW);
    expect(ics).toContain("X-WR-CALNAME:Hytta");
    expect(ics).toContain("20270210");
    expect(ics).not.toContain("20270110");
    expect(await exportCalendar(svcWith(store, []), "ukjent", NOW)).toBeNull();
  });

  it("Channex-webhook: avviser feil hemmelighet, lagrer og acker revisjoner, pusher tilgjengelighet", async () => {
    const store = new MemoryChannelStore();
    const c = conn({ id: "c-cx", provider: "channex", channel: "booking", icalImportUrl: null, channexPropertyId: "P1", channexRoomTypeId: "RT1" });
    store.addConnection(c);
    const rev: BookingRevision = {
      provider: "channex", revisionId: "rev-1", externalRef: "BDC-123", channel: "booking", status: "new",
      kind: "reservation", checkIn: "2027-01-10", checkOut: "2027-01-12", externalUnitRef: "RT1",
      guestName: "Ola Nordmann", guestEmail: "ola@example.com", amount: "2400.00", currency: "NOK",
    };
    const { p, acked, pushed } = channexProvider([rev]);
    const svc = svcWith(store, [p]);

    expect((await handleChannexWebhook(svc, "feil", { event: "booking", property_id: "P1" })).status).toBe(401);

    const out = await handleChannexWebhook(svc, "s3cret", { event: "booking_new", property_id: "P1", payload: {} });
    expect(out.status).toBe(200);
    expect(acked).toEqual(["rev-1"]);
    const b = [...store.bookings.values()][0];
    expect(b).toMatchObject({ source: "channex", channel: "booking", externalRef: "BDC-123", guestName: "Ola Nordmann", amount: "2400.00" });
    expect(pushed.length).toBeGreaterThan(0);

    // Avlysning
    rev.status = "cancelled";
    rev.revisionId = "rev-2";
    await handleChannexWebhook(svc, "s3cret", { event: "booking_cancellation", property_id: "P1", payload: {} });
    expect([...store.bookings.values()][0].status).toBe("cancelled");
  });

  it("pusher ikke til iCal-koblinger", async () => {
    const store = new MemoryChannelStore();
    store.addConnection(conn());
    const provider = snapshotProvider([[]]);
    const res = await pushAvailabilityForUnit(svcWith(store, [provider]), "u1", NOW);
    expect(res).toEqual([]);
    expect(provider.pushAvailability).not.toHaveBeenCalled();
  });
});
