import { describe, expect, it } from "vitest";
import { shellText } from "./shell";
import { checkTexts, flatten } from "./text-shape";

describe("shellText", () => {
  it("har samme nøkler på alle fem språk, ingen tom tekst og ingen forbudte ord", () => {
    expect(checkTexts(shellText)).toEqual([]);
  });
  it("er faktisk oversatt (ikke norsk kopiert til de andre språkene)", () => {
    const nb = flatten(shellText.nb);
    for (const locale of ["sv", "da", "fi", "en"] as const) {
      const other = flatten(shellText[locale]);
      const same = [...nb].filter(([k, v]) => other.get(k) === v).length;
      // Dansk og svensk deler en del korte ord med norsk (Status, Type, Wifi …), men aldri det meste.
      expect(same / nb.size).toBeLessThan(0.4);
    }
  });
});
