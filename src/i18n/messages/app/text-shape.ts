/**
 * Felles sjekk for tekstfilene i dashbordet (brukes av testene): alle språk skal ha nøyaktig
 * samme nøkler som norsk, ingen tom tekst, og ingen ord vi ikke skal love noe om.
 */
import { locales, type Locale } from "@/i18n/config";

const FORBIDDEN = /vipps|mobilepay|swish|autopilot|bankid/i;

/** Alle blader som «sti: tekst». Funksjoner kalles med prøveverdier (tallet 2) så teksten kan leses. */
export function flatten(value: unknown, path = ""): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof value === "string") out.set(path, value);
  else if (typeof value === "function") {
    const fn = value as (...args: unknown[]) => unknown;
    out.set(`${path}()`, String(fn(...Array.from({ length: fn.length }, () => 2))));
  } else if (Array.isArray(value)) value.forEach((v, i) => flatten(v, `${path}[${i}]`).forEach((t, k) => out.set(k, t)));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) flatten(v, path ? `${path}.${k}` : k).forEach((t, key) => out.set(key, t));
  } else out.set(path, String(value));
  return out;
}

/** Returnerer en liste med feil (tom når alt er i orden). */
export function checkTexts(texts: Record<Locale, unknown>): string[] {
  const errors: string[] = [];
  const base = flatten(texts.nb);
  for (const locale of locales) {
    const flat = flatten(texts[locale]);
    for (const key of base.keys()) if (!flat.has(key)) errors.push(`${locale}: mangler ${key}`);
    for (const [key, text] of flat) {
      if (!base.has(key)) errors.push(`${locale}: ekstra nøkkel ${key}`);
      if (text.trim() === "") errors.push(`${locale}: tom tekst i ${key}`);
      if (FORBIDDEN.test(text)) errors.push(`${locale}: forbudt ord i ${key}`);
    }
  }
  return errors;
}
