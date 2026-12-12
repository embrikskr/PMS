import { createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertPublicUrl, createGuardedFetch, fetchICal, isPrivateAddress } from "./fetch";
import { parseICal } from "./parse";

// Selvsignert sertifikat for «feed.test», bare til denne testen. Beskytter ingenting.
const TEST_KEY = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg60QEpYWU2i/hKY8r
VpQLVw7g7mPrO0/MvCoE6YaE9tihRANCAAQroZCzYqvYv5vCClkgUIDr3Bm4ZE97
iWQLnjzdBXROV1i+7U7nCQ+HQkCjO0GzsoxS+q0odmRLEA5FsjQrwoyo
-----END PRIVATE KEY-----`;
const TEST_CERT = `-----BEGIN CERTIFICATE-----
MIIBljCCATugAwIBAgIUDkQ0eMUL8yjKWDsmOTVUKMYF3uEwCgYIKoZIzj0EAwIw
FDESMBAGA1UEAwwJZmVlZC50ZXN0MCAXDTI2MTIxMjE2NTUyNFoYDzIxMjYxMTE4
MTY1NTI0WjAUMRIwEAYDVQQDDAlmZWVkLnRlc3QwWTATBgcqhkjOPQIBBggqhkjO
PQMBBwNCAAQroZCzYqvYv5vCClkgUIDr3Bm4ZE97iWQLnjzdBXROV1i+7U7nCQ+H
QkCjO0GzsoxS+q0odmRLEA5FsjQrwoyoo2kwZzAdBgNVHQ4EFgQU48Q9EPUsgh07
UXs/Hx8SeLL/fm0wHwYDVR0jBBgwFoAU48Q9EPUsgh07UXs/Hx8SeLL/fm0wDwYD
VR0TAQH/BAUwAwEB/zAUBgNVHREEDTALgglmZWVkLnRlc3QwCgYIKoZIzj0EAwID
SQAwRgIhAIAat6dDggx447xi2h94gfBhzGrB2vwi0iQdVIGwf9QhAiEAnw/6aVvR
MQiWo3WAYdHy8q5z7mSdhY+XDA+czZVLQ3U=
-----END CERTIFICATE-----`;

const ICS = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:a\r\nDTSTART;VALUE=DATE:20270102\r\nDTEND;VALUE=DATE:20270105\r\nSUMMARY:Reserved\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
const publicDns = async () => ["93.184.216.34"];

describe("SSRF-vern", () => {
  it("kjenner igjen interne adresser i alle skrivemåter", () => {
    for (const ip of [
      "0.0.0.0",
      "127.0.0.1",
      "10.0.0.1",
      "100.64.0.1",
      "169.254.169.254",
      "172.16.0.1",
      "192.168.0.1",
      "192.0.0.8",
      "224.0.0.1",
      "::",
      "::1",
      "fe80::1",
      "febf::1",
      "fc00::1",
      "fd12:3456::1",
      "ff02::1",
      "::ffff:127.0.0.1",
      "::ffff:7f00:1",
      "::ffff:a9fe:a9fe",
      "64:ff9b::a00:1",
      "ikke-en-ip",
    ]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });

  it("avviser alt annet enn https, interne navn, egne porter og innlogging i lenken", async () => {
    const bad: [string, RegExp][] = [
      ["http://example.com/a.ics", /https/],
      ["ftp://example.com/a.ics", /https/],
      ["file:///etc/passwd", /https/],
      ["javascript:alert(1)", /https/],
      ["ikke en lenke", /Ugyldig/],
      ["https://localhost/a.ics", /intern/],
      ["https://noe.localhost/a.ics", /intern/],
      ["https://db/a.ics", /intern/],
      ["https://tjeneste.internal/a.ics", /intern/],
      ["https://printer.local/a.ics", /intern/],
      ["https://127.0.0.1/a.ics", /intern/],
      ["https://2130706433/a.ics", /intern/], // 127.0.0.1 som heltall
      ["https://0x7f.1/a.ics", /intern/],
      ["https://[::1]/a.ics", /intern/],
      ["https://[::ffff:10.0.0.1]/a.ics", /intern/],
      ["https://169.254.169.254/latest/meta-data", /intern/],
      ["https://example.com:8443/a.ics", /port/],
      ["https://bruker:pass@example.com/a.ics", /brukernavn/],
    ];
    for (const [url, re] of bad) {
      await expect(assertPublicUrl(url, publicDns), url).rejects.toThrow(re);
    }
    // Offentlig navn som peker innover (DNS), også når bare én av adressene er intern.
    await expect(assertPublicUrl("https://evil.example/a.ics", async () => ["10.0.0.5"])).rejects.toThrow(/intern/);
    await expect(assertPublicUrl("https://evil.example/a.ics", async () => ["93.184.216.34", "127.0.0.1"])).rejects.toThrow(/intern/);
    await expect(assertPublicUrl("https://evil.example/a.ics", async () => [])).rejects.toThrow(/intern/);
    await expect(
      assertPublicUrl("https://finnes-ikke.example/a.ics", async () => {
        throw new Error("ENOTFOUND");
      }),
    ).rejects.toThrow(/Fant ikke/);
    // webcal:// er vanlig hos kanalene og betyr https.
    expect((await assertPublicUrl(" webcal://www.airbnb.com/calendar/ical/1.ics?s=abc ", publicDns)).toString()).toBe(
      "https://www.airbnb.com/calendar/ical/1.ics?s=abc",
    );
  });

  it("sjekker hvert hopp i en omdirigering og gir opp etter fem", async () => {
    const toMetadata = (async () => new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest" } })) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: toMetadata, resolve: publicDns })).rejects.toThrow(/intern/);

    const toHttp = (async () => new Response(null, { status: 301, headers: { location: "http://a.example/x.ics" } })) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: toHttp, resolve: publicDns })).rejects.toThrow(/https/);

    let n = 0;
    const loop = (async () => new Response(null, { status: 302, headers: { location: `https://a.example/${++n}` } })) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: loop, resolve: publicDns })).rejects.toThrow(/omdirigeringer/);
    expect(n).toBe(5);
  });

  it("stopper for store svar og svar som ikke er en kalender", async () => {
    const huge = (async () => new Response("x".repeat(6 * 1024 * 1024), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: huge, resolve: publicDns })).rejects.toThrow(/for stor/);

    const declared = (async () => new Response("x", { status: 200, headers: { "content-length": String(50 * 1024 * 1024) } })) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: declared, resolve: publicDns })).rejects.toThrow(/for stor/);

    const html = (async () => new Response("<html>Logg inn</html>", { status: 200 })) as unknown as typeof fetch;
    const res = await fetchICal("https://a.example/x.ics", {}, { fetchImpl: html, resolve: publicDns });
    expect(() => parseICal(res.body)).toThrow(/VCALENDAR/);
  });

  it("gir feilmeldinger verten forstår", async () => {
    const status = (s: number) => (async () => new Response("nei", { status: s })) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: status(403), resolve: publicDns })).rejects.toThrow(/avviste lenken/);
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: status(404), resolve: publicDns })).rejects.toThrow(/finner ikke kalenderen/);
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: status(503), resolve: publicDns })).rejects.toThrow(/prøver igjen/);
    const timeout = (async () => {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    }) as unknown as typeof fetch;
    await expect(fetchICal("https://a.example/x.ics", {}, { fetchImpl: timeout, resolve: publicDns })).rejects.toThrow(/15 sekunder/);
  });
});

