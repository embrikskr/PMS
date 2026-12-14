import { describe, expect, it } from "vitest";
import { DemoChannelStore, type DemoDataState } from "./demo-store";
import { createICalProvider } from "./ical/provider";
import { parseICal, toSnapshotEvents } from "./ical/parse";
import {
  buildOverview,
  connectCalendar,
  ensureExportToken,
  FAILURE_ALERT_AFTER,
  notifyOrganization,
  openConflicts,
  removeCalendar,
  rotateExportToken,
  staleConnections,
  syncEverything,
  syncOrganization,
  type ManageCtx,
  type OutgoingEmail,
} from "./manage";
import { MemoryChannelStore } from "./memory-store";
import { exportCalendar } from "./service";
import { ProviderRegistry } from "./config";
import { closedBlocks } from "./sync/ari";
import { findOverlaps } from "./sync/conflicts";
import type { StayRecord } from "./types";

const NOW = new Date("2027-01-01T08:00:00Z");
const AIRBNB_URL = "https://www.airbnb.com/calendar/ical/1.ics?s=hemmelig";
const BOOKING_URL = "https://ical.booking.com/v1/export?t=abc";

function cal(events: { uid: string; from: string; to: string; summary: string; extra?: string[] }[]): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    ...events.flatMap((e) => [
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTART;VALUE=DATE:${e.from.replaceAll("-", "")}`,
      `DTEND;VALUE=DATE:${e.to.replaceAll("-", "")}`,
      `SUMMARY:${e.summary}`,
      ...(e.extra ?? []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ].join("\r\n");
}

/** Kontekst med falskt nett: `feeds` er det kanalene svarer per adresse (tekst, eller et tall for HTTP-feil). */
function setup(store: MemoryChannelStore = new MemoryChannelStore()) {
  const feeds = new Map<string, string | number>();
  const fetched: string[] = [];
  const sent: OutgoingEmail[] = [];
  const reported: string[] = [];
  let now = NOW;
  const provider = createICalProvider({
    fetchImpl: (async (url: URL) => {
      fetched.push(url.toString());
      const body = feeds.get(url.toString());
      if (typeof body === "number") return new Response("feil", { status: body });
      if (body === undefined) return new Response("ukjent", { status: 404 });
      return new Response(body, { status: 200 });
    }) as unknown as typeof fetch,
    resolve: async () => ["93.184.216.34"],
  });
  store.ownerEmails.set("org", ["eier@example.com"]);
  store.unitNames.set("u1", "Fjordhytta");
  const ctx: ManageCtx = {
    store,
    providerFor: () => provider,
    send: async (m) => {
      sent.push(m);
      return { ok: true };
    },
    report: async (err) => {
      reported.push((err as Error).message);
    },
    appUrl: "https://app.example",
    now: () => now,
    resolve: async () => ["93.184.216.34"],
  };
  const connect = (channel: "airbnb" | "booking" | "vrbo" | "other", url: string) =>
    connectCalendar(ctx, { organizationId: "org", propertyId: "p1", unitId: "u1", channel, url });
  return { ctx, store, feeds, fetched, sent, reported, connect, setNow: (d: Date) => (now = d) };
}

const active = (store: MemoryChannelStore) => [...store.bookings.values()].filter((b) => b.status !== "cancelled");

describe("iCal: kanalenes særheter, heldager og tidssoner", () => {
  it("Airbnb: «Reserved» er booking, «Airbnb (Not available)» er sperring", () => {
    const ev = toSnapshotEvents(
      parseICal(
        cal([
          { uid: "r@airbnb.com", from: "2027-02-01", to: "2027-02-04", summary: "Reserved", extra: ["DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/HM123\\nPhone Number (Last 4 Digits): 1234"] },
          { uid: "b@airbnb.com", from: "2027-02-10", to: "2027-02-12", summary: "Airbnb (Not available)" },
        ]),
      ),
    );
    expect(ev.map((e) => [e.kind, e.checkIn, e.checkOut])).toEqual([
      ["reservation", "2027-02-01", "2027-02-04"],
      ["block", "2027-02-10", "2027-02-12"],
    ]);
  });

  it("Booking.com «CLOSED - Not available» og Vrbo «Reserved - navn» er bookinger, Vrbo «Blocked» er sperring", () => {
    const ev = toSnapshotEvents(
      parseICal(
        cal([
          { uid: "1@booking.com", from: "2027-03-01", to: "2027-03-03", summary: "CLOSED - Not available" },
          { uid: "2@vrbo.com", from: "2027-03-05", to: "2027-03-08", summary: "Reserved - Kari" },
          { uid: "3@vrbo.com", from: "2027-03-10", to: "2027-03-11", summary: "Blocked" },
        ]),
      ),
    );
    expect(ev.map((e) => e.kind)).toEqual(["reservation", "reservation", "block"]);
  });

  it("heldagsdatoer: DTEND er utsjekksdagen (ikke en ekstra natt)", () => {
    const [e] = toSnapshotEvents(parseICal(cal([{ uid: "a", from: "2027-06-30", to: "2027-07-02", summary: "Reserved" }])));
    expect([e.checkIn, e.checkOut]).toEqual(["2027-06-30", "2027-07-02"]);
  });

  it("UTC-tidspunkt regnes om til norsk dato, lokal tid og TZID brukes som de står", () => {
    const text = [
      "BEGIN:VCALENDAR",
      // 23:30 UTC 14. juli er 01:30 den 15. i Norge (sommertid).
      "BEGIN:VEVENT", "UID:utc-sommer", "DTSTART:20270714T233000Z", "DTEND:20270717T090000Z", "SUMMARY:Reserved", "END:VEVENT",
      // 23:30 UTC 14. januar er 00:30 den 15. (vintertid).
      "BEGIN:VEVENT", "UID:utc-vinter", "DTSTART:20270114T233000Z", "DTEND:20270116T100000Z", "SUMMARY:Reserved", "END:VEVENT",
      // Midt på dagen UTC flytter ikke datoen.
      "BEGIN:VEVENT", "UID:utc-dag", "DTSTART:20270301T140000Z", "DTEND:20270303T100000Z", "SUMMARY:Reserved", "END:VEVENT",
      // Lokal tid med TZID: datoen som står der gjelder.
      "BEGIN:VEVENT", "UID:tzid", "DTSTART;TZID=Europe/Oslo:20270401T230000", "DTEND;TZID=Europe/Oslo:20270403T110000", "SUMMARY:Reserved", "END:VEVENT",
      // Flytende lokal tid uten sone.
      "BEGIN:VEVENT", "UID:lokal", "DTSTART:20270501T160000", "DTEND:20270502T110000", "SUMMARY:Reserved", "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const ev = Object.fromEntries(toSnapshotEvents(parseICal(text)).map((e) => [e.uid, [e.checkIn, e.checkOut]]));
    expect(ev).toEqual({
      "utc-sommer": ["2027-07-15", "2027-07-17"],
      "utc-vinter": ["2027-01-15", "2027-01-16"],
      "utc-dag": ["2027-03-01", "2027-03-03"],
      tzid: ["2027-04-01", "2027-04-03"],
      lokal: ["2027-05-01", "2027-05-02"],
    });
    // Annen sone kan oppgis for enheter utenfor Norge.
    const [la] = toSnapshotEvents(parseICal(text), { timeZone: "America/Los_Angeles" });
    expect(la.checkIn).toBe("2027-07-14");
  });
});

describe("koble til kalender", () => {
  it("validerer adressen før noe lagres", async () => {
    const t = setup();
    for (const [url, re] of [
      ["", /Lim inn/],
      ["http://www.airbnb.com/cal.ics", /https/],
      ["https://localhost/cal.ics", /intern/],
      ["https://192.168.1.10/cal.ics", /intern/],
      ["https://app.example/api/ical/abc.ics", /egen eksportadresse/],
    ] as const) {
      const r = await t.connect("airbnb", url);
      expect(r.ok, url).toBe(false);
      if (!r.ok) expect(r.error).toMatch(re);
    }
    expect(t.fetched).toEqual([]);
    expect(t.store.connections.size).toBe(0);
  });

  it("lagrer ikke koblingen når kalenderen ikke kan leses", async () => {
    const t = setup();
    t.feeds.set(AIRBNB_URL, "<html>Logg inn</html>");
    const notCal = await t.connect("airbnb", AIRBNB_URL);
    expect(notCal).toMatchObject({ ok: false, error: expect.stringMatching(/VCALENDAR/) });
    t.feeds.set(AIRBNB_URL, 403);
    const denied = await t.connect("airbnb", AIRBNB_URL);
    expect(denied).toMatchObject({ ok: false, error: expect.stringMatching(/avviste lenken/) });
    expect(t.store.connections.size).toBe(0);
    expect(t.store.bookings.size).toBe(0);
  });

  it("importerer med en gang og sier hva som ble funnet", async () => {
    const t = setup();
    t.feeds.set(
      AIRBNB_URL,
      cal([
        { uid: "r1", from: "2027-02-01", to: "2027-02-04", summary: "Reserved" },
        { uid: "r2", from: "2027-02-10", to: "2027-02-12", summary: "Reserved" },
        { uid: "b1", from: "2027-03-01", to: "2027-03-05", summary: "Airbnb (Not available)" },
      ]),
    );
    const r = await t.connect("airbnb", AIRBNB_URL);
    expect(r).toMatchObject({ ok: true, found: 3, reservations: 2, blocks: 1, conflicts: 0 });
    expect(active(t.store).map((b) => [b.channel, b.source, b.kind, b.checkIn]).sort()).toEqual([
      ["airbnb", "ical", "block", "2027-03-01"],
      ["airbnb", "ical", "reservation", "2027-02-01"],
      ["airbnb", "ical", "reservation", "2027-02-10"],
    ]);
    // Samme kanal eller samme adresse to ganger på samme eiendom avvises.
    expect(await t.connect("airbnb", "https://www.airbnb.com/calendar/ical/2.ics")).toMatchObject({ ok: false, error: expect.stringMatching(/allerede en kalender/) });
    expect(await t.connect("other", AIRBNB_URL)).toMatchObject({ ok: false, error: expect.stringMatching(/allerede koblet/) });
  });
});

describe("synk som skriver", () => {
  it("er idempotent på UID, oppdaterer endringer og fjerner bare kommende opphold som forsvinner", async () => {
    const t = setup();
    const own = t.store.addBooking({ organizationId: "org", propertyId: "p1", unitId: "u1", channel: "direct", source: "website" as never, externalRef: null as never, checkIn: "2027-05-01", checkOut: "2027-05-04", kind: "reservation" });
    t.feeds.set(
      AIRBNB_URL,
      cal([
        { uid: "gammel", from: "2026-12-20", to: "2026-12-23", summary: "Reserved" },
        { uid: "r1", from: "2027-02-01", to: "2027-02-04", summary: "Reserved" },
        { uid: "r2", from: "2027-02-10", to: "2027-02-12", summary: "Reserved" },
      ]),
    );
    await t.connect("airbnb", AIRBNB_URL);
    expect(t.store.bookings.size).toBe(4);

    // Samme kalender én gang til: ingenting nytt.
    let s = await syncOrganization(t.ctx, "org");
    expect(s).toMatchObject({ connections: 1, failed: 0, created: 0, updated: 0, cancelled: 0 });
    expect(t.store.bookings.size).toBe(4);

    // r1 flyttes, r2 og det gamle oppholdet forsvinner fra kalenderen, r3 er nytt.
    t.feeds.set(
      AIRBNB_URL,
      cal([
        { uid: "r1", from: "2027-02-02", to: "2027-02-05", summary: "Reserved" },
        { uid: "r3", from: "2027-04-01", to: "2027-04-03", summary: "Reserved" },
      ]),
    );
    s = await syncOrganization(t.ctx, "org");
    expect(s).toMatchObject({ created: 1, updated: 1, cancelled: 1 });
    const byRef = (uid: string) => [...t.store.bookings.values()].find((b) => b.externalRef?.endsWith(`:${uid}`))!;
    expect(byRef("r1")).toMatchObject({ checkIn: "2027-02-02", checkOut: "2027-02-05", status: "confirmed" });
    expect(byRef("r2").status).toBe("cancelled");
    expect(byRef("r3").status).toBe("confirmed");
    // Opphold som er over blir stående, og egne bookinger røres aldri.
    expect(byRef("gammel").status).toBe("confirmed");
    expect(t.store.bookings.get(own)!.status).toBe("confirmed");
    expect(t.store.bookings.size).toBe(5);
  });

  it("fører synklogg bare for kjøringer med endringer eller feil", async () => {
    const t = setup();
    t.feeds.set(AIRBNB_URL, cal([{ uid: "r1", from: "2027-02-01", to: "2027-02-04", summary: "Reserved" }]));
    await t.connect("airbnb", AIRBNB_URL);
    await syncOrganization(t.ctx, "org");
    await syncOrganization(t.ctx, "org");
    expect(t.store.runs).toHaveLength(1);
    expect(t.store.runs[0]).toMatchObject({ ok: true, created: 1, updated: 0, cancelled: 0 });
    t.feeds.set(AIRBNB_URL, 500);
    await syncOrganization(t.ctx, "org");
    expect(t.store.runs).toHaveLength(2);
    expect(t.store.runs[1]).toMatchObject({ ok: false, error: expect.stringMatching(/500/) });
  });

  it("én kalender som feiler stopper ikke de andre", async () => {
    const t = setup();
    t.feeds.set(AIRBNB_URL, cal([]));
    t.feeds.set(BOOKING_URL, cal([]));
    await t.connect("airbnb", AIRBNB_URL);
    await t.connect("booking", BOOKING_URL);
    t.feeds.set(AIRBNB_URL, 500);
    t.feeds.set(BOOKING_URL, cal([{ uid: "x", from: "2027-02-01", to: "2027-02-03", summary: "CLOSED - Not available" }]));
    const s = await syncEverything(t.ctx);
    expect(s).toMatchObject({ connections: 2, failed: 1, created: 1 });
    const airbnb = [...t.store.connections.values()].find((c) => c.channel === "airbnb")!;
    expect(airbnb).toMatchObject({ consecutiveFailures: 1, lastError: expect.stringMatching(/500/) });
  });

  it("fjerning av kalender tar ut kommende importerte opphold, ikke historikk eller egne bookinger", async () => {
    const t = setup();
    const own = t.store.addBooking({ organizationId: "org", propertyId: "p1", unitId: "u1", channel: "direct", source: "website" as never, externalRef: null as never, checkIn: "2027-05-01", checkOut: "2027-05-04", kind: "reservation" });
    t.feeds.set(
      AIRBNB_URL,
      cal([
        { uid: "gammel", from: "2026-12-20", to: "2026-12-23", summary: "Reserved" },
        { uid: "r1", from: "2027-02-01", to: "2027-02-04", summary: "Reserved" },
        { uid: "b1", from: "2027-03-01", to: "2027-03-05", summary: "Airbnb (Not available)" },
      ]),
    );
    const c = await t.connect("airbnb", AIRBNB_URL);
    if (!c.ok) throw new Error(c.error);
    expect(await removeCalendar(t.ctx, "annen-org", c.connectionId)).toMatchObject({ ok: false });
    expect(await removeCalendar(t.ctx, "org", c.connectionId)).toEqual({ ok: true, removed: 2 });
    expect(t.store.connections.size).toBe(0);
    expect(active(t.store).map((b) => b.checkIn).sort()).toEqual(["2026-12-20", "2027-05-01"]);
    expect(t.store.bookings.get(own)!.status).toBe("confirmed");
  });
});

describe("dobbeltbooking", () => {
  const stay = (id: string, checkIn: string, checkOut: string, over: Partial<StayRecord> = {}): StayRecord => ({
    id, unitId: "u1", checkIn, checkOut, status: "confirmed", kind: "reservation", channel: "airbnb", externalRef: `ical:${id}`, ...over,
  });

  it("finner overlapp mellom kilder, men ikke mot sperringer kanalen selv har lagt", () => {
    // Airbnb-booking mot Booking.com-booking: dobbeltbooking.
    expect(findOverlaps([stay("a", "2027-02-01", "2027-02-05"), stay("b", "2027-02-03", "2027-02-07", { channel: "booking" })])).toMatchObject([
      { severity: "double_booking", overlapFrom: "2027-02-03", overlapTo: "2027-02-05" },
    ]);
    // «Airbnb (Not available)» som overlapper en Booking.com-booking er ikke en gjest.
    expect(findOverlaps([stay("a", "2027-02-01", "2027-02-10", { kind: "block" }), stay("b", "2027-02-03", "2027-02-07", { channel: "booking" })])).toEqual([]);
    // Sperring du har lagt inn selv, og kanalen har likevel fått en booking: det skal du vite om.
    expect(
      findOverlaps([stay("egen", "2027-02-01", "2027-02-10", { kind: "block", channel: "direct", externalRef: null }), stay("b", "2027-02-03", "2027-02-07")]),
    ).toHaveLength(1);
    // Bytte samme dag er ikke overlapp.
    expect(findOverlaps([stay("a", "2027-02-01", "2027-02-05"), stay("b", "2027-02-05", "2027-02-07", { channel: "booking" })])).toEqual([]);
  });

  it("lagrer konflikten, viser den, og varsler eier på e-post nøyaktig én gang", async () => {
    const t = setup();
    t.feeds.set(AIRBNB_URL, cal([{ uid: "a1", from: "2027-02-01", to: "2027-02-05", summary: "Reserved" }]));
    t.feeds.set(BOOKING_URL, cal([{ uid: "b1", from: "2027-02-03", to: "2027-02-07", summary: "CLOSED - Not available" }]));
    await t.connect("airbnb", AIRBNB_URL);
    expect(t.sent).toHaveLength(0);
    const r = await t.connect("booking", BOOKING_URL);
    expect(r).toMatchObject({ ok: true, conflicts: 1 });

    const open = await openConflicts(t.store, "org");
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ propertyName: "Fjordhytta", severity: "double_booking", overlapFrom: "2027-02-03", overlapTo: "2027-02-05", nights: 2 });
    expect([open[0].a.label, open[0].b.label]).toEqual(["Airbnb (kalender)", "Booking.com (kalender)"]);
    expect(open[0].advice).toMatch(/Booking\.com viser både bookinger og stengte datoer/);

    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toMatchObject({ to: ["eier@example.com"], tag: "double-booking" });
    expect(t.sent[0].subject).toBe("Mulig dobbeltbooking: Fjordhytta, 3.2.2027 til 5.2.2027");
    expect(t.sent[0].text).toContain("https://app.example/app/kanaler");
    expect(t.sent[0].text).not.toContain("hemmelig");

    // Flere synker og eksplisitt varsling: ingen ny e-post for samme konflikt.
    await syncOrganization(t.ctx, "org");
    await syncEverything(t.ctx);
    await notifyOrganization(t.ctx, "org");
    expect(t.sent).toHaveLength(1);

    // Booking.com-oppholdet avbestilles: konflikten løses av seg selv.
    t.feeds.set(BOOKING_URL, cal([]));
    await syncOrganization(t.ctx, "org");
    expect(await openConflicts(t.store, "org")).toEqual([]);
    expect(await t.store.listConflicts("org", "resolved")).toHaveLength(1);

    // En ny konflikt senere gir ny e-post.
    t.feeds.set(BOOKING_URL, cal([{ uid: "b2", from: "2027-02-04", to: "2027-02-06", summary: "CLOSED - Not available" }]));
    await syncOrganization(t.ctx, "org");
    expect(t.sent).toHaveLength(2);
  });

  it("prøver igjen ved neste synk hvis e-posten ikke gikk ut", async () => {
    const t = setup();
    let fail = true;
    const sent: OutgoingEmail[] = [];
    t.ctx.send = async (m) => {
      if (fail) return { ok: false };
      sent.push(m);
      return { ok: true };
    };
    t.store.addBooking({ organizationId: "org", propertyId: "p1", unitId: "u1", channel: "direct", source: "website" as never, externalRef: null as never, checkIn: "2027-02-02", checkOut: "2027-02-06", kind: "reservation" });
    t.feeds.set(AIRBNB_URL, cal([{ uid: "a1", from: "2027-02-01", to: "2027-02-05", summary: "Reserved" }]));
    await t.connect("airbnb", AIRBNB_URL);
    expect(sent).toHaveLength(0);
    fail = false;
    await syncOrganization(t.ctx, "org");
    await syncOrganization(t.ctx, "org");
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toMatch(/Direktebooking/);
  });

  it("skriver varslene på organisasjonens språk", async () => {
    const t = setup();
    t.store.orgLocales.set("org", "en");
    t.feeds.set(AIRBNB_URL, cal([{ uid: "a1", from: "2027-02-01", to: "2027-02-05", summary: "Reserved" }]));
    t.feeds.set(BOOKING_URL, cal([{ uid: "b1", from: "2027-02-03", to: "2027-02-07", summary: "CLOSED - Not available" }]));
    await t.connect("airbnb", AIRBNB_URL);
    await t.connect("booking", BOOKING_URL);
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0].subject).toBe("Possible double booking: Fjordhytta, 3 Feb 2027 to 5 Feb 2027");
    expect(t.sent[0].text).toContain("1. Airbnb (calendar): 1 Feb 2027 to 5 Feb 2027");
    expect(t.sent[0].text).toContain("See details: https://app.example/app/kanaler");
    expect(t.sent[0].html).toContain("Open the channels page");
    expect(t.sent[0].text).not.toMatch(/dobbeltbooking|kalender\)/);

    // Mislykket synk: også feilen fra kanalen oversettes.
    const s = setup();
    s.store.orgLocales.set("org", "sv");
    s.feeds.set(AIRBNB_URL, cal([]));
    await s.connect("airbnb", AIRBNB_URL);
    s.feeds.set(AIRBNB_URL, 404);
    for (let i = 0; i < FAILURE_ALERT_AFTER; i++) await syncOrganization(s.ctx, "org");
    expect(s.sent).toHaveLength(1);
    expect(s.sent[0].subject).toBe("Kalendern från Airbnb synkas inte: Fjordhytta");
    expect(s.sent[0].text).toMatch(/Felet: Kanalen hittar inte kalendern \(404\)/);
    // Ukjent språk på organisasjonen gir norsk.
    const u = setup();
    u.store.orgLocales.set("org", "de");
    u.feeds.set(AIRBNB_URL, cal([]));
    await u.connect("airbnb", AIRBNB_URL);
    u.feeds.set(AIRBNB_URL, 500);
    for (let i = 0; i < FAILURE_ALERT_AFTER; i++) await syncOrganization(u.ctx, "org");
    expect(u.sent[0].subject).toBe("Kalenderen fra Airbnb synkes ikke: Fjordhytta");
  });

  it("varsler om kalender som feiler etter tre forsøk på rad, én gang, og på nytt etter at den har virket igjen", async () => {
    const t = setup();
    t.feeds.set(AIRBNB_URL, cal([]));
    await t.connect("airbnb", AIRBNB_URL);
    t.feeds.set(AIRBNB_URL, 404);
    for (let i = 1; i < FAILURE_ALERT_AFTER; i++) await syncOrganization(t.ctx, "org");
    expect(t.sent).toHaveLength(0);
    expect(t.reported).toHaveLength(0);
    await syncOrganization(t.ctx, "org");
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toMatchObject({ tag: "calendar-sync-failed", subject: "Kalenderen fra Airbnb synkes ikke: Fjordhytta" });
    expect(t.sent[0].text).toMatch(/3 ganger på rad/);
    expect(t.reported).toHaveLength(1);
    for (let i = 0; i < 5; i++) await syncOrganization(t.ctx, "org");
    expect(t.sent).toHaveLength(1);
    expect(t.reported).toHaveLength(1);

    t.feeds.set(AIRBNB_URL, cal([]));
    await syncOrganization(t.ctx, "org");
    expect([...t.store.connections.values()][0]).toMatchObject({ consecutiveFailures: 0, lastError: null, failureNotifiedAt: null });
    t.feeds.set(AIRBNB_URL, 404);
    for (let i = 0; i < FAILURE_ALERT_AFTER; i++) await syncOrganization(t.ctx, "org");
    expect(t.sent).toHaveLength(2);
  });
});

describe("eksport, oversikt og reservesynk", () => {
  it("eksportadressen er hemmelig, stabil, og den gamle slutter å virke når den byttes", async () => {
    const t = setup();
    t.store.addBooking({ organizationId: "org", propertyId: "p1", unitId: "u1", channel: "direct", source: "website" as never, externalRef: null as never, checkIn: "2027-02-02", checkOut: "2027-02-06", kind: "reservation", guestName: "Kari Nordmann" });
    const token = await ensureExportToken(t.store, "org", "u1");
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(await ensureExportToken(t.store, "org", "u1")).toBe(token);
    const svc = { config: { channex: { enabled: false, apiKey: null, baseUrl: "", webhookSecret: null }, cronSecret: null, icalUidDomain: "northyhost.com" }, store: t.store, registry: new ProviderRegistry([]) };
    const ics = await exportCalendar(svc, token, NOW);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270202");
    expect(ics).not.toContain("Kari");

    const next = await rotateExportToken(t.store, "org", "u1");
    expect(next).not.toBe(token);
    expect(await exportCalendar(svc, token, NOW)).toBeNull();
    expect(await exportCalendar(svc, next, NOW)).toContain("BEGIN:VCALENDAR");
  });

  it("manuelt sperrede dager eksporteres som opptatt, slått sammen, uten å doble bookinger eller gi kanalen egne sperringer i retur", async () => {
    const t = setup();
    const svc = { config: { channex: { enabled: false, apiKey: null, baseUrl: "", webhookSecret: null }, cronSecret: null, icalUidDomain: "northyhost.com" }, store: t.store, registry: new ProviderRegistry([]) };
    t.store.addBooking({ organizationId: "org", propertyId: "p1", unitId: "u1", channel: "direct", source: "website" as never, externalRef: null as never, checkIn: "2027-02-02", checkOut: "2027-02-06", kind: "reservation", guestName: "Kari Nordmann" });
    // Sperring importert fra Airbnb ligger som opphold med kanalen på.
    t.store.addBooking({ organizationId: "org", propertyId: "p1", unitId: "u1", channel: "airbnb", source: "ical" as never, externalRef: "air-1" as never, checkIn: "2027-03-01", checkOut: "2027-03-04", kind: "block", guestName: null as never });
    const day = (date: string, closed = true) => ({ unitId: "u1", date, price: null, minStay: null, closed });
    t.store.calendar.push(
      day("2027-02-10"), day("2027-02-11"), day("2027-02-12"), // tre sperrede dager på rad
      day("2027-02-20"), // én enkeltdag
      day("2027-02-03"), // sperret dag som allerede dekkes av en booking
      day("2027-03-02"), // sperret dag oppå Airbnb-sperringen
      day("2027-02-15", false), // bare prisoverstyring, ikke sperret
      { unitId: "u2", date: "2027-02-25", price: null, minStay: null, closed: true }, // annen enhet
    );
    expect(closedBlocks("u1", t.store.calendar).map((b) => [b.checkIn, b.checkOut])).toContainEqual(["2027-02-10", "2027-02-13"]);

    const token = await ensureExportToken(t.store, "org", "u1");
    const ics = (await exportCalendar(svc, token, NOW))!;
    const events = [...ics.matchAll(/DTSTART;VALUE=DATE:(\d+)\r\nDTEND;VALUE=DATE:(\d+)\r\nSUMMARY:([^\r]+)/g)].map((m) => [m[1], m[2], m[3]]);
    expect(events).toEqual([
      ["20270202", "20270206", "Reserved"],
      ["20270210", "20270213", "Not available"],
      ["20270220", "20270221", "Not available"],
      ["20270301", "20270304", "Not available"],
    ]);
    expect(ics).not.toContain("20270225");
    // Stabil UID for sperringen, så kanalen ikke ser en ny hendelse ved hver henting.
    expect(ics).toContain("UID:sperret-u1-2027-02-10@northyhost.com");
    expect(await exportCalendar(svc, token, NOW)).toContain("UID:sperret-u1-2027-02-10@northyhost.com");

    // Airbnb sin egen lenke: verken Airbnbs sperring eller en «sperret dag» oppå den kommer i retur.
    t.store.exportTokens.set("airbnb-token", { connectionId: "c-air" });
    t.store.addConnection({ id: "c-air", organizationId: "org", propertyId: "p1", unitId: "u1", provider: "ical", channel: "airbnb", enabled: true } as never);
    const forAirbnb = await exportCalendar(svc, "airbnb-token", NOW);
    expect(forAirbnb).not.toContain("20270301");
    expect(forAirbnb).not.toContain("20270302");
    expect(forAirbnb).toContain("DTSTART;VALUE=DATE:20270210");
  });

  it("oversikten viser ærlig status per kalender og advarer etter 30 minutter uten synk", async () => {
    const t = setup();
    t.feeds.set(AIRBNB_URL, cal([{ uid: "r1", from: "2027-02-01", to: "2027-02-04", summary: "Reserved" }, { uid: "b1", from: "2027-03-01", to: "2027-03-02", summary: "Airbnb (Not available)" }]));
    await t.connect("airbnb", AIRBNB_URL);
    const props = [{ id: "p1", unitId: "u1", name: "Fjordhytta" }, { id: "p2", unitId: "u2", name: "Bryggeloftet" }];
    let o = await buildOverview(t.store, "org", props, { now: NOW, createExportTokens: true });
    expect(o.stale).toBe(false);
    expect(o.properties[0].connections[0]).toMatchObject({ channelLabel: "Airbnb", upcoming: 2, reservations: 1, blocks: 1, lastError: null, lastSyncedAt: NOW.toISOString() });
    expect(o.properties[1].connections).toEqual([]);
    expect(o.properties.every((p) => /^[a-f0-9]{64}$/.test(p.exportToken ?? ""))).toBe(true);
    expect(o.log).toHaveLength(1);

    const later = new Date(NOW.getTime() + 45 * 60_000);
    t.setNow(later);
    t.feeds.set(AIRBNB_URL, 500);
    await syncOrganization(t.ctx, "org");
    o = await buildOverview(t.store, "org", props, { now: later });
    expect(o.stale).toBe(true);
    expect(o.oldestSyncAt).toBe(NOW.toISOString());
    expect(o.properties[0].connections[0]).toMatchObject({ lastError: expect.stringMatching(/500/), consecutiveFailures: 1, lastSyncedAt: NOW.toISOString(), lastAttemptAt: later.toISOString() });
  });

  it("reservesynk: bare kalendere som ikke er forsøkt på 15 minutter regnes som utdaterte", () => {
    const base = { organizationId: "org", propertyId: null, unitId: "u1", provider: "ical" as const, channel: "airbnb" as const, enabled: true };
    const at = (min: number) => new Date(NOW.getTime() - min * 60_000).toISOString();
    const stale = staleConnections(
      [
        { ...base, id: "fersk", lastSyncedAt: at(5) },
        { ...base, id: "gammel", lastSyncedAt: at(20) },
        { ...base, id: "feiler-nylig", lastSyncedAt: at(300), lastAttemptAt: at(2) },
        { ...base, id: "aldri" },
        { ...base, id: "av", enabled: false, lastSyncedAt: at(500) },
      ],
      NOW,
    );
    expect(stale.map((c) => c.id)).toEqual(["gammel", "aldri"]);
  });
});

describe("demomodus", () => {
  function demo() {
    const d = (iso: string) => {
      const [y, m, day] = iso.split("-").map(Number);
      return new Date(y, m - 1, day);
    };
    const state: DemoDataState = {
      properties: [{ id: "p1", unitId: "p1", name: "Fjordhytta" }, { id: "p2", unitId: "p2", name: "Bryggeloftet" }],
      guests: [{ id: "g1", name: "Ola Hansen" }],
      bookings: [
        { id: "b1", code: "FJ-AAAAA", propertyId: "p2", unitId: "p2", guestId: "g1", channel: "direct", checkIn: d("2027-01-10"), checkOut: d("2027-01-14"), nights: 4, adults: 2, children: 0, status: "bekreftet", accommodation: 0, cleaningFee: 0, channelFee: 0, taxes: 0, total: 0, paid: 0, createdAt: d("2026-12-01"), kind: "reservation", source: "website" },
      ],
      seq: 1000,
    };
    const store = new DemoChannelStore(async () => state);
    return { state, t: setup(store), store };
  }

  it("importerte opphold havner i demodataene dashbordet leser, og egne bookinger røres ikke", async () => {
    const { state, t } = demo();
    t.feeds.set(AIRBNB_URL, cal([{ uid: "r1", from: "2027-02-01", to: "2027-02-04", summary: "Reserved" }, { uid: "b1", from: "2027-03-01", to: "2027-03-03", summary: "Airbnb (Not available)" }]));
    const r = await connectCalendar(t.ctx, { organizationId: "demo", propertyId: "p1", unitId: "p1", channel: "airbnb", url: AIRBNB_URL });
    expect(r).toMatchObject({ ok: true, found: 2 });
    const imported = state.bookings.filter((b) => b.source === "ical");
    expect(imported.map((b) => [b.propertyId, b.channel, b.kind, b.nights, b.status, b.checkIn.getDate()])).toEqual([
      ["p1", "airbnb", "reservation", 3, "bekreftet", 1],
      ["p1", "airbnb", "block", 2, "bekreftet", 1],
    ]);
    // Idempotent, og avlyses når det forsvinner.
    await syncOrganization(t.ctx, "demo");
    expect(state.bookings).toHaveLength(3);
    t.feeds.set(AIRBNB_URL, cal([{ uid: "r1", from: "2027-02-01", to: "2027-02-04", summary: "Reserved" }]));
    await syncOrganization(t.ctx, "demo");
    expect(state.bookings.find((b) => b.kind === "block")!.status).toBe("avbestilt");
    expect(state.bookings.find((b) => b.id === "b1")!.status).toBe("bekreftet");
    // Lageret nekter å avlyse noe det ikke har importert selv.
    await t.store.cancelBooking("b1");
    expect(state.bookings.find((b) => b.id === "b1")!.status).toBe("bekreftet");
  });

  it("eksempelkalenderne går gjennom vanlig synk uten nett og viser et varsel om dobbeltbooking", async () => {
    const { state, t, store } = demo();
    const made = await store.seedExamples(NOW);
    expect(made.map((c) => [c.channel, c.demo])).toEqual([["airbnb", true], ["booking", true]]);
    expect(await store.seedExamples(NOW)).toEqual([]);
    // Eksempelkalenderne svarer fra minnet.
    t.ctx.providerFor = (c) =>
      createICalProvider({ fetchImpl: (async () => new Response(store.demoFeeds.get(c.id)!, { status: 200 })) as unknown as typeof fetch, resolve: async () => ["93.184.216.34"] });
    const s = await syncOrganization(t.ctx, "demo");
    expect(s).toMatchObject({ connections: 2, failed: 0, created: 4, conflicts: 1 });
    expect(t.fetched).toEqual([]);
    const [conflict] = await openConflicts(store, "demo");
    expect(conflict).toMatchObject({ propertyName: "Bryggeloftet", overlapFrom: "2027-01-11", overlapTo: "2027-01-14" });
    expect([conflict.a.label, conflict.b.label]).toEqual(["Direktebooking FJ-AAAAA", "Booking.com (kalender)"]);
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0].to).toEqual(["eier@demo.example"]);
    expect(state.bookings.filter((b) => b.source === "ical")).toHaveLength(4);
  });
});
