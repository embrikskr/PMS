import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { financeText } from "./finance";
import { shapeProblems } from "./t5-shape";

describe("Økonomi-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(shapeProblems(financeText)).toEqual([]);
  });

  it("finnes på alle fem språk", () => {
    for (const locale of locales) expect(financeText[locale].title).toBeTruthy();
  });
});
