import { describe, expect, it } from "vitest";
import { cleanTurns, guideKnowledge, localAnswer } from "../chat";
import { guideGuestText } from "../guest-i18n";
import { personalGuideKey, personalGuideUrl } from "../personal";
import { daysUntil, localDay, publicFacts, stayPhase, wifiIsGated } from "../secure";
import { applyTranslation, contentLanguage, isStale, sourceHash, toTranslation } from "../translate";
import type { PublicGuidebook } from "../types";
import { verifyLink } from "@/lib/ops/sign";
import { FORBIDDEN, keyPaths } from "@/i18n/messages/app/t3-check";

const guide: PublicGuidebook = {
  title: "Velkommen til Fjordhytta",
  intro: "Alt du trenger.",
  language: "nb",
  facts: { wifiName: "Hytte", wifiPassword: "hemmelig", doorCode: "4455", hostName: "Kari", hostPhone: "+47 900 00 000" },
  sections: [
    { id: "s1", kind: "parking", title: "Parkering", body: "Gratis parkering for to biler ved hytta." },
    { id: "s2", kind: "wifi", title: "Wi-Fi og utstyr", body: "Ruteren står i stua." },
    { id: "s3", kind: "tips", title: "Tips", body: "Våre favoritter.", items: [{ name: "Kafé Fjord", category: "Kafé", description: "Beste kanelbollene" }] },
    { id: "s4", kind: "custom", title: "Skjult", body: "Hemmelig", hidden: true },
  ],
  propertyName: "Fjordhytta",
  city: "Balestrand",
  orgName: "Fjordly",
  updatedAt: "2026-12-14T00:00:00Z",
};

describe("dørkode og Wi-Fi", () => {
  it("fast dørkode går aldri til nettleseren, passordet bare når låst opp eller «alltid»", () => {
    expect(publicFacts(guide.facts, false)).toEqual({ wifiName: "Hytte", hostName: "Kari", hostPhone: "+47 900 00 000" });
    expect(publicFacts(guide.facts, true).wifiPassword).toBe("hemmelig");
    expect(publicFacts(guide.facts, true).doorCode).toBeUndefined();
    expect(publicFacts({ ...guide.facts, wifiVisibility: "always" }, false).wifiPassword).toBe("hemmelig");
    expect(wifiIsGated(guide.facts)).toBe(true);
    expect(wifiIsGated({ ...guide.facts, wifiVisibility: "always" })).toBe(false);
  });

  it("låses opp fra innsjekkdagen til og med utsjekkdagen, i eiendommens tidssone", () => {
    expect(stayPhase("2026-12-20", "2026-12-23", "2026-12-19")).toBe("before");
    expect(stayPhase("2026-12-20", "2026-12-23", "2026-12-20")).toBe("during");
    expect(stayPhase("2026-12-20", "2026-12-23", "2026-12-23")).toBe("during");
    expect(stayPhase("2026-12-20", "2026-12-23", "2026-12-24")).toBe("after");
    // 23:30 UTC 19. desember er allerede 20. desember i Oslo.
    expect(localDay(new Date("2026-12-19T23:30:00Z"), "Europe/Oslo")).toBe("2026-12-20");
    expect(daysUntil("2026-12-20", "2026-12-17")).toBe(3);
  });

  it("personlig lenke er signert og bærer org og booking", () => {
    const now = Date.parse("2026-12-14T12:00:00Z");
    const key = personalGuideKey("org1", "b1", new Date("2026-12-20T12:00:00Z"), now);
    expect(verifyLink("guide", key, now)).toBe("org1:b1");
    expect(verifyLink("addons", key, now)).toBeNull();
    // Gyldig en uke etter utsjekk, ikke lenger.
    expect(verifyLink("guide", key, Date.parse("2026-12-26T12:00:00Z"))).toBe("org1:b1");
    expect(verifyLink("guide", key, Date.parse("2027-01-05T12:00:00Z"))).toBeNull();
    const url = personalGuideUrl("https://fjordly.no/guide/abc?lang=en", "org1", "b1", new Date("2026-12-20T12:00:00Z"), now);
    expect(url).toContain("lang=en");
    expect(new URL(url).searchParams.get("g")).toBe(key);
  });
});

