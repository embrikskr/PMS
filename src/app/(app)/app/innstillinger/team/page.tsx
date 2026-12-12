import { getRepo } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { canManageTeam } from "@/lib/data/team";
import { DEMO_SELF_ID } from "@/lib/data/demo";
import { getLocale } from "@/i18n/server";
import { settingsText } from "@/i18n/messages/app/settings";
import { TeamView } from "./TeamView";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: settingsText[await getLocale()].team.title };
}

export default async function TeamPage() {
  const repo = await getRepo();
  const snap = await repo.snapshot();
  const admin = canManageTeam(snap.user.role);
  // Invitasjoner (med lenke) hentes bare for eier/admin.
  const invitations = admin ? await repo.listInvitations().catch(() => []) : [];
  return (
    <TeamView
      selfId={isSupabaseConfigured ? snap.user.id : DEMO_SELF_ID}
      canManage={admin}
      invitations={invitations.map((i) => ({ id: i.id, email: i.email, roleId: i.roleId, expiresAt: i.expiresAt.toISOString(), expired: i.expired }))}
    />
  );
}
