import "server-only";

import { NextResponse } from "next/server";
import { canManage as canManageRole, getCurrentOrg, type CurrentOrg, type OrgRole } from "@/lib/auth";
import { can, type Permission } from "@/lib/permissions";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDb = SupabaseClient<any, any, any>;

export type OrgRouteContext = { org: CurrentOrg; db: AnyDb; canManage: boolean };

export function jsonError(status: number, error: string, code: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, code, ...extra }, { status });
}

export type OrgAccess = {
  /** Bare disse rollene slipper inn, f.eks. ["owner", "admin"]. */
  roles?: readonly OrgRole[];
  /** Tillatelse fra src/lib/permissions.ts, f.eks. "payments.manage". */
  permission?: Permission;
};

export type OrgGate =
  | { ok: true; demo: false; org: CurrentOrg; role: OrgRole }
  /** Demomodus uten Supabase: brukeren er eier av demo-organisasjonen. */
  | { ok: true; demo: true; org: null; role: "owner" }
  | { ok: false; response: Response };

function roleAllowed(role: OrgRole, access: OrgAccess): boolean {
  if (access.roles && !access.roles.includes(role)) return false;
  if (access.permission && !can(role, access.permission)) return false;
  return true;
}

/**
 * Felles tilgangssjekk for API-ruter og server actions: krever innlogging, aktiv organisasjon
 * og riktig rolle. 401 uten innlogging, 403 med feil rolle. I demomodus slipper alle inn som eier.
 *
 *   const gate = await requireOrgRole(["owner", "admin"]);
 *   if (!gate.ok) return gate.response;
 *   // gate.org.organization.id er organisasjonen alle spørringer skal avgrenses til
 */
export async function requireOrgRole(access: readonly OrgRole[] | OrgAccess = {}): Promise<OrgGate> {
  if (!isSupabaseConfigured) return { ok: true, demo: true, org: null, role: "owner" };
  const org = await getCurrentOrg();
  if (!org) return { ok: false, response: jsonError(401, "Du må være innlogget.", "unauthorized") };
  const rule: OrgAccess = Array.isArray(access) ? { roles: access as readonly OrgRole[] } : (access as OrgAccess);
  if (!roleAllowed(org.role, rule)) {
    return { ok: false, response: jsonError(403, "Du har ikke tilgang til dette.", "forbidden") };
  }
  return { ok: true, demo: false, org, role: org.role };
}

/**
 * Felles inngang for API-ruter som jobber på organisasjonens data med
 * brukerens egen sesjon (RLS gjelder). Gir 503 i demomodus, 401 uten innlogging
 * og 403 når skriving krever leder-rolle eller rollen ikke oppfyller `roles`/`permission`.
 */
export async function withOrg(
  opts: { write?: boolean } & OrgAccess,
  handler: (ctx: OrgRouteContext) => Promise<Response>,
): Promise<Response> {
  if (!isSupabaseConfigured) {
    return jsonError(503, "Databasen er ikke satt opp (demomodus).", "db_not_configured");
  }
  const org = await getCurrentOrg();
  if (!org) return jsonError(401, "Du må være innlogget.", "unauthorized");
  const canManage = canManageRole(org.role);
  if (opts.write && !canManage) return jsonError(403, "Du har ikke tilgang til å endre dette.", "forbidden");
  if (!roleAllowed(org.role, opts)) return jsonError(403, "Du har ikke tilgang til dette.", "forbidden");
  const db = (await createClient()) as unknown as AnyDb;
  return handler({ org, db, canManage });
}