describe("standard transport (https med vern i DNS-oppslaget)", () => {
  let server: Server;
  let port = 0;
  const seen: Record<string, string | undefined>[] = [];

  beforeAll(async () => {
    server = createServer({ key: TEST_KEY, cert: TEST_CERT }, (req, res) => {
      seen.push({ host: req.headers.host, inm: req.headers["if-none-match"] as string | undefined, path: req.url });
      if (req.url === "/redirect") {
        res.writeHead(302, { location: "https://feed.test/cal.ics" }).end();
      } else if (req.headers["if-none-match"] === '"v1"') {
        res.writeHead(304, { etag: '"v1"' }).end();
      } else {
        res.writeHead(200, { "content-type": "text/calendar", etag: '"v1"' }).end(ICS);
      }
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it("henter en kalender over TLS, med ETag og 304", async () => {
    const f = createGuardedFetch({ resolve: async () => ["127.0.0.1"], allowPrivate: true, ca: TEST_CERT });
    const res = await f(`https://feed.test:${port}/cal.ics`, { headers: { accept: "text/calendar" } });
    expect(res.status).toBe(200);
    expect(res.headers.get("etag")).toBe('"v1"');
    expect(await res.text()).toBe(ICS);
    expect(seen.at(-1)?.host).toBe(`feed.test:${port}`);

    const again = await f(`https://feed.test:${port}/cal.ics`, { headers: { "if-none-match": '"v1"' } });
    expect(again.status).toBe(304);

    const redirect = await f(`https://feed.test:${port}/redirect`);
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get("location")).toBe("https://feed.test/cal.ics");
  });

  it("nekter å koble til når navnet peker på en intern adresse i tilkoblingsøyeblikket", async () => {
    // Samme server og sertifikat, men uten unntaket: oppslaget gir 127.0.0.1 og skal stoppes.
    const before = seen.length;
    const f = createGuardedFetch({ resolve: async () => ["127.0.0.1"], ca: TEST_CERT });
    await expect(f(`https://feed.test:${port}/cal.ics`)).rejects.toThrow(/intern/);
    expect(seen.length).toBe(before);
    await expect(f(`http://feed.test:${port}/cal.ics`)).rejects.toThrow(/https/);
  });

  it("avbrytes av tidsavbrudd", async () => {
    const f = createGuardedFetch({ resolve: () => new Promise(() => {}), allowPrivate: true, ca: TEST_CERT });
    const controller = new AbortController();
    const p = f(`https://feed.test:${port}/cal.ics`, { signal: controller.signal });
    controller.abort();
    await expect(p).rejects.toThrow();
  });
});
