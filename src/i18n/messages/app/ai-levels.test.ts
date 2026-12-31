import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { aiLevelsText } from "./ai-levels";
import { checkTexts } from "./text-shape";

describe("tekster for «Hva AI får gjøre»", () => {
  it("alle språk har samme nøkler, ingen tomme og ingen forbudte ord", () => {
    // delayText tar et objekt og testes for seg.
    expect(checkTexts(Object.fromEntries(locales.map((l) => [l, { ...aiLevelsText[l], delayText: "x" }])) as never)).toEqual([]);
  });
  it("varselet om forsinkelse sier hvem, hvor og når", () => {
    for (const l of locales) {
      const full = aiLevelsText[l].delayText({ where: "Fjellhytta", name: "Maria", started: true, arrival: "16:00" });
      for (const x of ["Fjellhytta", "Maria", "16:00"]) expect(full).toContain(x);
      expect(aiLevelsText[l].delayText({ where: "Fjellhytta", name: null, started: false, arrival: null })).not.toMatch(/null|undefined/);
    }
  });
});
