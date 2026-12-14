import { describe, expect, it } from "vitest";
import { dnsRecordsFor, domainKey, evaluateDns, isApexDomain, rejectDomain, verificationValue, A_RECORD, type DnsVerdict, type DomainEnv } from "../domain-rules";
import { MemoryDomainStore, claimDomain, findVerifiedOrg, verifyDomain, type DnsCheck } from "../domain-store";
import { isReservedSlug } from "../reserved";

const env: DomainEnv = { sitesDomain: "northyhost.site", appHosts: ["northyhost.com", "www.northyhost.com", "app.northyhost.com"], cnameTarget: "sites.northyhost.site" };

describe("hvilke domener kan kreves", () => {
  it("godtar vanlige domener", () => {
    expect(rejectDomain("book.minhytte.no", env)).toBeNull();
    expect(rejectDomain("https://WWW.MinHytte.no/", env)).toBeNull();
  });
  it("avviser ugyldige", () => {
    for (const d of ["", "ikke et domene", "localhost", "minhytte", "192.168.1.1", "a..no", "-x.no"]) expect(rejectDomain(d, env)).toBe("invalid");
  });
  it("avviser våre egne og reserverte domener", () => {
    for (const d of ["northyhost.com", "www.northyhost.com", "app.northyhost.com", "x.northyhost.com", "northyhost.site", "nordichosts.northyhost.site", "sites.northyhost.site", "prosjekt.vercel.app", "x.localhost", "example.com", "abc.supabase.co"])
      expect(rejectDomain(d, env)).toBe("reserved");
  });
  it("sammenligner uten www og store bokstaver", () => {
    expect(domainKey("WWW.MinHytte.no")).toBe("minhytte.no");
    expect(domainKey("book.minhytte.no")).toBe("book.minhytte.no");
  });
  it("reserverer underdomener", () => {
    for (const s of ["www", "app", "API", "admin", "mail", "book"]) expect(isReservedSlug(s)).toBe(true);
    expect(isReservedSlug("nordichosts")).toBe(false);
  });
});

describe("DNS-poster og vurdering", () => {
  it("gir TXT for eierskap og CNAME/A for peking", () => {
    const sub = dnsRecordsFor("book.minhytte.no", "abc", env);
    expect(sub[0]).toEqual({ purpose: "verify", type: "TXT", name: "_fjordly-verify.book.minhytte.no", value: "fjordly-verify=abc" });
    expect(sub[1]).toMatchObject({ type: "CNAME", name: "book.minhytte.no", value: "sites.northyhost.site" });
    expect(dnsRecordsFor("minhytte.no", "abc", env)[1]).toMatchObject({ type: "A", value: A_RECORD });
    expect(dnsRecordsFor("www.minhytte.no", "abc", env)[1].type).toBe("CNAME");
    expect(isApexDomain("minhytte.co.uk")).toBe(true);
  });

  it("krever nøyaktig riktig token", () => {
    const ok = evaluateDns({ txt: [["fjordly-verify=", "abc"]], cname: ["sites.northyhost.site."], a: [] }, "abc", env);
    expect(ok).toMatchObject({ tokenFound: true, pointing: "ok" });
    expect(evaluateDns({ txt: [["fjordly-verify=abcd"]], cname: [], a: [] }, "abc", env).tokenFound).toBe(false);
    expect(evaluateDns({ txt: [["v=spf1 -all"], ["abc"]], cname: [], a: [] }, "abc", env).tokenFound).toBe(false);
    expect(evaluateDns({ txt: [[verificationValue("")]], cname: [], a: [] }, "", env).tokenFound).toBe(false);
  });

  it("peking alene er ikke eierskap", () => {
    const v = evaluateDns({ txt: [], cname: ["sites.northyhost.site"], a: [] }, "abc", env);
    expect(v).toMatchObject({ tokenFound: false, pointing: "ok" });
    expect(evaluateDns({ txt: [], cname: ["annet.example.net"], a: [] }, "abc", env).pointing).toBe("wrong");
    expect(evaluateDns({ txt: [], cname: [], a: [A_RECORD] }, "abc", env).pointing).toBe("ok");
    expect(evaluateDns({ txt: [], cname: [], a: ["1.2.3.4"] }, "abc", env)).toMatchObject({ pointing: "wrong", found: ["1.2.3.4"] });
    expect(evaluateDns({ txt: [], cname: [], a: [] }, "abc", env).pointing).toBe("missing");
  });
});

/** Later som DNS: `live` er tokenene som ligger i TXT for hvert domene akkurat nå. */
function dns(live: Record<string, string[]>, pointing: DnsVerdict["pointing"] = "ok"): DnsCheck {
  return async (domain, token) => ({ tokenFound: (live[domainKey(domain)] ?? []).includes(token), pointing, found: [] });
}

