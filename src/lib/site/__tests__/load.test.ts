import { beforeEach, describe, expect, it, vi } from "vitest";

/** loadSite i demomodus (ingen Supabase): publisering, forhåndsvisning og ruting av eget domene. */
const req = { cookies: new Map<string, string>(), headers: new Headers() };
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (req.cookies.has(name) ? { name, value: req.cookies.get(name)! } : undefined) }),
  headers: async () => req.headers,
}));

import { getRepo } from "@/lib/data";
import { unpublishSettings, publishSettings, readWebsiteSettings } from "../config";
import { claimDomain, getDomainStore, verifyDomain } from "../domain-store";
import { isSitePublished, loadSite, PREVIEW_COOKIE } from "../load";

async function setWebsite(change: (ws: ReturnType<typeof readWebsiteSettings>) => unknown) {
  const repo = await getRepo();
  const { org } = await repo.snapshot();
  await repo.updateOrgSettings({ website: change(readWebsiteSettings(org.settings, org, "", { demoPublished: true })) });
}

beforeEach(async () => {
  req.cookies.clear();
  req.headers = new Headers();
  await setWebsite((ws) => publishSettings(ws, ws.draft));
  await (await getDomainStore()).remove("demo");
});

describe("publisering", () => {
  it("demo-organisasjonen er publisert og vises", async () => {
    const s = await loadSite("nordichosts");
    expect(s).toMatchObject({ published: true, preview: false, base: "/s/nordichosts" });
    expect(s!.listings.length).toBeGreaterThan(0);
    expect(await isSitePublished("nordichosts")).toBe(true);
  });

  it("upublisert nettside finnes ikke for gjester (404), heller ikke for booking", async () => {
    await setWebsite(unpublishSettings);
    expect(await loadSite("nordichosts")).toBeNull();
    expect(await isSitePublished("nordichosts")).toBe(false);
  });

  it("eieren kan forhåndsvise upublisert side, og den er merket som forhåndsvisning", async () => {
    await setWebsite(unpublishSettings);
    req.cookies.set(PREVIEW_COOKIE, "nordichosts");
    expect(await loadSite("nordichosts")).toMatchObject({ published: false, preview: true });
  });

  it("gjester ser publisert versjon, ikke utkastet", async () => {
    await setWebsite((ws) => ({ ...ws, draft: { ...ws.draft, heroTitle: "Bare i utkastet" } }));
    expect((await loadSite("nordichosts"))!.config.heroTitle).not.toBe("Bare i utkastet");
    req.cookies.set(PREVIEW_COOKIE, "nordichosts");
    expect((await loadSite("nordichosts"))!.config.heroTitle).toBe("Bare i utkastet");
  });

  it("ukjente og reserverte navn gir ingenting", async () => {
    expect(await loadSite("finnes-ikke")).toBeNull();
    expect(await loadSite("admin")).toBeNull();
    expect(await loadSite("%E0%A4%A")).toBeNull();
    expect(await isSitePublished("finnes-ikke")).toBe(false);
  });
});

describe("eget domene", () => {
  it("rutes bare når det er verifisert", async () => {
    const store = await getDomainStore();
    const c = await claimDomain(store, "demo", "book.nordichosts.no");
    if (!c.ok) throw new Error();
    req.headers = new Headers({ host: "book.nordichosts.no", "x-site-base": "" });
    expect(await loadSite("book.nordichosts.no")).toBeNull();

    await verifyDomain(store, "demo", async () => ({ tokenFound: true, pointing: "ok", found: [] }));
    const s = await loadSite("book.nordichosts.no");
    expect(s).toMatchObject({ base: "", origin: "https://book.nordichosts.no" });
    expect((await loadSite("www.book.nordichosts.no"))?.site.slug).toBe("nordichosts");
    expect(await loadSite("annet.domene.no")).toBeNull();
  });

  it("verifisert domene som peker hit blir hovedadresse også fra /s/<slug>", async () => {
    const store = await getDomainStore();
    await claimDomain(store, "demo", "book.nordichosts.no");
    await verifyDomain(store, "demo", async () => ({ tokenFound: true, pointing: "ok", found: [] }));
    expect((await loadSite("nordichosts"))!.origin).toBe("https://book.nordichosts.no");
  });

  it("verifisert domene uten peking brukes ikke som hovedadresse", async () => {
    const store = await getDomainStore();
    await claimDomain(store, "demo", "book.nordichosts.no");
    await verifyDomain(store, "demo", async () => ({ tokenFound: true, pointing: "missing", found: [] }));
    expect((await loadSite("nordichosts"))!.origin).toBe("http://localhost:3000/s/nordichosts");
  });
});

describe("språk", () => {
  it("følger ?lang= og tar det med i interne lenker", async () => {
    const s = (await loadSite("nordichosts", "de"))!;
    expect(s.lang).toBe("de");
    expect(s.t.bookNow).toBe("Jetzt buchen");
    expect(s.href("/enheter", { inn: "2027-01-02" })).toBe("/s/nordichosts/enheter?inn=2027-01-02&lang=de");
  });
  it("faller tilbake til nettleserens språk, så sidens standard", async () => {
    req.headers = new Headers({ "accept-language": "fi-FI,fi;q=0.9" });
    expect((await loadSite("nordichosts"))!.lang).toBe("fi");
    req.headers = new Headers();
    const s = (await loadSite("nordichosts"))!;
    expect(s.lang).toBe("nb");
    expect(s.href("/enheter")).toBe("/s/nordichosts/enheter");
    expect(s.href()).toBe("/s/nordichosts");
  });
});
