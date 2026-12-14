import { afterEach, describe, expect, it, vi } from "vitest";

/** host.ts leser miljøvariabler ved import, så hver test laster modulen på nytt. */
async function load(env: Record<string, string | undefined> = {}) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return import("../host");
}

const KEYS = ["NEXT_PUBLIC_SITES_DOMAIN", "APP_HOSTS", "SITES_CUSTOM_DOMAINS", "NEXT_PUBLIC_SITE_URL"];
afterEach(() => {
  for (const k of KEYS) delete process.env[k];
});

describe("vert-ruting", () => {
  it("finner underdomener", async () => {
    const { siteKeyForHost } = await load();
    expect(siteKeyForHost("nordichosts.northguest.site")).toBe("nordichosts");
    expect(siteKeyForHost("NordicHosts.Northguest.Site:443")).toBe("nordichosts");
    expect(siteKeyForHost("nordichosts.localhost:3000")).toBe("nordichosts");
    expect(siteKeyForHost("localhost:3000")).toBeNull();
    expect(siteKeyForHost(null)).toBeNull();
  });

  it("ruter aldri reserverte underdomener", async () => {
    const { siteKeyForHost } = await load();
    for (const sub of ["www", "app", "api", "admin", "mail", "book", "sites", "status", "staging"]) expect(siteKeyForHost(`${sub}.northguest.site`)).toBeNull();
  });

  it("avviser rare underdomener", async () => {
    const { siteKeyForHost } = await load();
    expect(siteKeyForHost("a.b.northguest.site")).toBeNull();
    expect(siteKeyForHost("-x.northguest.site")).toBeNull();
    expect(siteKeyForHost("x_y.northguest.site")).toBeNull();
  });

  it("lar egne domener være av til de skrus på", async () => {
    const { siteKeyForHost } = await load();
    expect(siteKeyForHost("book.minhytte.no")).toBeNull();
  });

  it("sender egne domener videre når det er skrudd på, men aldri våre egne", async () => {
    const { siteKeyForHost } = await load({ SITES_CUSTOM_DOMAINS: "1", APP_HOSTS: "northguest.com,www.northguest.com", NEXT_PUBLIC_SITE_URL: "https://app.northguest.com" });
    expect(siteKeyForHost("book.minhytte.no")).toBe("book.minhytte.no");
    expect(siteKeyForHost("WWW.MinHytte.no:443")).toBe("www.minhytte.no");
    for (const own of ["northguest.com", "www.northguest.com", "app.northguest.com", "northguest.site", "prosjekt.vercel.app", "localhost", "127.0.0.1", "10.0.0.5:3000"]) expect(siteKeyForHost(own)).toBeNull();
  });

  it("skriver om til /s/<nøkkel>, men lar booking, betaling og API gå til appen", async () => {
    const { siteRewrite } = await load();
    const { NextRequest } = await import("next/server");
    const req = (path: string, host = "nordichosts.northguest.site") => new NextRequest(`https://${host}${path}`, { headers: { host } });
    const target = (path: string) => siteRewrite(req(path))?.headers.get("x-middleware-rewrite") ?? null;
    expect(target("/")).toBe("https://nordichosts.northguest.site/s/nordichosts");
    expect(target("/enheter/p1")).toBe("https://nordichosts.northguest.site/s/nordichosts/enheter/p1");
    expect(target("/sitemap.xml")).toBe("https://nordichosts.northguest.site/s/nordichosts/sitemap.xml");
    for (const path of ["/api/book/x", "/book/nordichosts", "/betal/abc", "/_next/static/x.js", "/s/nordichosts"]) expect(siteRewrite(req(path))).toBeNull();
    expect(siteRewrite(req("/", "northguest.site"))).toBeNull();
  });
});