describe("domeneverifisering", () => {
  it("nytt krav er pending med tilfeldig token, og rutes ikke", async () => {
    const store = new MemoryDomainStore();
    const a = await claimDomain(store, "org-a", "Book.MinHytte.no", env);
    const b = await claimDomain(store, "org-b", "annet.no", env);
    if (!a.ok || !b.ok) throw new Error("skulle gått");
    expect(a.claim).toMatchObject({ domain: "book.minhytte.no", status: "pending", verifiedAt: null });
    expect(a.claim.token).toMatch(/^[0-9a-f]{32}$/);
    expect(a.claim.token).not.toBe(b.claim.token);
    expect(await findVerifiedOrg(store, "book.minhytte.no")).toBeNull();
  });

  it("avviser reserverte og ugyldige domener", async () => {
    const store = new MemoryDomainStore();
    expect(await claimDomain(store, "org-a", "app.northyhost.com", env)).toEqual({ ok: false, error: "reserved" });
    expect(await claimDomain(store, "org-a", "tull", env)).toEqual({ ok: false, error: "invalid" });
    expect(await store.getForOrg("org-a")).toBeNull();
  });

  it("blir ikke verifisert uten TXT-posten, selv om domenet peker riktig", async () => {
    const store = new MemoryDomainStore();
    await claimDomain(store, "org-a", "book.minhytte.no", env);
    const r = await verifyDomain(store, "org-a", dns({}, "ok"));
    expect(r.ok && r.claim.status).toBe("pending");
    expect(r.ok && r.claim.lastCheckedAt).toBeTruthy();
    expect(await findVerifiedOrg(store, "book.minhytte.no")).toBeNull();
  });

  it("en annens token i DNS hjelper ikke", async () => {
    const store = new MemoryDomainStore();
    const owner = await claimDomain(store, "eier", "minhytte.no", env);
    await claimDomain(store, "tyv", "minhytte.no", env);
    if (!owner.ok) throw new Error();
    const r = await verifyDomain(store, "tyv", dns({ "minhytte.no": [owner.claim.token] }));
    expect(r.ok && r.claim.status).toBe("pending");
  });

  it("pending hos én blokkerer ikke den reelle eieren: første som verifiserer vinner, andre krav slettes", async () => {
    const store = new MemoryDomainStore();
    await claimDomain(store, "tyv", "www.minhytte.no", env);
    const owner = await claimDomain(store, "eier", "minhytte.no", env);
    if (!owner.ok) throw new Error("eieren skal kunne kreve domenet selv om en annen har det som pending");
    const r = await verifyDomain(store, "eier", dns({ "minhytte.no": [owner.claim.token] }));
    expect(r).toMatchObject({ ok: true, newlyVerified: true });
    expect(r.ok && r.claim).toMatchObject({ status: "verified", pointsHere: true });
    expect(await store.getForOrg("tyv")).toBeNull();
    // Både med og uten www rutes til eieren.
    expect((await findVerifiedOrg(store, "minhytte.no"))?.organizationId).toBe("eier");
    expect((await findVerifiedOrg(store, "WWW.minhytte.no"))?.organizationId).toBe("eier");
  });

  it("et verifisert domene kan ikke tas av andre så lenge eierens TXT-post står", async () => {
    const store = new MemoryDomainStore();
    const owner = await claimDomain(store, "eier", "minhytte.no", env);
    if (!owner.ok) throw new Error();
    await verifyDomain(store, "eier", dns({ "minhytte.no": [owner.claim.token] }));
    const other = await claimDomain(store, "annen", "minhytte.no", env);
    if (!other.ok) throw new Error();
    // Selv med begge tokenene i DNS beholder den første domenet.
    const r = await verifyDomain(store, "annen", dns({ "minhytte.no": [owner.claim.token, other.claim.token] }));
    expect(r).toEqual({ ok: false, error: "taken" });
    expect((await findVerifiedOrg(store, "minhytte.no"))?.organizationId).toBe("eier");
  });

  it("domenet kan overtas når det har byttet eier (ny TXT, gammel borte)", async () => {
    const store = new MemoryDomainStore();
    const old = await claimDomain(store, "gammel", "minhytte.no", env);
    if (!old.ok) throw new Error();
    await verifyDomain(store, "gammel", dns({ "minhytte.no": [old.claim.token] }));
    const neu = await claimDomain(store, "ny", "minhytte.no", env);
    if (!neu.ok) throw new Error();
    const r = await verifyDomain(store, "ny", dns({ "minhytte.no": [neu.claim.token] }));
    expect(r).toMatchObject({ ok: true, newlyVerified: true });
    expect((await findVerifiedOrg(store, "minhytte.no"))?.organizationId).toBe("ny");
    expect(await store.getForOrg("gammel")).toBeNull();
  });

  it("lageret tillater aldri to verifiserte krav på samme domene", async () => {
    const store = new MemoryDomainStore();
    const base = { token: "x".repeat(32), status: "verified" as const, createdAt: "", verifiedAt: "", lastCheckedAt: null, pointsHere: true };
    expect(await store.save({ ...base, organizationId: "a", domain: "minhytte.no", key: "minhytte.no" })).toBe(true);
    expect(await store.save({ ...base, organizationId: "b", domain: "www.minhytte.no", key: "minhytte.no" })).toBe(false);
  });

  it("samme domene på nytt beholder token og status; nytt domene starter på pending", async () => {
    const store = new MemoryDomainStore();
    const first = await claimDomain(store, "eier", "minhytte.no", env);
    if (!first.ok) throw new Error();
    await verifyDomain(store, "eier", dns({ "minhytte.no": [first.claim.token] }));
    const again = await claimDomain(store, "eier", "www.minhytte.no", env);
    expect(again.ok && again.claim).toMatchObject({ token: first.claim.token, status: "verified", domain: "www.minhytte.no" });
    const moved = await claimDomain(store, "eier", "nytt.no", env);
    expect(moved.ok && moved.claim.status).toBe("pending");
    expect(await findVerifiedOrg(store, "minhytte.no")).toBeNull();
  });

  it("verifisert domene som ikke peker hit er merket slik", async () => {
    const store = new MemoryDomainStore();
    const c = await claimDomain(store, "eier", "minhytte.no", env);
    if (!c.ok) throw new Error();
    const r = await verifyDomain(store, "eier", dns({ "minhytte.no": [c.claim.token] }, "missing"));
    expect(r.ok && r.claim).toMatchObject({ status: "verified", pointsHere: false });
  });

  it("sjekk uten krav gir feil", async () => {
    expect(await verifyDomain(new MemoryDomainStore(), "ingen", dns({}))).toEqual({ ok: false, error: "none" });
  });
});
