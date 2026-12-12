import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Enums, Tables } from "@/types/database";

export type OrgRole = Enums<"org_role">;

export type CurrentOrg = {
  user: { id: string; email: string | null };
  profile: Tables<"profiles"> | null;
  organization: Tables<"organizations">;
  role: OrgRole;
  memberships: { organization: Tables<"organizations">; role: OrgRole }[];
};

/** Innlogget bruker, eller null. Cachet per forespørsel. */
export const getUser = cache(async () => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * Bruker + aktiv organisasjon og rolle. Null hvis ikke innlogget eller uten organisasjon.
 * Aktiv org = cookie "fj_org" hvis satt og gyldig, ellers profilens standard, ellers første.
 */
export const getCurrentOrg = cache(async (): Promise<CurrentOrg | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();

  const [{ data: profile }, { data: rows }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("organization_members")
      .select("role, organization:organizations(*)")
      .eq("user_id", user.id)
      .order("created_at"),
  ]);

  const memberships = (rows ?? [])
    .filter((r) => r.organization)
    .map((r) => ({ organization: r.organization as Tables<"organizations">, role: r.role }));
  if (memberships.length === 0) return null;

  const { cookies } = await import("next/headers");
  const preferred = (await cookies()).get("fj_org")?.value ?? profile?.default_organization_id;
  const active = memberships.find((m) => m.organization.id === preferred) ?? memberships[0];

  return {
    user: { id: user.id, email: user.email ?? null },
    profile: profile ?? null,
    organization: active.organization,
    role: active.role,
    memberships,
  };
});

/** For sider under /app: sender til innlogging eller onboarding ved behov. */
export async function requireOrg(): Promise<CurrentOrg> {
  const user = await getUser();
  if (!user) redirect("/logg-inn");
  const current = await getCurrentOrg();
  if (!current) redirect("/kom-i-gang");
  return current;
}

export function canManage(role: OrgRole) {
  return role === "owner" || role === "admin" || role === "manager";
}
