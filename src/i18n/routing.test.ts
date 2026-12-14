import { describe, expect, it } from "vitest";
import {
  isMarketingPath,
  isNorwegianOnlyPath,
  isTranslatedPath,
  languageAlternates,
  localizedHref,
  localizedPath,
  resolveLocaleRoute,
  splitLocalePrefix,
  stripLocalePrefix,
} from "./routing";

describe("splitLocalePrefix", () => {
  it("kjenner igjen språkprefiks", () => {
    expect(splitLocalePrefix("/sv")).toEqual({ locale: "sv", path: "/" });
    expect(splitLocalePrefix("/sv/")).toEqual({ locale: "sv", path: "/" });
    expect(splitLocalePrefix("/en/priser")).toEqual({ locale: "en", path: "/priser" });
    expect(splitLocalePrefix("/fi/funksjoner/kalender/")).toEqual({ locale: "fi", path: "/funksjoner/kalender" });
  });
  it("lar andre stier være", () => {
    expect(splitLocalePrefix("/")).toEqual({ locale: null, path: "/" });
    expect(splitLocalePrefix("/s/hytta")).toEqual({ locale: null, path: "/s/hytta" });
    expect(splitLocalePrefix("/de/priser")).toEqual({ locale: null, path: "/de/priser" });
    expect(splitLocalePrefix("/svalbard")).toEqual({ locale: null, path: "/svalbard" });
    expect(stripLocalePrefix("/da/kontakt")).toBe("/kontakt");
  });
});

describe("hvilke sider finnes på hvilke språk", () => {
  it("oversatte sider", () => {
    for (const p of ["/", "/priser", "/funksjoner", "/funksjoner/kalender", "/losninger/hytteutleie", "/hjelp", "/demo", "/personvern", "/vilkar", "/hjelp/koble-kanalene"]) expect(isTranslatedPath(p)).toBe(true);
  });
  it("bare norsk", () => {
    for (const p of ["/blogg", "/blogg/en-artikkel"]) {
      expect(isNorwegianOnlyPath(p)).toBe(true);
      expect(isTranslatedPath(p)).toBe(false);
    }
  });
  it("ikke markedssider", () => {
    for (const p of ["/app", "/app/kalender", "/api/leads", "/s/hytta", "/book/x", "/betal/x", "/guide/x", "/renhold/x", "/eier", "/admin", "/logg-inn", "/registrer", "/robots.txt", "/sitemap.xml", "/losninger", "/funksjoner/a/b"])
      expect(isMarketingPath(p)).toBe(false);
  });
});

describe("localizedHref", () => {
  it("norsk er uten prefiks", () => {
    expect(localizedHref("/priser", "nb")).toBe("/priser");
    expect(localizedPath("/", "nb")).toBe("/");
  });
  it("setter prefiks på oversatte sider", () => {
    expect(localizedHref("/", "sv")).toBe("/sv");
    expect(localizedHref("/priser", "da")).toBe("/da/priser");
    expect(localizedHref("/demo?pakke=proff", "en")).toBe("/en/demo?pakke=proff");
    expect(localizedHref("/hjelp#kanaler", "fi")).toBe("/fi/hjelp#kanaler");
    expect(localizedHref("/funksjoner/innboks", "en")).toBe("/en/funksjoner/innboks");
  });
  it("lar app, auth, norske sider og eksterne lenker være", () => {
    for (const h of ["/registrer", "/logg-inn", "/app", "/blogg", "/blogg/x", "mailto:a@b.no", "https://example.com/priser", "//example.com", "#topp"])
      expect(localizedHref(h, "sv")).toBe(h);
  });
});

describe("resolveLocaleRoute", () => {
  it("markedssider uten prefiks er norske", () => {
    expect(resolveLocaleRoute("/")).toEqual({ kind: "marketing", locale: "nb" });
    expect(resolveLocaleRoute("/priser")).toEqual({ kind: "marketing", locale: "nb" });
    expect(resolveLocaleRoute("/personvern")).toEqual({ kind: "marketing", locale: "nb" });
  });
  it("prefiks på oversatt side skrives om", () => {
    expect(resolveLocaleRoute("/sv")).toEqual({ kind: "rewrite", locale: "sv", path: "/" });
    expect(resolveLocaleRoute("/en/funksjoner/ai")).toEqual({ kind: "rewrite", locale: "en", path: "/funksjoner/ai" });
  });
  it("prefiks på norsk side og /nb sendes til adressen uten prefiks", () => {
    expect(resolveLocaleRoute("/sv/blogg")).toEqual({ kind: "redirect", path: "/blogg" });
    expect(resolveLocaleRoute("/en/blogg/x")).toEqual({ kind: "redirect", path: "/blogg/x" });
    expect(resolveLocaleRoute("/fi/hjelp/x")).toEqual({ kind: "rewrite", locale: "fi", path: "/hjelp/x" });
    expect(resolveLocaleRoute("/sv/personvern")).toEqual({ kind: "rewrite", locale: "sv", path: "/personvern" });
    expect(resolveLocaleRoute("/nb/priser")).toEqual({ kind: "redirect", path: "/priser" });
    expect(resolveLocaleRoute("/nb")).toEqual({ kind: "redirect", path: "/" });
  });
  it("rører ikke appen, API-et, gjestesider eller filer", () => {
    for (const p of ["/app", "/api/leads", "/s/hytta", "/book/x", "/betal/x", "/guide/x", "/renhold/x", "/eier", "/admin", "/logg-inn", "/robots.txt", "/sitemap.xml"])
      expect(resolveLocaleRoute(p)).toEqual({ kind: "pass", locale: null });
    for (const p of ["/sv/app", "/en/api/leads", "/da/logg-inn", "/fi/finnes-ikke"]) expect(resolveLocaleRoute(p).kind).toBe("pass");
  });
});

describe("languageAlternates", () => {
  it("gir alle språk og x-default", () => {
    expect(languageAlternates("/priser", "https://x.no")).toEqual({
      nb: "https://x.no/priser",
      sv: "https://x.no/sv/priser",
      da: "https://x.no/da/priser",
      fi: "https://x.no/fi/priser",
      en: "https://x.no/en/priser",
      "x-default": "https://x.no/priser",
    });
    expect(languageAlternates("/", "https://x.no").nb).toBe("https://x.no");
    expect(languageAlternates("/", "https://x.no").sv).toBe("https://x.no/sv");
    expect(languageAlternates("/")["x-default"]).toBe("/");
  });
  it("er tom for sider som bare finnes på norsk", () => {
    expect(languageAlternates("/blogg")).toEqual({});
  });
});
