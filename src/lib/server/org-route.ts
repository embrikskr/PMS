import "server-only";

import { NextResponse } from "next/server";
import { canManage as canManageRole, getCurrentOrg, type CurrentOrg } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDb = SupabaseClient<any, any, any>;

export type OrgRouteContext = { org: CurrentOrg; db: AnyDb; canManage: boolean };

export function jsonError(status: number, error: string, code: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, code, ...extra }, { status });
}

/**
 * Felles inngang for API-ruter som jobber på organisasjonens data med
 * brukerens egen sesjon (RLS gjelder). Gir 503 i demomodus, 401 uten innlogging
 * og 403 når skriving krever leder-rolle.
 */
export async function withOrg(
  opts: { write?: boolean },
  handler: (ctx: OrgRouteContext) => Promise<Response>,
): Promise<Response> {
  if (!isSupabaseConfigured) {
    return jsonError(503, "Databasen er ikke satt opp (demomodus).", "db_not_configured");
  }
  const org = await getCurrentOrg();
  if (!org) return jsonError(401, "Du må være innlogget.", "unauthorized");
  const canManage = canManageRole(org.role);
  if (opts.write && !canManage) return jsonError(403, "Du har ikke tilgang til å endre dette.", "forbidden");
  const db = (await createClient()) as unknown as AnyDb;
  return handler({ org, db, canManage });
}
