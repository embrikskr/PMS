import { describe, expect, it } from "vitest";
import { cleanTurns, faqAnswer, siteChatSystem } from "./site-chat";

describe("site chat", () => {
  it("finner svar fra ofte stilte spørsmål", () => {
    expect(faqAnswer("Hva koster det?", "nb")).toContain("299 kr");
    expect(faqAnswer("Må jeg binde meg?", "nb")).toContain("Nei");
    expect(faqAnswer("Hva er hovedstaden i Peru?", "nb")).toBeNull();
    expect(faqAnswer("", "nb")).toBeNull();
  });

  it("rydder samtalen og krever at siste melding er fra besøkende", () => {
    expect(cleanTurns([{ role: "user", text: "  Hei  " }])).toEqual([{ role: "user", text: "Hei" }]);
    expect(cleanTurns([{ role: "assistant", text: "x" }])).toBeNull();
    expect(cleanTurns([{ role: "system", text: "x" }])).toBeNull();
    expect(cleanTurns("nei")).toBeNull();
    expect(cleanTurns([{ role: "user", text: "a".repeat(900) }])![0].text).toHaveLength(500);
    const many = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: `m${i}` }));
    many.push({ role: "user", text: "siste" });
    const out = cleanTurns(many)!;
    expect(out.length).toBeLessThanOrEqual(12);
    expect(out[0].role).toBe("user");
  });

  it("gir Polaris AI fakta og grenser, uten ting vi ikke tilbyr", () => {
    const s = siteChatSystem("en");
    expect(s).toContain("26 EUR");
    expect(siteChatSystem("da")).toContain("199 DKK");
    expect(s).toContain("/bli-kunde");
    expect(s).toContain("engelsk");
    expect(s).toMatch(/Finnes ikke:.*prøveperiode/);
  });
});