describe("oversettelse", () => {
  it("velger gjestens språk, så engelsk, så originalen", () => {
    const tr = { en: { title: "Welcome", intro: "", sections: {}, translatedAt: "", sourceHash: "" } };
    expect(contentLanguage("nb", "nb", tr)).toBe("nb");
    expect(contentLanguage("en", "nb", tr)).toBe("en");
    expect(contentLanguage("de", "nb", tr)).toBe("en");
    expect(contentLanguage("de", "nb", {})).toBe("nb");
  });

  it("legger oversettelsen over originalen og beholder stedsnavn", () => {
    const tr = toTranslation(
      {
        title: "Welcome to Fjordhytta",
        intro: "All you need.",
        sections: [
          { id: "s1", title: "Parking", body: "Free parking for two cars." },
          { id: "s3", title: "Tips", body: "Our favourites.", items: [{ name: "Kafé Fjord", description: "Best cinnamon buns", category: "Café" }] },
          { id: "ukjent", title: "x", body: "y" },
        ],
      },
      guide,
    );
    expect(Object.keys(tr.sections)).toEqual(["s1", "s3"]);
    const out = applyTranslation(guide, tr, "en");
    expect(out.title).toBe("Welcome to Fjordhytta");
    expect(out.shownLanguage).toBe("en");
    expect(out.sections[0].body).toBe("Free parking for two cars.");
    expect(out.sections[1].body).toBe("Ruteren står i stua.");
    expect(out.sections[2].items?.[0]).toEqual({ name: "Kafé Fjord", category: "Café", description: "Best cinnamon buns" });
    expect(isStale(tr, guide)).toBe(false);
    expect(isStale(tr, { ...guide, intro: "Ny ingress" })).toBe(true);
    // Skjulte seksjoner påvirker ikke (de oversettes ikke).
    expect(sourceHash({ ...guide, sections: guide.sections.map((s) => (s.hidden ? { ...s, body: "endret" } : s)) })).toBe(sourceHash(guide));
  });
});

describe("Spør guiden", () => {
  it("kunnskapen til AI-en har aldri passord, dørkode eller skjulte seksjoner", () => {
    const k = guideKnowledge(guide);
    expect(k).toContain("Gratis parkering");
    expect(k).toContain("[id:s1]");
    expect(k).not.toContain("hemmelig");
    expect(k).not.toContain("4455");
    expect(k).not.toContain("Skjult");
  });

  it("finner riktig seksjon uten AI, og gir opp når ingenting passer", () => {
    expect(localAnswer("Hvor kan jeg parkere bilen?", guide)?.sectionId).toBe("s1");
    expect(localAnswer("Where do I park?", guide)?.sectionId).toBe("s1");
    expect(localAnswer("Hvor parkerer jeg?", guide)?.sectionId).toBe("s1");
    expect(localAnswer("Kan vi få sen utsjekk?", guide)).toBeNull();
    expect(localAnswer("wifi router", guide)?.sectionId).toBe("s2");
    expect(localAnswer("kanelbollene", guide)?.text).toContain("Kafé Fjord");
    expect(localAnswer("xyzzy", guide)).toBeNull();
  });

  it("rydder samtalen fra nettleseren", () => {
    const turns = cleanTurns([{ role: "guest", text: "  hei " }, { role: "system", text: "x" }, { role: "guide", text: "" }, null, { role: "guest", text: "a".repeat(2000) }]);
    expect(turns).toHaveLength(2);
    expect(turns[0].text).toBe("hei");
    expect(turns[1].text).toHaveLength(600);
    expect(cleanTurns("tull")).toEqual([]);
  });
});

describe("gjestetekster", () => {
  it("alle seks språk har samme nøkler og ingen forbudte ord", () => {
    const ref = keyPaths(guideGuestText.nb).sort();
    for (const [lang, texts] of Object.entries(guideGuestText)) {
      expect(keyPaths(texts).sort(), lang).toEqual(ref);
      const json = JSON.stringify(Object.values(texts).map((v) => (typeof v === "function" ? v("x", "y") : v))).toLowerCase();
      for (const w of FORBIDDEN) expect(json, `${lang}: ${w}`).not.toContain(w);
    }
  });
});
