import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { ALWAYS_HOST, SEMI_AUTO_RULES } from "@/lib/autopilot/policy";
import { aiText } from "./ai";
import { textProblems } from "./t3-check";

describe("Polaris AI-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(textProblems(aiText)).toEqual([]);
  });

  it("vilkårene for halvautomatisk er de samme som i reglene, på alle språk", () => {
    expect(aiText.nb.semiRules).toEqual([...SEMI_AUTO_RULES]);
    expect(aiText.nb.alwaysHost).toBe(ALWAYS_HOST);
    for (const locale of locales) expect(aiText[locale].semiRules).toHaveLength(SEMI_AUTO_RULES.length);
  });

  it("ingen språk lover helautomatikk eller gratis bruk", () => {
    for (const locale of locales) {
      const all = JSON.stringify(aiText[locale]).toLowerCase();
      for (const word of ["gratis", "kostnadsfri", "ilmai", "for free", "helautomat", "fully automatic", "täysin automaatti"]) expect(all).not.toContain(word);
    }
  });
});
