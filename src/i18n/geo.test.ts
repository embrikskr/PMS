import { describe, expect, it } from "vitest";
import { isBot, localeForCountry } from "./geo";

describe("localeForCountry", () => {
  it("nordiske land får sitt eget språk", () => {
    expect(localeForCountry("NO")).toBe("nb");
    expect(localeForCountry("se")).toBe("sv");
    expect(localeForCountry("DK", "en-US,en")).toBe("da");
    expect(localeForCountry("FI")).toBe("fi");
  });
  it("andre land får nettleserens språk hvis vi har det, ellers engelsk", () => {
    expect(localeForCountry("DE", "de-DE,de;q=0.9")).toBe("en");
    expect(localeForCountry("ES", "sv-SE,sv;q=0.9,en;q=0.8")).toBe("sv");
    expect(localeForCountry("US", "no,en")).toBe("nb");
    expect(localeForCountry("US")).toBe("en");
  });
  it("ukjent land gir ingenting", () => {
    expect(localeForCountry(null)).toBeNull();
    expect(localeForCountry("")).toBeNull();
    expect(localeForCountry("Norge")).toBeNull();
  });
});

describe("isBot", () => {
  it("kjenner igjen søkemotorer", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15")).toBe(false);
  });
});
