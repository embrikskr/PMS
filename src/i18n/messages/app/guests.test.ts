import { describe, expect, it } from "vitest";
import { guestsText } from "./guests";
import { checkTexts, flatten } from "./text-shape";

describe("guestsText", () => {
  it("har samme nøkler på alle fem språk, ingen tom tekst og ingen forbudte ord", () => {
    expect(checkTexts(guestsText)).toEqual([]);
  });
  it("er faktisk oversatt (ikke norsk kopiert til de andre språkene)", () => {
    const nb = flatten(guestsText.nb);
    for (const locale of ["sv", "da", "fi", "en"] as const) {
      const other = flatten(guestsText[locale]);
      const same = [...nb].filter(([k, v]) => other.get(k) === v).length;
      // Dansk og svensk deler en del korte ord med norsk (Status, Type, Wifi …), men aldri det meste.
      expect(same / nb.size).toBeLessThan(0.4);
    }
  });
});
