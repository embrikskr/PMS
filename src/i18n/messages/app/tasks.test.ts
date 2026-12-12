import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { tasksText } from "./tasks";
import { shapeProblems } from "./t5-shape";

describe("Oppgaver-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(shapeProblems(tasksText)).toEqual([]);
  });

  it("finnes på alle fem språk", () => {
    for (const locale of locales) expect(tasksText[locale].title).toBeTruthy();
  });
});
