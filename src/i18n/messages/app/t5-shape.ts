import { locales, type Locale } from "@/i18n/config";

/** Ord som ikke skal stå i noen tekst (betalingsmåter og løfter vi ikke har). */
const FORBIDDEN = ["vipps", "mobilepay", "swish", "autopilot", "bankid"];

type Node = unknown;

function sample(fn: (...args: never[]) => unknown): string[] {
  const out: string[] = [];
  const call = fn as (...args: unknown[]) => unknown;
  for (const args of [
    [2, 2, 2, 2],
    [1, 1, 1, 1],
    ["x", "x", "x", "x"],
    ["x", true, "x", "x"],
    [{}],
  ]) {
    try {
      const v = call(...args);
      if (typeof v === "string") out.push(v);
    } catch {
      // Feil argumenttype for akkurat denne funksjonen: prøv neste.
    }
  }
  return out;
}

function walk(base: Node, other: Node, path: string, locale: Locale, problems: string[]) {
  const where = `${locale}:${path}`;
  if (typeof base !== typeof other || Array.isArray(base) !== Array.isArray(other)) {
    problems.push(`${where} har feil type`);
    return;
  }
  if (typeof other === "string") {
    if (!other.trim()) problems.push(`${where} er tom`);
    check(other, where, problems);
    return;
  }
  if (typeof other === "function") {
    const fn = other as (...args: never[]) => unknown;
    check(fn.toString(), where, problems);
    const texts = sample(fn);
    if (texts.length === 0) problems.push(`${where} ga ingen tekst`);
    for (const s of texts) {
      if (!s.trim()) problems.push(`${where} ga tom tekst`);
      check(s, where, problems);
    }
    return;
  }
  if (base && other && typeof base === "object" && typeof other === "object") {
    const a = Object.keys(base as object).sort();
    const b = Object.keys(other as object).sort();
    for (const k of a) if (!b.includes(k)) problems.push(`${where}.${k} mangler`);
    for (const k of b) if (!a.includes(k)) problems.push(`${where}.${k} finnes ikke på norsk`);
    for (const k of a) if (b.includes(k)) walk((base as Record<string, Node>)[k], (other as Record<string, Node>)[k], `${path}.${k}`, locale, problems);
  }
}

function check(s: string, where: string, problems: string[]) {
  const low = s.toLowerCase();
  for (const w of FORBIDDEN) if (low.includes(w)) problems.push(`${where} inneholder «${w}»`);
}

/** Alle språk skal ha nøyaktig samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord. */
export function shapeProblems(text: Record<Locale, unknown>): string[] {
  const problems: string[] = [];
  for (const locale of locales) walk(text.nb, text[locale], "", locale, problems);
  return problems;
}
