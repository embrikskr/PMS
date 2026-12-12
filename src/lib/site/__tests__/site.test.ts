import { describe, expect, it } from "vitest";
import { MAX_DATA_URL, defaultSiteConfig, normalizeDomain, normalizeSiteConfig, publishSettings, readWebsiteSettings, unpublishSettings } from "../config";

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

  it("slipper ikke inn store eller farlige data-URL-er", () => {
    const big = `data:image/png;base64,${"A".repeat(MAX_DATA_URL)}`;
    expect(normalizeSiteConfig({ logo: big }, base).logo).toBe("");
    expect(normalizeSiteConfig({ logo: "data:image/svg+xml;base64,PHN2Zz4=" }, base).logo).toBe("");
    expect(normalizeSiteConfig({ logo: "data:image/png;base64,iVBORw0KGgo=" }, base).logo).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(normalizeSiteConfig({ logo: "https://x.supabase.co/storage/v1/object/public/site-images/a/b.png" }, base).logo).toContain("site-images");
  });

  it("godtar tysk som gjestespråk", () => {
    expect(normalizeSiteConfig({ language: "de" }, base).language).toBe("de");
    expect(normalizeSiteConfig({ language: "xx" }, base).language).toBe("nb");
  });
});

describe("publisering", () => {
  it("er ikke publisert før verten publiserer", () => {
    const ws = readWebsiteSettings({ website: { draft: { heroTitle: "Hei" } } }, { name: "X" });
    expect(ws.draft.heroTitle).toBe("Hei");
    expect(ws.published).toBeNull();
    expect(readWebsiteSettings({}, { name: "X" }).published).toBeNull();
    expect(readWebsiteSettings(undefined, { name: "X" }).published).toBeNull();
  });

  it("publiser kopierer utkastet, og senere endringer i utkastet synes ikke", () => {
    const start = readWebsiteSettings({}, { name: "X" });
    const draft = { ...start.draft, heroTitle: "Første" };
    const pub = publishSettings(start, draft, new Date("2026-12-13T10:00:00Z"));
    expect(pub.published?.heroTitle).toBe("Første");
    expect(pub.publishedAt).toBe("2026-12-13T10:00:00.000Z");
    const later = readWebsiteSettings({ website: { ...pub, draft: { ...draft, heroTitle: "Andre" } } }, { name: "X" });
    expect(later.draft.heroTitle).toBe("Andre");
    expect(later.published?.heroTitle).toBe("Første");
  });

  it("ta ned fjerner publisert versjon, men beholder utkastet", () => {
    const pub = publishSettings(readWebsiteSettings({}, { name: "X" }), { ...defaultSiteConfig({ name: "X" }), heroTitle: "Hei" });
    const down = unpublishSettings(pub);
    expect(down.published).toBeNull();
    expect(down.publishedAt).toBeNull();
    expect(down.draft.heroTitle).toBe("Hei");
  });

  it("demomodus: publisert fra start, men ikke etter at verten har tatt siden ned", () => {
    const demo = readWebsiteSettings({}, { name: "Nordic Hosts AS" }, "", { demoPublished: true });
    expect(demo.published).not.toBeNull();
    const down = unpublishSettings(demo);
    expect(readWebsiteSettings({ website: down }, { name: "Nordic Hosts AS" }, "", { demoPublished: true }).published).toBeNull();
  });
});


