/** Felles sjekker for tekstfilene til innboks, Polaris AI, automatisering og gjesteguide (brukes bare av testene). */
import { locales, type Locale } from "@/i18n/config";

export const FORBIDDEN = ["vipps", "mobilepay", "swish", "autopilot", "bankid"];

/** Alle nøkler (rekursivt) som «a.b.c». Funksjoner og tabeller er blader; tabeller får med lengden. */
export function keyPaths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) return [`${prefix}[${value.length}]`];
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => keyPaths(v, prefix ? `${prefix}.${k}` : k));
  return [prefix];
}

/** Alle tekster (rekursivt). Funksjoner kalles med prøveverdier, så også tekst med variabler sjekkes. */
export function allStrings(value: unknown, path = ""): { path: string; text: string }[] {
  if (typeof value === "string") return [{ path, text: value }];
  if (typeof value === "function") {
    const fn = value as (...args: unknown[]) => unknown;
    return [1, 2, 0, "x"].flatMap((arg) => allStrings(fn(arg, arg, arg), `${path}(${String(arg)})`));
  }
  if (Array.isArray(value)) return value.flatMap((v, i) => allStrings(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => allStrings(v, path ? `${path}.${k}` : k));
  return [];
}

/** Feil i en tekstfil: nøkler som avviker fra norsk, tomme verdier og ord som ikke skal brukes. */
export function textProblems(texts: Record<Locale, unknown>): string[] {
  const problems: string[] = [];
  const reference = keyPaths(texts.nb).sort();
  for (const locale of locales) {
    const keys = keyPaths(texts[locale]).sort();
    for (const k of reference) if (!keys.includes(k)) problems.push(`${locale}: mangler ${k}`);
    for (const k of keys) if (!reference.includes(k)) problems.push(`${locale}: ekstra ${k}`);
    for (const { path, text } of allStrings(texts[locale])) {
      if (!text.trim()) problems.push(`${locale}: tom verdi ${path}`);
      const lower = text.toLowerCase();
      for (const word of FORBIDDEN) if (lower.includes(word)) problems.push(`${locale}: «${word}» i ${path}`);
    }
  }
  return problems;
}
