import { getAppRole, getCurrentOrg } from "@/lib/auth";
import { DEMO_ORG_ID as CHANNEL_DEMO_ORG_ID, getChannelStore, listOpenConflicts } from "@/lib/channels/server";
import { channelLabel } from "@/lib/channels/manage";
import type { ChannelId } from "@/lib/channels/types";
import { getLocale } from "@/i18n/server";
import type { Locale } from "@/i18n/config";
import { isDemoMode } from "@/lib/data";
import { reportError } from "@/lib/observability";
import { DEMO_ORG_ID as OPS_DEMO_ORG_ID } from "@/lib/ops/source";
import { can } from "@/lib/permissions";
import { OnboardingChecklist } from "./eiendommer/OnboardingChecklist";
import { Overview, type ExtraAttention } from "./Overview";
import { conflictAttention, issueAttention, syncAttention } from "./attention";

export const dynamic = "force-dynamic";

/** Er kortbetaling klar? Brukes av «Kom i gang». undefined hvis vi ikke får sjekket. */
async function paymentsReady(): Promise<boolean | undefined> {
  try {
    const [{ requireOrgContext }, { getPaymentStore }] = await Promise.all([import("@/lib/payments/auth"), import("@/lib/payments/store")]);
    const ctx = await requireOrgContext();
    const account = await getPaymentStore().getAccount(ctx.organizationId);
    return Boolean(account?.stripeChargesEnabled);
  } catch {
    return undefined;
  }
}

/** Åpne dobbeltbookinger fra kanallaget. Synken startes i layouten. */
async function conflicts(orgId: string, locale: Locale): Promise<ExtraAttention[]> {
  try {
    return conflictAttention(await listOpenConflicts(orgId), locale);
  } catch (err) {
    await reportError(err, { area: "channels", source: "overview" });
    return [];
  }
}

/** Kalendere som har feilet flere ganger på rad. Én lesing av koblingene, ingen synk herfra. */
async function failedSync(orgId: string, locale: Locale): Promise<ExtraAttention[]> {
  try {
    const connections = await getChannelStore().listConnections({ organizationId: orgId });
    return syncAttention(connections, (c) => channelLabel(c as ChannelId), locale);
  } catch (err) {
    await reportError(err, { area: "channels", source: "overview-sync" });
    return [];
  }
}

/** Åpne avvik som vaskerne har meldt inn. */
async function issues(orgId: string, locale: Locale): Promise<ExtraAttention[]> {
  try {
    const { listOpenIssues } = await import("@/lib/staff/host");
    return issueAttention(await listOpenIssues(orgId), locale);
  } catch (err) {
    await reportError(err, { area: "other", source: "overview-issues" });
    return [];
  }
}

/**
 * Oversikten. Det meste bygges fra datalaget (useData) i Overview. Herfra kommer det som
 * ligger utenfor snapshotet: dobbeltbookinger, kalendersynk som feiler, avvik fra renholdet og «Kom i gang».
 */
export default async function OverviewPage() {
  const [role, org, locale] = await Promise.all([getAppRole(), isDemoMode ? null : getCurrentOrg(), getLocale()]);
  const orgId = org?.organization.id;
  const channelOrgId = isDemoMode ? CHANNEL_DEMO_ORG_ID : orgId;
  const [conflictItems, syncItems, issueItems, ready] = await Promise.all([
    can(role, "channels.manage") && channelOrgId ? conflicts(channelOrgId, locale) : [],
    can(role, "channels.manage") && channelOrgId ? failedSync(channelOrgId, locale) : [],
    can(role, "tasks.manage") && (isDemoMode || orgId) ? issues(isDemoMode ? OPS_DEMO_ORG_ID : orgId!, locale) : [],
    can(role, "properties.manage") ? paymentsReady() : undefined,
  ]);
  // «Kom i gang» er for dem som kan sette opp organisasjonen. Sjekklisten skjuler seg selv når alt er gjort.
  const onboarding = can(role, "properties.manage") ? <OnboardingChecklist paymentsReady={ready} /> : undefined;
  return <Overview extraAttention={[...conflictItems, ...syncItems, ...issueItems]} onboarding={onboarding} />;
}
