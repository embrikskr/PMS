import { describe, expect, it } from "vitest";
import { checklistLabel, pickStaffLang, st, STAFF_LANG_LABEL, STAFF_LANGS, STAFF_LOCALE, STAFF_STRINGS, taskTitle, taskTypeLabel } from "./i18n";

describe("vaskeappens språk", () => {
  const keys = Object.keys(STAFF_STRINGS.nb).sort();

  it("har de ni språkene", () => {
    expect([...STAFF_LANGS]).toEqual(["nb", "en", "pl", "uk", "lt", "ro", "sv", "da", "fi"]);
    for (const l of STAFF_LANGS) {
      expect(STAFF_LANG_LABEL[l]).toBeTruthy();
      expect(STAFF_LOCALE[l]).toBeTruthy();
    }
  });

  it.each(STAFF_LANGS)("%s har alle nøkler, ingen ekstra og ingen tomme", (lang) => {
    expect(Object.keys(STAFF_STRINGS[lang]).sort()).toEqual(keys);
    for (const k of keys) expect((STAFF_STRINGS[lang] as Record<string, string>)[k].trim().length, `${lang}.${k}`).toBeGreaterThan(0);
  });

  it.each(STAFF_LANGS)("%s bruker de samme plassholderne som norsk", (lang) => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const k of keys) {
      expect(vars((STAFF_STRINGS[lang] as Record<string, string>)[k]), `${lang}.${k}`).toEqual(vars((STAFF_STRINGS.nb as Record<string, string>)[k]));
    }
  });

  it("andre språk er faktisk oversatt (ikke kopiert fra norsk)", () => {
    for (const lang of STAFF_LANGS.filter((l) => l !== "nb")) {
      const same = keys.filter((k) => (STAFF_STRINGS[lang] as Record<string, string>)[k] === (STAFF_STRINGS.nb as Record<string, string>)[k]);
      // Dansk og svensk deler noen få ord med norsk («Send», «Haster» …).
      expect(same.length, `${lang}: ${same.join(", ")}`).toBeLessThan(lang === "da" || lang === "sv" ? 14 : 3);
    }
  });

  it("setter inn plassholdere og faller tilbake til norsk", () => {
    expect(st("en", "hello", { name: "Kari" })).toBe("Hi, Kari");
    expect(st("pl", "markDoneLeft", { n: 3 })).toBe("Zgłoś zakończenie (pozostało: 3)");
    expect(pickStaffLang("de", undefined, "uk")).toBe("uk");
    expect(pickStaffLang("de", null)).toBe("nb");
  });

  it("oversetter standard sjekklistepunkter, men lar vertens egne stå som skrevet", () => {
    expect(checklistLabel("en", "Skift sengetøy og håndklær")).toBe("Change bed linen and towels");
    expect(checklistLabel("uk", "vask bad og kjøkken ")).toBe("Помити ванну кімнату та кухню");
    expect(checklistLabel("pl", "Vann blomstene i stua")).toBe("Vann blomstene i stua");
    expect(taskTypeLabel("fi", "Vask")).toBe("Siivous");
    expect(taskTitle("ro", "Vask etter utsjekk", "Vask")).toBe("Curățenie");
    expect(taskTitle("ro", "Bytt lyspære i gangen", "Vedlikehold")).toBe("Bytt lyspære i gangen");
  });
});
