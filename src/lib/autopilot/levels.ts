import "server-only";

/**
 * Nivåene kunden har valgt, for både innlogget bruk (brukerens klient, RLS gjelder), cron og
 * vaskeappen (service-rollen). Demo uten Supabase: i minnet.
 */
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AutopilotError, clearPropertyOverride, listAutopilotSettings, saveAutopilotSettings, type Db } from "./service";
import { AutopilotSettingsInput, DEFAULT_CLEANING, type AutopilotSettings } from "./settings";

export interface OrgLevels {
  org: AutopilotSettings;
  properties: Record<string, AutopilotSettings>;
}

const g = globalThis as unknown as { __northguestLevels?: OrgLevels };

function memory(): OrgLevels {
  // Demoen viser hvordan det ser ut når noe er skrudd på. Ekte kunder starter med alt av.
  return (g.__northguestLevels ??= {
    org: AutopilotSettingsInput.parse({ mode: "draft", cleaning: { ...DEFAULT_CLEANING, remind: "auto", questions: "draft", delay: "auto" } }),
    properties: {},
  });
}

/** Kun for tester. */
export function resetDemoLevels(next?: OrgLevels) {
  g.__northguestLevels = next;
}

export async function loadLevels(orgId: string, db?: Db): Promise<OrgLevels> {
  if (!isSupabaseConfigured) return structuredClone(memory());
  if (!db) {
    const { createAdminClient } = await import("@/lib/supabase/server");
    db = createAdminClient() as unknown as Db;
  }
  return listAutopilotSettings(db, orgId);
}

export const levelsFor = (l: OrgLevels, propertyId?: string | null): AutopilotSettings => (propertyId && l.properties[propertyId]) || l.org;

/**
 * Lagrer for hele organisasjonen (uten propertyIds) eller for én eller flere eiendommer.
 * `inherit` fjerner de egne nivåene, så standarden gjelder igjen.
 */
export async function saveLevels(orgId: string, opts: { propertyIds: string[]; inherit?: boolean; input: Record<string, unknown>; userId?: string | null }, db?: Db): Promise<OrgLevels> {
  if (!isSupabaseConfigured) {
    const m = memory();
    const next = (cur: AutopilotSettings) => {
      const r = AutopilotSettingsInput.safeParse({ ...cur, ...opts.input });
      if (!r.success) throw new AutopilotError("Ugyldige innstillinger for AI-svar");
      return r.data;
    };
    if (opts.propertyIds.length === 0) m.org = next(m.org);
    for (const id of opts.propertyIds) {
      if (opts.inherit) delete m.properties[id];
      else m.properties[id] = next(m.properties[id] ?? m.org);
    }
    return structuredClone(m);
  }
  if (!db) throw new AutopilotError("Mangler databaseklient", 500);
  if (opts.propertyIds.length === 0) await saveAutopilotSettings(db, orgId, null, opts.input, opts.userId);
  for (const id of opts.propertyIds) {
    if (opts.inherit) await clearPropertyOverride(db, orgId, id);
    else await saveAutopilotSettings(db, orgId, id, opts.input, opts.userId);
  }
  return listAutopilotSettings(db, orgId);
}
