/**
 * Felles sjekk for lagre som skriver med service role-nøkkelen (betalinger, reservasjoner).
 * Demo (Supabase ikke satt opp): minne. Supabase satt opp og nøkkel på plass: database.
 * Supabase satt opp, men SUPABASE_SERVICE_ROLE_KEY mangler: i produksjon er det en feil vi sier
 * tydelig fra om, i stedet for å lagre penger og reservasjoner i minnet og miste dem ved omstart.
 */
import { reportError, type ErrorArea } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Env = Record<string, string | undefined>;

export class PersistenceConfigError extends Error {
  status = 503;
  constructor(what: string) {
    super(`${what} kan ikke lagres: SUPABASE_SERVICE_ROLE_KEY mangler på serveren. Legg inn nøkkelen og start på nytt.`);
    this.name = "PersistenceConfigError";
  }
}

export type StoreMode = "live" | "memory";

/** Ren funksjon (for tester): hvor skal det lagres, eller "misconfigured" når det ikke er trygt. */
export function storeModeFor(supabaseConfigured: boolean, env: Env = process.env): StoreMode | "misconfigured" {
  if (!supabaseConfigured) return "memory";
  if (env.SUPABASE_SERVICE_ROLE_KEY) return "live";
  // Lokal utvikling og tester mot et Supabase-prosjekt uten nøkkel får fortsatt kjøre i minnet.
  return env.NODE_ENV === "production" ? "misconfigured" : "memory";
}

const reported = new Set<string>();

/** "live" eller "memory". Kaster PersistenceConfigError (og varsler én gang) når nøkkelen mangler i produksjon. */
export function serviceStoreMode(area: ErrorArea, what: string): StoreMode {
  const mode = storeModeFor(isSupabaseConfigured);
  if (mode !== "misconfigured") return mode;
  const err = new PersistenceConfigError(what);
  if (!reported.has(area)) {
    reported.add(area);
    void reportError(err, { area, step: "service-role-missing" });
  }
  throw err;
}
