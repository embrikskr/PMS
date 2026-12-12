import "server-only";

import { getCurrentOrg } from "@/lib/auth";
import { DEMO_ORG_ID } from "@/lib/channels/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Hvem som spør, og om de kan endre kalenderkoblinger (bare eier og admin).
 * Demo (uten database) er alltid eier av demo-organisasjonen.
 */
export async function channelAccess(): Promise<{ orgId: string; canManage: boolean } | null> {
  if (!isSupabaseConfigured) return { orgId: DEMO_ORG_ID, canManage: true };
  const current = await getCurrentOrg();
  if (!current) return null;
  return { orgId: current.organization.id, canManage: current.role === "owner" || current.role === "admin" };
}
