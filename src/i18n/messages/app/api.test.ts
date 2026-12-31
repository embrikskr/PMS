import { describe, expect, it } from "vitest";
import { apiText } from "./api";
import { checkTexts } from "./text-shape";

describe("apiText", () => {
  it("har samme nøkler på alle fem språk og ingen tom tekst", () => {
    expect(checkTexts(apiText)).toEqual([]);
  });
});
