/**
 * Felles regelsett for flere eiendommer, med unntak per eiendom.
 * Ren modul: brukes av dashbordet og valideringen.
 *
 * Lagring i org.settings:
 * - pricing_rule_sets: RuleSet[]
 * - pricing_rules[eiendom]: enten egne regler (PropertyPricingRules) eller { setId, overrides }.
 *   overrides holder det som skiller eiendommen fra regelsettet. Kronebeløpene (grunnpris, minste- og
 *   makspris) er alltid eiendommens egne; regelsettet deler prosentene og reglene.
 */
import { z } from "zod";
import { PricingRules, PropertyPricingRules } from "./settings";

const price = z.number().positive().max(1_000_000).nullable().optional();

export const RuleSet = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  name: z.string().trim().min(1).max(60),
  minPrice: price,
  maxPrice: price,
  useAi: z.boolean().default(true),
  rules: PricingRules,
});
export type RuleSet = z.infer<typeof RuleSet>;

const RULE_KEYS = Object.keys(PricingRules.shape) as (keyof PricingRules)[];

export const RuleOverrides = z.object({
  minPrice: price,
  maxPrice: price,
  useAi: z.boolean().optional(),
  /** Bare toppnivånøklene i reglene som avviker. Valideres samlet når de flettes med settet. */
  rules: z
    .record(z.string(), z.unknown())
    .refine((r) => Object.keys(r).every((k) => (RULE_KEYS as string[]).includes(k)), "Ukjent regel")
    .default({}),
});
export type RuleOverrides = z.infer<typeof RuleOverrides>;

export const MemberEntry = z.object({ setId: z.string().min(1).max(40), overrides: RuleOverrides.default({ rules: {} }) });
export type MemberEntry = z.infer<typeof MemberEntry>;

export type PricingEntry = PropertyPricingRules | MemberEntry;

export const isMember = (e: PricingEntry | null | undefined): e is MemberEntry => !!e && "setId" in e && typeof (e as MemberEntry).setId === "string";

export function parseEntry(raw: unknown): PricingEntry | null {
  if (raw && typeof raw === "object" && "setId" in raw) {
    const m = MemberEntry.safeParse(raw);
    return m.success ? m.data : null;
  }
  const own = PropertyPricingRules.safeParse(raw);
  return own.success ? own.data : null;
}

/** Reglene som faktisk gjelder for eiendommen. Mangler settet, brukes fallback (eiendommens standard). */
export function effectiveRules(entry: PricingEntry | null | undefined, sets: RuleSet[], fallback: PropertyPricingRules): PropertyPricingRules & { setId?: string; setName?: string } {
  if (!entry) return fallback;
  if (!isMember(entry)) return entry;
  const set = sets.find((s) => s.id === entry.setId);
  if (!set) return fallback;
  const o = entry.overrides;
  const merged = PricingRules.safeParse({ ...set.rules, ...o.rules });
  return {
    setId: set.id,
    setName: set.name,
    minPrice: "minPrice" in o && o.minPrice !== undefined ? o.minPrice : (set.minPrice ?? null),
    maxPrice: "maxPrice" in o && o.maxPrice !== undefined ? o.maxPrice : (set.maxPrice ?? null),
    useAi: o.useAi ?? set.useAi,
    rules: merged.success ? merged.data : set.rules,
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Det som skiller full eiendomsregel fra settet. Grunnprisen er alltid eiendommens egen. */
export function diffOverrides(set: RuleSet, full: PropertyPricingRules): RuleOverrides {
  const rules: Record<string, unknown> = {};
  for (const k of RULE_KEYS) {
    if (k === "basePrice") {
      if (full.rules.basePrice != null) rules.basePrice = full.rules.basePrice;
      continue;
    }
    if (!same(full.rules[k], set.rules[k])) rules[k] = full.rules[k];
  }
  // Minste- og makspris er kronebeløp per eiendom, ikke en del av settet.
  const out: RuleOverrides = { rules, minPrice: full.minPrice ?? null, maxPrice: full.maxPrice ?? null };
  if ((full.useAi ?? true) !== set.useAi) out.useAi = full.useAi ?? true;
  return out;
}

/** Hvilke felt som er unntak (for merking i skjemaet). */
export function overrideKeys(o: RuleOverrides | null | undefined): Set<string> {
  if (!o) return new Set();
  const keys = new Set(Object.keys(o.rules).filter((k) => k !== "basePrice"));
  if (o.useAi !== undefined) keys.add("useAi");
  return keys;
}

/** Et regelsett lages fra en eiendoms regler, uten kronebeløpene (grunnpris, minste- og makspris er per eiendom). */
export function ruleSetFrom(id: string, name: string, full: PropertyPricingRules): RuleSet {
  const { basePrice: _b, ...rules } = full.rules;
  void _b;
  return RuleSet.parse({ id, name, minPrice: null, maxPrice: null, useAi: full.useAi ?? true, rules });
}

export const newSetId = (name: string, taken: string[]) => {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "sett";
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
};
