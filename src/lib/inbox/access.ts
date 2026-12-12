import "server-only";

import { canManage as canManageRole, getCurrentOrg } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { MemoryQuickReplyStore, SupabaseQuickReplyStore, type QuickReplyStore } from "./quick-reply-store";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LooseDb = { from: (table: string) => any };

export type InboxAccess =
  | { mode: "demo"; canManage: true }
  | { mode: "live"; canManage: boolean; orgId: string; orgName: string; orgEmail: string | null; userId: string; userEmail: string | null; db: LooseDb };

/** Hvem spør? Demo-organisasjonen uten Supabase, ellers innlogget bruker med aktiv organisasjon (RLS). */
export async function getInboxAccess(): Promise<InboxAccess | null> {
  if (!isSupabaseConfigured) return { mode: "demo", canManage: true };
  const current = await getCurrentOrg();
  if (!current) return null;
  return {
    mode: "live",
    canManage: canManageRole(current.role),
    orgId: current.organization.id,
    orgName: current.organization.name,
    orgEmail: current.organization.email,
    userId: current.user.id,
    userEmail: current.user.email,
    db: (await createClient()) as unknown as LooseDb,
  };
}

export function quickReplyStore(access: InboxAccess): QuickReplyStore {
  return access.mode === "demo" ? new MemoryQuickReplyStore("demo") : new SupabaseQuickReplyStore(access.db, access.orgId);
}

export function unauthorized() {
  return Response.json({ error: "Du må være innlogget.", code: "unauthorized" }, { status: 401 });
}
