import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { ownersText } from "./owners";
import { shapeProblems } from "./t5-shape";

describe("Eiere-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(shapeProblems(ownersText)).toEqual([]);
  });

  it("finnes på alle fem språk", () => {
    for (const locale of locales) expect(ownersText[locale].title).toBeTruthy();
  });
});
