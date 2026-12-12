import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { reportsText } from "./reports";

/** Alle stier i et tekstobjekt, med «()» for funksjoner. Tabeller teller som én verdi med lengde. */
function shape(v: unknown, path = ""): string[] {
  if (typeof v === "function") return [`${path}()`];
  if (Array.isArray(v)) return [`${path}[${v.length}]`];
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => shape(x, path ? `${path}.${k}` : k));
  return [path];
}

/** Alle tekstverdier. Funksjoner kalles med prøveverdier (tall, tekst eller sann/usann fungerer for alle). */
function values(v: unknown, path = ""): [string, string][] {
  if (typeof v === "string") return [[path, v]];
  if (typeof v === "function") {
    const f = v as (...a: unknown[]) => string;
    return [1, 2, 0].map((n) => [`${path}(${n})`, f(n, n, n, n, n, n, n)] as [string, string]);
  }
  if (Array.isArray(v)) return v.flatMap((x, i) => values(x, `${path}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => values(x, path ? `${path}.${k}` : k));
  return [];
}

describe("tekstene i innsikt, anmeldelser og rapporter", () => {
  it("har de samme nøklene på alle fem språk", () => {
    const want = shape(reportsText.nb).sort();
    for (const l of locales) expect(shape(reportsText[l]).sort(), l).toEqual(want);
  });

  it("har ingen tomme tekster", () => {
    for (const l of locales) {
      for (const [path, text] of values(reportsText[l])) expect(String(text).trim(), `${l}.${path}`).not.toBe("");
    }
  });

  it("lover ikke noe vi ikke har", () => {
    for (const l of locales) {
      for (const [path, text] of values(reportsText[l])) expect(String(text), `${l}.${path}`).not.toMatch(/vipps|mobilepay|swish|autopilot|bankid/i);
    }
  });
});
