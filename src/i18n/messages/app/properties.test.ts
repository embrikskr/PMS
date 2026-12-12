import { describe, expect, it } from "vitest";
import { propertiesText } from "./properties";
import { checkTexts, flatten } from "./text-shape";

describe("propertiesText", () => {
  it("har samme nøkler på alle fem språk, ingen tom tekst og ingen forbudte ord", () => {
    expect(checkTexts(propertiesText)).toEqual([]);
  });
  it("er faktisk oversatt (ikke norsk kopiert til de andre språkene)", () => {
    const nb = flatten(propertiesText.nb);
    for (const locale of ["sv", "da", "fi", "en"] as const) {
      const other = flatten(propertiesText[locale]);
      const same = [...nb].filter(([k, v]) => other.get(k) === v).length;
      // Dansk og svensk deler en del korte ord med norsk (Status, Type, Wifi …), men aldri det meste.
      expect(same / nb.size).toBeLessThan(0.4);
    }
  });
});
