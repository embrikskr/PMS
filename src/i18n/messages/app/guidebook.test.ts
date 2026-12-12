import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { defaultGuidebook } from "@/lib/guidebook/defaults";
import { SECTION_META } from "@/lib/guidebook/types";
import { guidebookText } from "./guidebook";
import { textProblems } from "./t3-check";

describe("gjesteguide-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(textProblems(guidebookText)).toEqual([]);
  });

  it("norske seksjonsnavn er de samme som i lib-koden", () => {
    for (const [kind, meta] of Object.entries(SECTION_META)) expect((guidebookText.nb.sections as Record<string, string>)[kind]).toBe(meta.label);
  });

  it("forslaget til ny guide følger dashbordets språk og har riktig nødnummer", () => {
    const property = { id: "p1", name: "Fjordhytta", city: "Balestrand", checkInTime: "16:00", checkOutTime: "11:00", lockType: "kodelås" };
    const host = { name: "Kari", phone: "+47 900 00 000" };
    const nb = defaultGuidebook(property, host);
    expect(nb.language).toBe("nb");
    expect(nb.title).toBe("Velkommen til Fjordhytta");
    expect(nb.sections.map((s) => s.kind)).toEqual(["welcome", "arrival", "wifi", "rules", "parking", "checkout", "tips", "emergency"]);
    expect(nb.sections.at(-1)?.body).toContain("Brann 110");
    for (const locale of locales) {
      const g = defaultGuidebook(property, host, locale);
      expect(g.language).toBe(locale);
      expect(g.sections).toHaveLength(8);
      expect(g.sections.at(-1)?.body).toContain("112");
      expect(g.sections.at(-1)?.body).toContain("Kari, +47 900 00 000");
      expect(g.sections.find((s) => s.kind === "tips")?.items).toHaveLength(3);
      for (const s of g.sections) expect(s.title.trim() && s.body.trim()).toBeTruthy();
    }
    // Bare den norske guiden har norske nødnumre.
    expect(defaultGuidebook(property, host, "fi").sections.at(-1)?.body).not.toContain("110");
    expect(defaultGuidebook(property, host, "sv").sections.at(-1)?.body).not.toContain("113");
  });
});
