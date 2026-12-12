import { describe, expect, it } from "vitest";
import { defaultSiteConfig, normalizeDomain, normalizeSiteConfig, readWebsiteSettings } from "../config";
import { siteKeyForHost } from "../host";

describe("nettsideoppsett", () => {
  const base = defaultSiteConfig({ name: "Nordic Hosts AS" });

  it("fjerner selskapsform fra navnet", () => {
    expect(base.name).toBe("Nordic Hosts");
  });

  it("avviser ugyldige farger, maler og bilder", () => {
    const c = normalizeSiteConfig({ template: "x", primary: "red", heroImage: "javascript:alert(1)", units: [1, "p1"] }, base);
    expect(c.template).toBe("fjord");
    expect(c.primary).toBe(base.primary);
    expect(c.heroImage).toBe(base.heroImage);
    expect(c.units).toEqual(["p1"]);
  });

  it("rydder domener", () => {
    expect(normalizeDomain("https://Book.MinHytte.no/")).toBe("book.minhytte.no");
    expect(normalizeDomain("ikke et domene")).toBe("");
  });

  it("bruker utkast når ingenting er publisert", () => {
    const ws = readWebsiteSettings({ website: { draft: { heroTitle: "Hei" } } }, { name: "X" });
    expect(ws.draft.heroTitle).toBe("Hei");
    expect(ws.published).toBeNull();
  });
});

describe("vertsnavn", () => {
  it("finner underdomener", () => {
    expect(siteKeyForHost("nordichosts.fjordly.site")).toBe("nordichosts");
    expect(siteKeyForHost("nordichosts.localhost:3000")).toBe("nordichosts");
    expect(siteKeyForHost("www.fjordly.site")).toBeNull();
    expect(siteKeyForHost("localhost:3000")).toBeNull();
  });
  it("lar egne domener være av til de skrus på", () => {
    expect(siteKeyForHost("book.minhytte.no")).toBeNull();
  });
});
