import { describe, expect, it } from "vitest";
import { generateICal, foldLine } from "./generate";
import { parseICal, toSnapshotEvents, unfoldLines } from "./parse";
import { assertPublicUrl, fetchICal, isPrivateAddress } from "./fetch";

const AIRBNB = [
  "BEGIN:VCALENDAR",
  "PRODID;X-RICAL-TZSOURCE=TZINFO:-//Airbnb Inc//Hosting Calendar 0.8.8//EN",
  "CALSCALE:GREGORIAN",
  "VERSION:2.0",
  "BEGIN:VEVENT",
  "DTEND;VALUE=DATE:20270105",
  "DTSTART;VALUE=DATE:20270102",
  "UID:1418fb94e984-2a1b2c3d4e5f@airbnb.com",
  "DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/HMABCDEF\\nPhone Number (Last 4 Digits): 1234",
  "SUMMARY:Reserved",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTEND;VALUE=DATE:20270120",
  "DTSTART;VALUE=DATE:20270115",
  "UID:7f2f-blocked@airbnb.com",
  "SUMMARY:Airbnb (Not available)",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const BOOKING = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Booking.com//NONSGML//EN
BEGIN:VEVENT
UID:abc123@booking.com
DTSTART;VALUE=DATE:20270210
DTEND;VALUE=DATE:20270213
SUMMARY:CLOSED - Not available
BEGIN:VALARM
TRIGGER:-PT15M
DESCRIPTION:ignore me
END:VALARM
END:VEVENT
BEGIN:VEVENT
UID:cancelled@booking.com
STATUS:CANCELLED
DTSTART;VALUE=DATE:20270301
DTEND;VALUE=DATE:20270302
END:VEVENT
END:VCALENDAR
`;

describe("iCal-parser", () => {
  it("leser Airbnb og skiller reservasjon fra blokk", () => {
    const ev = toSnapshotEvents(parseICal(AIRBNB));
    expect(ev).toHaveLength(2);
    expect(ev[0]).toMatchObject({ checkIn: "2027-01-02", checkOut: "2027-01-05", kind: "reservation" });
    expect(ev[0].description).toContain("Phone Number");
    expect(ev[1]).toMatchObject({ checkIn: "2027-01-15", checkOut: "2027-01-20", kind: "block" });
  });

  it("leser Booking.com, hopper over VALARM og avlyste", () => {
    const ev = toSnapshotEvents(parseICal(BOOKING));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ uid: "abc123@booking.com", checkIn: "2027-02-10", checkOut: "2027-02-13", kind: "reservation" });
    expect(ev[0].description).toBeNull();
  });

  it("tåler foldede linjer, dato-tid, manglende DTEND og DURATION", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:a",
      "DTSTART:20270401T150000Z",
      "DTEND:20270403T110000Z",
      "SUMMARY:Lang tit",
      " tel",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:b",
      "DTSTART;VALUE=DATE:20270410",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:c",
      "DTSTART;VALUE=DATE:20270420",
      "DURATION:P1W",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n");
    const ev = toSnapshotEvents(parseICal(text));
    expect(ev.map((e) => [e.uid, e.checkIn, e.checkOut])).toEqual([
      ["a", "2027-04-01", "2027-04-03"],
      ["b", "2027-04-10", "2027-04-11"],
      ["c", "2027-04-20", "2027-04-27"],
    ]);
    expect(ev[0].summary).toBe("Lang tittel");
  });

  it("lager stabile UID-er når de mangler eller gjentas", () => {
    const text = `BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART;VALUE=DATE:20270501
DTEND;VALUE=DATE:20270502
END:VEVENT
BEGIN:VEVENT
UID:dup
DTSTART;VALUE=DATE:20270601
DTEND;VALUE=DATE:20270602
END:VEVENT
BEGIN:VEVENT
UID:dup
DTSTART;VALUE=DATE:20270610
DTEND;VALUE=DATE:20270612
END:VEVENT
END:VCALENDAR`;
    const a = toSnapshotEvents(parseICal(text));
    const b = toSnapshotEvents(parseICal(text));
    expect(a.map((e) => e.uid)).toEqual(b.map((e) => e.uid));
    expect(new Set(a.map((e) => e.uid)).size).toBe(3);
  });

  it("avviser noe som ikke er iCal", () => {
    expect(() => parseICal("<html>Logg inn</html>")).toThrow(/VCALENDAR/);
  });

  it("endrer hash når datoene endres", () => {
    const [a] = toSnapshotEvents(parseICal(AIRBNB));
    const [b] = toSnapshotEvents(parseICal(AIRBNB.replace("20270105", "20270106")));
    expect(a.uid).toBe(b.uid);
    expect(a.hash).not.toBe(b.hash);
  });
});

describe("iCal-eksport", () => {
  it("lager gyldig kalender som kan leses inn igjen, uten gjestedata", () => {
    const ics = generateICal(
      [
        { id: "b1", unitId: "u", checkIn: "2027-01-02", checkOut: "2027-01-05", status: "confirmed", kind: "reservation", channel: "direct", guestName: "Kari Nordmann" },
        { id: "b2", unitId: "u", checkIn: "2027-02-01", checkOut: "2027-02-03", status: "confirmed", kind: "block", channel: "direct" },
      ],
      { calendarName: "Hytte, Geilo; nr 1", uidDomain: "northyhost.com", now: new Date("2026-12-12T00:00:00Z") },
    );
    expect(ics).toContain("\r\n");
    expect(ics).not.toContain("Kari");
    expect(ics).toContain("X-WR-CALNAME:Hytte\\, Geilo\; nr 1");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270102");
    expect(ics).toContain("UID:b1@northyhost.com");
    const back = toSnapshotEvents(parseICal(ics));
    expect(back.map((e) => [e.checkIn, e.checkOut, e.kind])).toEqual([
      ["2027-01-02", "2027-01-05", "reservation"],
      ["2027-02-01", "2027-02-03", "block"],
    ]);
  });

  it("bretter lange linjer på maks 75 byte uten å kutte æøå", () => {
    const line = "X-WR-CALNAME:" + "æøå".repeat(40);
    const folded = foldLine(line);
    for (const part of folded.split("\r\n")) {
      expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(unfoldLines(folded).join("")).toBe(line);
  });
});

describe("trygg henting", () => {
  const publicDns = async () => ["93.184.216.34"];

  it("kjenner igjen private adresser", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:10.0.0.1"]) {
      expect(isPrivateAddress(ip)).toBe(true);
    }
    expect(isPrivateAddress("93.184.216.34")).toBe(false);
  });

  it("avviser http, interne verter og private IP-er", async () => {
    await expect(assertPublicUrl("http://example.com/a.ics", publicDns)).rejects.toThrow(/https/);
    await expect(assertPublicUrl("https://localhost/a.ics", publicDns)).rejects.toThrow(/intern/);
    await expect(assertPublicUrl("https://169.254.169.254/latest", publicDns)).rejects.toThrow(/intern/);
    await expect(assertPublicUrl("https://evil.example/a.ics", async () => ["10.0.0.5"])).rejects.toThrow(/intern/);
    await expect(assertPublicUrl("webcal://example.com/a.ics", publicDns)).resolves.toBeInstanceOf(URL);
  });

  it("sender ETag, håndterer 304 og sjekker omdirigeringer", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: URL, init: RequestInit) => {
      calls.push(url.toString());
      const h = new Headers(init.headers);
      if (url.hostname === "a.example") {
        return new Response(null, { status: 302, headers: { location: "https://b.example/cal.ics" } });
      }
      if (h.get("if-none-match") === '"v1"') return new Response(null, { status: 304 });
      return new Response(AIRBNB, { status: 200, headers: { etag: '"v1"' } });
    }) as unknown as typeof fetch;

    const first = await fetchICal("https://a.example/cal.ics", {}, { fetchImpl, resolve: publicDns });
    expect(first.notModified).toBe(false);
    expect(first.etag).toBe('"v1"');
    expect(calls).toEqual(["https://a.example/cal.ics", "https://b.example/cal.ics"]);

    const second = await fetchICal("https://b.example/cal.ics", { etag: '"v1"' }, { fetchImpl, resolve: publicDns });
    expect(second.notModified).toBe(true);

    const toInternal = (async () =>
      new Response(null, { status: 301, headers: { location: "https://127.0.0.1/x" } })) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x", {}, { fetchImpl: toInternal, resolve: publicDns })).rejects.toThrow(/intern/);
  });

  it("gir forståelig feil ved 404", async () => {
    const fetchImpl = (async () => new Response("nope", { status: 404 })) as unknown as typeof fetch;
    await expect(fetchICal("https://x.example/a.ics", {}, { fetchImpl, resolve: publicDns })).rejects.toThrow(/404/);
  });
});
