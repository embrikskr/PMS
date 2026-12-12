import { randomInt } from "node:crypto";
import type { CodeRules, LockBrand } from "./types";

export const RULES_BY_BRAND: Record<LockBrand, CodeRules> = {
  // Nuki Keypad: 6 sifre 1–9, kan ikke starte med 12 (developer.nuki.io).
  nuki: { length: 6, allowZero: false, forbiddenPrefixes: ["12"] },
  yale: { length: 6, allowZero: true, forbiddenPrefixes: [] },
  igloohome: { length: 8, allowZero: true, forbiddenPrefixes: [] },
  glue: { length: 6, allowZero: true, forbiddenPrefixes: [] },
  danalock: { length: 6, allowZero: true, forbiddenPrefixes: [] },
  august: { length: 6, allowZero: true, forbiddenPrefixes: [] },
  schlage: { length: 4, allowZero: true, forbiddenPrefixes: [] },
  ttlock: { length: 6, allowZero: true, forbiddenPrefixes: [] },
  other: { length: 6, allowZero: true, forbiddenPrefixes: [] },
};

/** Koder som er lette å gjette: 111111, 123456, 654321, 121212. */
export function isWeakCode(code: string): boolean {
  if (/^(\d)\1+$/.test(code)) return true;
  const digits = code.split("").map(Number);
  const asc = digits.every((d, i) => i === 0 || d === digits[i - 1] + 1);
  const desc = digits.every((d, i) => i === 0 || d === digits[i - 1] - 1);
  if (asc || desc) return true;
  if (code.length % 2 === 0 && /^(\d\d)\1+$/.test(code)) return true;
  return false;
}

export function isValidCode(code: string, rules: CodeRules): boolean {
  if (code.length !== rules.length || !/^\d+$/.test(code)) return false;
  if (!rules.allowZero && code.includes("0")) return false;
  if (rules.forbiddenPrefixes.some((p) => code.startsWith(p))) return false;
  return true;
}

/**
 * Tilfeldig kode som følger låsens regler, ikke er svak og ikke allerede er i bruk på låsen.
 * `rand(n)` returnerer et heltall i [0, n) – kan byttes ut i tester.
 */
export function generateCode(rules: CodeRules, taken: Iterable<string> = [], rand: (n: number) => number = randomInt): string {
  const used = new Set(taken);
  const alphabet = rules.allowZero ? "0123456789" : "123456789";
  for (let attempt = 0; attempt < 500; attempt++) {
    let code = "";
    for (let i = 0; i < rules.length; i++) code += alphabet[rand(alphabet.length)];
    if (isValidCode(code, rules) && !isWeakCode(code) && !used.has(code)) return code;
  }
  throw new Error("Fant ingen ledig kode");
}
