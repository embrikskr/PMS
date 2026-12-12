import { afterEach, describe, expect, it } from "vitest";
import { nok, nok2 } from "../accounting/format";
import { currencyFor, getCurrency, kr, money, num, setCurrency, setDateLocale } from "./format";

/** Intl bruker hardt mellomrom (U+00A0 / U+202F) og egne minustegn: normaliser før sammenligning. */
const plain = (s: string) => s.replace(/[  ]/g, " ").replace(/−/g, "-");

afterEach(() => {
  setDateLocale("nb");
  setCurrency("NOK");
});

describe("valuta per organisasjon", () => {
  it("bruker organisasjonens valuta, ellers landets, ellers NOK", () => {
    expect(currencyFor("SEK", "NO")).toBe("SEK");
    expect(currencyFor("eur", null)).toBe("EUR");
    expect(currencyFor(null, "SE")).toBe("SEK");
    expect(currencyFor(undefined, "DK")).toBe("DKK");
    expect(currencyFor("", "FI")).toBe("EUR");
    expect(currencyFor("USD", "FI")).toBe("EUR");
    expect(currencyFor(null, null)).toBe("NOK");
    expect(currencyFor("XXX", "US")).toBe("NOK");
  });

  it("kr() følger setCurrency uten at kallstedene endres", () => {
    expect(plain(kr(1234))).toBe("1 234 kr");
    setCurrency("EUR");
    expect(getCurrency()).toBe("EUR");
    expect(plain(kr(1234))).toBe("1 234 €");
    setCurrency("ukjent");
    expect(getCurrency()).toBe("NOK");
  });
});

describe("beløp per språk og valuta", () => {
  it("norsk, svensk og dansk krone med riktig plassering", () => {
    expect(plain(money(12500, "NOK", "nb"))).toBe("12 500 kr");
    expect(plain(money(12500, "SEK", "sv"))).toBe("12 500 kr");
    expect(plain(money(12500, "DKK", "da"))).toBe("12.500 kr.");
  });

  it("euro for Finland, med cent bare når beløpet ikke er helt", () => {
    expect(plain(money(1250, "EUR", "fi"))).toBe("1 250 €");
    expect(plain(money(1250.5, "EUR", "fi"))).toBe("1 250,50 €");
    expect(plain(money(89.9, "EUR", "sv"))).toBe("89,90 €");
  });

  it("kroner vises uten øre med mindre man ber om det", () => {
    expect(plain(money(1250.5, "NOK", "nb"))).toBe("1 251 kr");
    expect(plain(money(1250.5, "NOK", "nb", { decimals: true }))).toBe("1 250,50 kr");
    expect(plain(money(1250.5, "EUR", "fi", { decimals: false }))).toBe("1 251 €");
  });

  it("engelsk dashbord viser valutakoden tydelig", () => {
    expect(plain(money(12500, "NOK", "en"))).toBe("NOK 12,500");
    expect(plain(money(12500, "EUR", "en"))).toBe("€12,500");
  });

  it("svensk vert med finsk språk: språket styrer tallformat, organisasjonen styrer valuta", () => {
    setDateLocale("fi");
    setCurrency("SEK");
    // Finsk skriver svenske kroner som SEK, så de ikke forveksles med andre kroner.
    expect(plain(kr(12500))).toBe("12 500 SEK");
    expect(plain(num(1234567))).toBe("1 234 567");
  });

  it("negative beløp og ugyldige tall", () => {
    expect(plain(money(-500, "NOK", "nb"))).toBe("-500 kr");
    expect(plain(money(Number.NaN, "NOK", "nb"))).toBe("0 kr");
  });
});

describe("regnskapsbeløp i øre", () => {
  it("følger dashboardets valuta, eller den som sendes eksplisitt", () => {
    expect(plain(nok(123_456))).toBe("1 235 kr");
    expect(plain(nok2(123_456))).toBe("1 234,56 kr");
    expect(plain(nok2(123_456, "EUR", "fi-FI"))).toBe("1 234,56 €");
    expect(plain(nok(123_400, "DKK", "da-DK"))).toBe("1.234 kr.");
    setCurrency("SEK");
    setDateLocale("sv");
    expect(plain(nok2(99_900))).toBe("999,00 kr");
  });

  it("euro vises med cent når beløpet ikke er helt", () => {
    expect(plain(nok(8_990, "EUR", "fi-FI"))).toBe("89,90 €");
    expect(plain(nok(9_000, "EUR", "fi-FI"))).toBe("90 €");
  });
});
