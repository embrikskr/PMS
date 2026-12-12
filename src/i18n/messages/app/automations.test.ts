import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { CONDITION_FIELDS, OP_LABELS } from "@/lib/automations/conditions";
import { draftFromText } from "@/lib/automations/natural";
import { localizePreset, PRESETS } from "@/lib/automations/presets";
import { describeTrigger } from "@/lib/automations/schedule";
import { usedVariables, VARIABLES } from "@/lib/automations/variables";
import { automationsText, DRAFT_PLACEHOLDER_RE } from "./automations";
import { presetContent, presetText } from "./automations-presets";
import { textProblems } from "./t3-check";

describe("automatisering-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(textProblems(automationsText)).toEqual([]);
    expect(textProblems(presetText)).toEqual([]);
    expect(textProblems({ nb: presetContent.sv, ...presetContent })).toEqual([]);
  });

  it("norsk er lik etikettene i lib-koden", () => {
    const nb = automationsText.nb;
    expect(nb.ops).toEqual(OP_LABELS);
    for (const f of CONDITION_FIELDS) {
      const label = nb.fields[f.field];
      expect(typeof label === "function" ? label("kr") : label).toBe(f.label);
      expect((nb.fieldHints as Record<string, string | undefined>)[f.field]).toBe(f.hint);
    }
    for (const v of VARIABLES) expect((nb.vars as Record<string, string>)[v.key]).toBe(v.label);
    for (const p of PRESETS) expect((presetText.nb as Record<string, { name: string; blurb: string }>)[p.preset]).toEqual({ name: p.name, blurb: p.blurb });
  });

  it("triggeren beskrives på dashbordets språk", () => {
    expect(describeTrigger({ type: "check_in", offsetDays: -3, at: "12:00" })).toBe("3 dager før innsjekk kl. 12:00");
    expect(describeTrigger({ type: "check_out", offsetDays: 0 })).toBe("Utsjekkdag (utsjekkstid)");
    expect(describeTrigger({ type: "booking_created", delayMinutes: 120 })).toBe("Ny booking + 2 t");
    expect(describeTrigger({ type: "check_in", offsetDays: -3, at: "12:00" }, "sv")).toBe("3 dagar före incheckning kl. 12:00");
    expect(describeTrigger({ type: "check_out", offsetDays: 1, at: "11:00" }, "fi")).toBe("1 päivä uloskirjautumisen jälkeen klo 11:00");
    expect(describeTrigger({ type: "booking_created", delayMinutes: 5 }, "en")).toBe("New booking + 5 min");
  });

  it("plassholderen i utkast kjennes igjen på alle språk", () => {
    for (const locale of locales) {
      const t = automationsText[locale];
      expect(DRAFT_PLACEHOLDER_RE.test(t.draft.placeholder(""))).toBe(true);
      expect(DRAFT_PLACEHOLDER_RE.test(t.draft.placeholder("x"))).toBe(true);
      const draft = draftFromText("Send en hilsen", { placeholder: t.draft.placeholder, greeting: t.greeting, signoff: t.signoff });
      const body = draft.actions[0].type === "send_message" ? draft.actions[0].body : "";
      expect(DRAFT_PLACEHOLDER_RE.test(body)).toBe(true);
      expect(body.startsWith(t.greeting)).toBe(true);
    }
    // Norsk standard er uendret.
    const nb = draftFromText("Send veibeskrivelse 2 dager før innsjekk");
    expect(nb.actions[0]).toMatchObject({ type: "send_message", body: "Hei {{guest.first_name}}!\n\n[Skriv veibeskrivelse her]\n\nHilsen {{host.name}}" });
  });

  it("oversatte oppskrifter har samme oppbygning og samme variabler som de norske", () => {
    const known = new Set(VARIABLES.map((v) => v.key));
    for (const p of PRESETS) {
      expect(localizePreset(p, "nb")).toEqual(p);
      const nbVars = p.actions.map((a) => (a.type === "send_message" ? usedVariables(a.body).sort() : a.type === "notify" ? usedVariables(a.message).sort() : []));
      for (const locale of ["sv", "da", "fi", "en"] as const) {
        const l = localizePreset(p, locale);
        expect(l.name).toBe((presetText[locale] as Record<string, { name: string }>)[p.preset].name);
        expect(l.trigger).toEqual(p.trigger);
        expect(l.actions.map((a) => a.type)).toEqual(p.actions.map((a) => a.type));
        expect((presetContent[locale] as Record<string, { actions: unknown[] }>)[p.preset].actions).toHaveLength(p.actions.length);
        l.actions.forEach((a, i) => {
          const text = a.type === "send_message" ? a.body : a.type === "notify" ? a.message : a.type === "create_task" ? a.title : "";
          for (const k of usedVariables(text)) expect(known.has(k), `${locale}/${p.preset}: ${k}`).toBe(true);
          if (a.type === "send_message" || a.type === "notify") expect(usedVariables(text).sort(), `${locale}/${p.preset}`).toEqual(nbVars[i]);
          // Teksten skal faktisk være oversatt.
          const original = p.actions[i];
          if (a.type === "send_message" && original.type === "send_message") expect(a.body).not.toBe(original.body);
          if (a.type === "create_task" && original.type === "create_task") expect(a.checklist?.length).toBe(original.checklist?.length);
        });
      }
    }
  });

  it("dørkoden står på egen linje under en etikettlinje, så linjen kan utelates uten smartlås", () => {
    for (const locale of ["sv", "da", "fi", "en"] as const) {
      const body = presetContent[locale].check_in_info.actions[0].body ?? "";
      expect(body).toMatch(/:\n\{\{property\.door_code\}\}\n/);
    }
  });
});
