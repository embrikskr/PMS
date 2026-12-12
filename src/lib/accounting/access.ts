import "server-only";

import { canManage, getCurrentOrg } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Tilgang til økonomirapporter (CSV og utskrift): eier, admin eller leder i organisasjonen.
 * Demo uten Supabase er åpen, som resten av dashboardet.
 */
export async function financeAccess(): Promise<"ok" | "unauthenticated" | "forbidden"> {
  if (!isSupabaseConfigured) return "ok";
  const org = await getCurrentOrg();
  if (!org) return "unauthenticated";
  return canManage(org.role) ? "ok" : "forbidden";
}
