import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { features } from "../features";
import { integrations, solutions } from "../content";
import { fill, getFeature, getFeatures, getIntegrations, getMarketingText, getSolutions, rawMarketingText } from "./index";

/** Formen på et tekst-tre: nøkler, listelengder og om verdien er tekst. */
function shape(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shape);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, shape(x)]));
  return typeof v;
}

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}

describe("markedssidenes tekster", () => {
  const nb = rawMarketingText.nb;

  for (const l of locales.filter((x) => x !== "nb")) {
    it(`${l} har samme form som norsk (nøkler og listelengder)`, () => {
      const t = rawMarketingText[l];
      expect(shape({ ...t, pages: { ...t.pages, help: { ...t.pages.help, articlesNote: "" } } })).toEqual(shape(nb));
    });

    it(`${l} er oversatt og beholder plassholderne`, () => {
      const t = rawMarketingText[l];
      const a = strings(nb.pages);
      const b = strings({ ...t.pages, help: { ...t.pages.help, articlesNote: "" } });
      expect(b.length).toBe(a.length);
      a.forEach((s, i) => {
        const ph = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort();
        expect(ph(b[i]), s).toEqual(ph(s));
        if (s) expect(b[i].trim().length, s).toBeGreaterThan(0);
      });
      expect(t.pages.help.articlesNote).not.toBe("");
    });

    it(`${l} lover ikke noe den norske teksten ikke lover`, () => {
      const all = strings(rawMarketingText[l]).join(" ").toLowerCase();
      for (const word of ["vipps", "swish", "mobilepay", "autopilot", "bankid", "whatsapp", "gratis", "free trial", "ilmainen", "kostnadsfri"]) expect(all).not.toContain(word);
    });
  }

  it("plannavn oversettes ikke", () => {
    for (const l of locales) {
      const all = strings(rawMarketingText[l]).join(" ");
      expect(all).toContain("Proff");
      expect(all).toContain("Byrå");
    }
  });

  it("alle funksjoner, løsninger og integrasjoner har tekst på alle språk", () => {
    for (const l of locales) {
      const t = rawMarketingText[l];
      expect(Object.keys(t.features).sort()).toEqual(features.map((f) => f.slug).sort());
      expect(Object.keys(t.solutions).sort()).toEqual(solutions.map((s) => s.slug).sort());
      expect(Object.keys(t.integrations.text).sort()).toEqual(integrations.map((i) => i.name).sort());
    }
  });

  it("norsk kommer rett fra innholdsfilene", () => {
    expect(getFeatures("nb")).toBe(features);
    expect(getSolutions("nb")).toBe(solutions);
    expect(getIntegrations("nb").map((i) => i.text)).toEqual(integrations.map((i) => i.text));
  });

  it("slår sammen navn og detaljer på andre språk", () => {
    const f = getFeature("kanalstyring", "en")!;
    expect(f.name).toBe("Channel manager");
    expect(f.highlights).toHaveLength(features[0].highlights.length);
    expect(f.icon).toBe("channels");
    expect(getFeature("kalender", "sv")!.steps).toBeUndefined();
    expect(getSolutions("fi")[0].title).not.toBe(solutions[0].title);
    expect(getIntegrations("en").find((i) => i.key === "Smartlås")).toMatchObject({ name: "Smart locks", available: false, statusLabel: "Coming soon", categoryLabel: "Operations" });
  });

  it("setter inn produktnavn og verdier", () => {
    expect(getMarketingText("en").pages.about.metaDescription).not.toContain("{product}");
    expect(fill("{n} treff på «{q}»", { n: 2, q: "ical" })).toBe("2 treff på «ical»");
    expect(fill("{ukjent}", {})).toBe("{ukjent}");
  });
});
