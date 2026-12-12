import { describe, expect, it } from "vitest";
import { GUEST_LANGS, GUEST_LANG_LOCALE } from "@/lib/guest-lang";
import { bookingText, fmtDate, fmtMoney, LANGS, LOCALE } from "../i18n";

describe("bookingtekster", () => {
  const keys = Object.keys(bookingText.nb).sort();

  it("dekker alle gjestespråk", () => {
    expect([...LANGS].sort()).toEqual([...GUEST_LANGS].sort());
    expect(LOCALE).toEqual(GUEST_LANG_LOCALE);
    expect(Object.keys(bookingText).sort()).toEqual([...GUEST_LANGS].sort());
  });

  it.each(GUEST_LANGS.filter((l) => l !== "nb"))("%s har alle nøkler, av samme type, og egen tekst", (lang) => {
    const nb = bookingText.nb as unknown as Record<string, unknown>;
    const other = bookingText[lang] as unknown as Record<string, unknown>;
    expect(Object.keys(other).sort()).toEqual(keys);
    let same = 0;
    for (const k of keys) {
      expect(typeof other[k], k).toBe(typeof nb[k]);
      if (typeof nb[k] === "string") {
        expect((other[k] as string).trim().length, k).toBeGreaterThan(0);
        if (other[k] === nb[k]) same++;
      }
      if (Array.isArray(nb[k])) expect((other[k] as unknown[]).length, k).toBe((nb[k] as unknown[]).length);
      if (typeof nb[k] === "function") {
        const out = (other[k] as (...a: unknown[]) => string)("2", "x");
        expect(typeof out).toBe("string");
        expect(out).not.toMatch(/undefined|NaN/);
      }
    }
    // Noen ord er like på tvers av skandinaviske språk, men ikke mesteparten.
    expect(same).toBeLessThan(keys.length * (lang === "da" || lang === "sv" ? 0.25 : 0.05));
  });

  it("formaterer beløp og datoer på gjestens språk", () => {
    expect(fmtMoney(123400, "NOK", "nb")).toMatch(/1\s234\skr/);
    expect(fmtMoney(123400, "NOK", "en")).toMatch(/NOK\s1,234/);
    expect(fmtMoney(123450, "EUR", "de")).toMatch(/1\.234,50\s€/);
    expect(fmtDate("2027-03-05", "de", { day: "numeric", month: "long" })).toBe("5. März");
    expect(fmtDate("2027-03-05", "fi", { day: "numeric", month: "long" })).toBe("5. maaliskuuta");
  });
});
