/**
 * Besøksbidrag-reglene som gjelder for en organisasjon når gjestens pris regnes ut: kommuneregisteret
 * pluss vertens egne lokale regler (/app/regler), altså det samme grunnlaget som rapporten bruker.
 * Leses uten innlogget bruker (bookingsiden), derfor med service-klient. Feiler oppslaget, brukes
 * registeret alene.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { lodgingTaxRules, type CustomLevyRule, type LevyKind } from "@/lib/accounting/visitor-levy";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { LodgingTaxRule } from "./tax";

type Row = Record<string, unknown>;

function fromRow(x: Row): CustomLevyRule {
  return {
    id: String(x.id),
    name: String(x.name ?? ""),
    municipalityCode: (x.municipality_code as string) ?? null,
    propertyIds: ((x.property_ids as string[]) ?? []).map(String),
    kind: (x.kind as LevyKind) ?? "percent",
    value: Number(x.value ?? 0),
    validFrom: String(x.valid_from),
    validTo: (x.valid_to as string) ?? null,
    maxNights: x.max_nights == null ? null : Number(x.max_nights),
  };
}

/** Vertens egne regler. Demo: det som er lagt inn på /app/regler i denne prosessen. */
export async function customLevyRulesFor(organizationId: string): Promise<CustomLevyRule[]> {
  if (!isSupabaseConfigured) {
    const g = globalThis as unknown as { __fjordlyCompliance?: { customRules?: CustomLevyRule[] } };
    return g.__fjordlyCompliance?.customRules ?? [];
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  try {
    const { createAdminClient } = await import("@/lib/supabase/server");
    const db = createAdminClient() as unknown as SupabaseClient;
    const { data, error } = await db.from("local_levy_rules").select("*").eq("organization_id", organizationId);
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(fromRow);
  } catch (err) {
    await reportError(err, { area: "billing", step: "custom-levy-rules" });
    return [];
  }
}

/**
 * Regler i formatet quoteStay bruker. Egne regler som bare gjelder utvalgte eiendommer, eller som
 * ikke er prosent, tas ikke med i gjestens pris (de vises i rapporten og må legges på manuelt).
 * En egen regel som er utløpt (validTo) eller ikke startet på innsjekkdatoen, gir ingen avgift.
 */
export async function lodgingTaxRulesFor(organizationId: string, checkIn?: string): Promise<LodgingTaxRule[]> {
  return mergeLevyRules(await customLevyRulesFor(organizationId), checkIn);
}

/** Ren funksjon (testet): registeret, med vertens kommuneregler oppå. */
export function mergeLevyRules(custom: CustomLevyRule[], checkIn?: string): LodgingTaxRule[] {
  const municipal = custom.filter((c) => !c.propertyIds.length && c.municipalityCode);
  // Kommuner verten har egen regel for følger aldri registeret, heller ikke når egen regel er utløpt.
  const overridden = new Set(municipal.map((c) => c.municipalityCode!));
  // Per kommune: regelen som gjelder på innsjekkdatoen (seneste startdato vinner).
  const best = new Map<string, CustomLevyRule>();
  for (const c of municipal) {
    if (c.kind !== "percent") continue;
    if (checkIn && (c.validFrom > checkIn || (c.validTo && c.validTo < checkIn))) continue;
    const cur = best.get(c.municipalityCode!);
    if (!cur || c.validFrom > cur.validFrom) best.set(c.municipalityCode!, c);
  }
  const registry = lodgingTaxRules().filter((r) => !overridden.has(r.municipalityCode));
  const own = lodgingTaxRules({ customRules: [...best.values()] }).filter((r) => best.has(r.municipalityCode));
  return [...registry, ...own];
}
