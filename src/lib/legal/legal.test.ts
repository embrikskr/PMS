import { describe, expect, it } from "vitest";
import { hostTermsTemplate } from "./host-terms-template";
import { listSubprocessors } from "./subprocessors";

describe("hostTermsTemplate", () => {
  it("lager norske vilkår med vert, avbestilling, husregler og depositum", () => {
    const t = hostTermsTemplate({
      hostName: "Fjellhytta AS",
      orgNumber: "999 888 777",
      cancellationLines: ["Full refusjon ved avbestilling senest 14 dager før innsjekk."],
      houseRules: ["Røyking er ikke tillatt.", "  ", "Ro etter kl. 23."],
      deposit: { amount: 2000 },
      checkInTime: "15:00",
      checkOutTime: "11:00",
    });
    expect(t.lang).toBe("nb");
    expect(t.title).toBe("Vilkår for booking");
    expect(t.text).toContain("Fjellhytta AS, org.nr. 999 888 777");
    expect(t.text).toContain("- Full refusjon ved avbestilling senest 14 dager før innsjekk.");
    expect(t.text).toContain("- Ro etter kl. 23.");
    expect(t.text).toContain("2 000 kr");
    expect(t.text).toContain("angrerettloven § 22 bokstav m");
    expect(t.text).toContain("Innsjekk er fra kl. 15:00.");
    const rules = t.sections.find((s) => s.heading === "Husregler");
    expect(rules?.list).toEqual(["Røyking er ikke tillatt.", "Ro etter kl. 23."]);
  });

  it("lager engelske vilkår", () => {
    const t = hostTermsTemplate({ hostName: "Fjellhytta AS", lang: "en", cancellationLines: ["Full refund up to 14 days before check-in."], deposit: { amount: 150, currency: "EUR" } });
    expect(t.title).toBe("Booking terms");
    expect(t.text).toContain("section 22 letter m");
    expect(t.text).toContain("- Full refund up to 14 days before check-in.");
    expect(t.text).toContain("EUR 150");
    expect(t.text).not.toMatch(/[æøå]/i);
  });

  it("tåler manglende valgfrie felt uten plassholdere", () => {
    for (const lang of ["nb", "en"] as const) {
      const t = hostTermsTemplate({ hostName: "", lang });
      expect(t.sections.length).toBe(10);
      expect(t.text).not.toMatch(/undefined|null|\{\{|\[\[/);
      expect(t.sections.every((s) => s.paragraphs.every((p) => p.trim().length > 0))).toBe(true);
      expect(t.sections.find((s) => s.list)).toBeUndefined();
    }
    expect(hostTermsTemplate({ hostName: "Kari" }).text).toContain("Det kreves ikke depositum");
  });

  it("nevner ikke mobilbetaling", () => {
    const all = hostTermsTemplate({ hostName: "A" }).text + hostTermsTemplate({ hostName: "A", lang: "en" }).text;
    expect(all).not.toMatch(/vipps|swish|mobilepay/i);
  });
});

describe("underleverandører", () => {
  const list = listSubprocessors();

  it("har de faste leverandørene og unike id-er", () => {
    const ids = list.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ["supabase", "vercel", "stripe", "anthropic", "channex", "email", "met"]) expect(ids).toContain(id);
  });

  it("påstår ikke at AI kjøres i EU, og oppgir overføringsgrunnlag", () => {
    const ai = list.find((s) => s.id === "anthropic")!;
    expect(ai.location).toMatch(/utenfor EU/);
    expect(ai.transfer).toMatch(/SCC/);
  });

  it("valgfrie leverandører sier når de brukes, og mobilbetaling er skjult som standard", () => {
    for (const s of list.filter((x) => x.use === "optional")) expect(s.condition, s.id).toBeTruthy();
    expect(list.find((s) => s.id === "vipps")).toBeUndefined();
    expect(list.find((s) => s.id === "met")?.personalData).toBe(false);
  });
});
