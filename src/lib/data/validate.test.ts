import { describe, expect, it } from "vitest";
import { cleanPropertyInput, cleanSettingsPatch, MAX_BOOKING_TERMS } from "./validate";

describe("cleanSettingsPatch", () => {
  it("slipper gjennom kjente innstillinger og rydder tekst", () => {
    expect(cleanSettingsPatch({ ai_autopilot: true, booking_terms: "  Egne vilkår\r\nLinje to  ", booking_email: " vert@example.no " })).toEqual({
      ai_autopilot: true,
      booking_terms: "Egne vilkår\nLinje to",
      booking_email: "vert@example.no",
    });
  });
  it("tomme felt lagres som null (standardmal og standardmottaker)", () => {
    expect(cleanSettingsPatch({ booking_terms: "  ", booking_email: "" })).toEqual({ booking_terms: null, booking_email: null });
  });
  it("avviser ukjente nøkler, så nettside og abonnement ikke kan overskrives herfra", () => {
    expect(() => cleanSettingsPatch({ website: { published: {} } })).toThrow("kan ikke endres her");
    expect(() => cleanSettingsPatch({ plan: "byra" })).toThrow();
  });
  it("avviser feil typer, ugyldig e-post og for lange vilkår", () => {
    expect(() => cleanSettingsPatch({ ai_autopilot: "ja" })).toThrow();
    expect(() => cleanSettingsPatch({ booking_email: "ikke-epost" })).toThrow("gyldig e-postadresse");
    expect(() => cleanSettingsPatch({ booking_terms: "x".repeat(MAX_BOOKING_TERMS + 1) })).toThrow("maks");
    expect(() => cleanSettingsPatch({ pricing_autopilot: { p1: "på" } })).toThrow();
  });
  it("tar imot prisautomatikk per eiendom", () => {
    expect(cleanSettingsPatch({ pricing_autopilot: { p1: true, p2: false } })).toEqual({ pricing_autopilot: { p1: true, p2: false } });
  });
});

describe("cleanPropertyInput", () => {
  it("tillater Finland som land", () => {
    expect(cleanPropertyInput({ country: "Finland" })).toEqual({ country: "Finland" });
    expect(() => cleanPropertyInput({ country: "Island" as never })).toThrow();
  });
});
