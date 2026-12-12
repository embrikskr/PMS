import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { nokPrice } from "@/components/payments/format";
import { PLANS } from "@/lib/billing/plans";
import { agreementsText } from "./agreements";
import { billingText } from "./billing";
import { paymentsText } from "./payments";

/** Flater ut et tekstobjekt til «sti → tekst». Funksjoner kalles med prøveverdier. */
function flatten(value: unknown, path = "", out: Record<string, string> = {}): Record<string, string> {
  if (typeof value === "string") out[path] = value;
  else if (typeof value === "function") out[path] = String((value as (...a: unknown[]) => unknown)("2", "x", "y"));
  else if (Array.isArray(value)) value.forEach((v, i) => flatten(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) flatten(v, path ? `${path}.${k}` : k, out);
  else throw new Error(`Uventet verdi på ${path}`);
  return out;
}

const FORBIDDEN = /vipps|mobilepay|swish|autopilot|bankid/i;

describe.each([
  ["payments", paymentsText],
  ["billing", billingText],
  ["agreements", agreementsText],
] as const)("dashbordtekster: %s", (_name, text) => {
  const nb = flatten(text.nb);

  it.each(locales)("%s har nøyaktig samme nøkler som nb, uten tomme verdier", (locale) => {
    const flat = flatten(text[locale]);
    expect(Object.keys(flat).sort()).toEqual(Object.keys(nb).sort());
    for (const [key, value] of Object.entries(flat)) expect(value.trim(), `${locale}:${key}`).not.toBe("");
  });

  it.each(locales)("%s nevner ikke betalingsmåter eller funksjoner vi ikke tilbyr", (locale) => {
    for (const [key, value] of Object.entries(flatten(text[locale]))) expect(value, `${locale}:${key}`).not.toMatch(FORBIDDEN);
  });

  it("andre språk er faktisk oversatt (ikke kopi av norsk)", () => {
    for (const locale of locales.filter((l) => l !== "nb")) {
      const flat = flatten(text[locale]);
      const same = Object.keys(nb).filter((k) => flat[k] === nb[k]).length;
      expect(same / Object.keys(nb).length, locale).toBeLessThan(0.5);
    }
  });
});

describe("plantekster", () => {
  it("norsk tekst er lik PLANS (én kilde for norsk)", () => {
    for (const plan of PLANS) {
      expect(billingText.nb.plans[plan.id].tagline).toBe(plan.tagline);
      expect(billingText.nb.plans[plan.id].features).toEqual(plan.features);
    }
  });

  it("alle språk har like mange punkter per plan og lover ikke gratis", () => {
    for (const locale of locales)
      for (const plan of PLANS) {
        expect(billingText[locale].plans[plan.id].features).toHaveLength(plan.features.length);
        expect(JSON.stringify(billingText[locale].plans)).not.toMatch(/gratis|free trial|ilmainen|kostnadsfri/i);
      }
  });

  it("Start vises i norske kroner på alle språk, uten omregning", () => {
    expect(nokPrice(149_00, "nb").replace(/\s/g, " ")).toBe("149 kr");
    for (const locale of ["sv", "da", "fi", "en"] as const) expect(nokPrice(149_00, locale)).toBe("149 NOK");
  });
});
