import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { rulesText } from "./rules";
import { shapeProblems } from "./t5-shape";

describe("Regler-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(shapeProblems(rulesText)).toEqual([]);
  });

  it("finnes på alle fem språk", () => {
    for (const locale of locales) expect(rulesText[locale].title).toBeTruthy();
  });
});
