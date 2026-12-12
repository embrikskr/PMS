/**
 * Inngang til datalaget. Bruk bare på serveren (serverkomponenter, server actions, route handlers).
 *
 *   const repo = await getRepo();          // innlogget, RLS
 *   const pub = getPublicRepo();           // offentlige sider (direktebooking, guidebok)
 *   const svc = getServiceRepo(orgId);     // webhooks/cron, omgår RLS
 */
import "server-only";

import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { requireOrg } from "@/lib/auth";
import { DemoPublicRepo, DemoRepo } from "./demo";
import { SupabasePublicRepo, SupabaseRepo } from "./supabase";
import type { PublicRepo, Repo } from "./types";

export * from "./types";
export { buildQuote } from "./pricing";

export const isDemoMode = !isSupabaseConfigured;

/** Repo for innlogget bruker i aktiv organisasjon. Demo når Supabase ikke er satt opp. */
export const getRepo = cache(async (): Promise<Repo> => {
  if (!isSupabaseConfigured) return new DemoRepo();
  const current = await requireOrg();
  const supabase = await createClient();
  return new SupabaseRepo(
    supabase,
    current.organization.id,
    {
      id: current.user.id,
      name: current.profile?.full_name || current.user.email?.split("@")[0] || "",
      email: current.user.email,
      role: current.role,
    },
    current.organization,
  );
});

/** Uinnlogget tilgang for offentlige sider. Krever SUPABASE_SERVICE_ROLE_KEY i live-modus. */
export function getPublicRepo(): PublicRepo {
  if (!isSupabaseConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY) return new DemoPublicRepo();
  return new SupabasePublicRepo(createAdminClient());
}

/** For betrodd serverkode (webhooks, cron, automasjoner) uten innlogget bruker. */
export function getServiceRepo(organizationId: string): Repo {
  if (!isSupabaseConfigured) return new DemoRepo();
  return new SupabaseRepo(createAdminClient(), organizationId);
}
