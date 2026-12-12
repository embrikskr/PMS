import "server-only";
/**
 * Inngangen til automasjonene for sider, API-ruter og cron.
 * Velger demo (i minnet) eller live (Supabase) ut fra miljøet.
 */
import { getCurrentOrg, canManage } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";
import { personalizeWithAi } from "./ai";
import { DEMO_ORG, demoRepoContext, demoRepoSink, getDemoState } from "./demo";
import { DEFAULT_LOOKBACK_MS, executeRun, planDue, planUpcoming, skippedRun, type AutomationSink } from "./engine";
import { newId } from "./memory-store";
import { withDynamicVariables } from "./dynamic";
import { withGuestEmail } from "./direct-email";
import { orgContactEmail } from "@/lib/booking/emails";
import { reportError } from "@/lib/observability";
import type { AutomationStore } from "./store";
import { SupabaseAutomationStore } from "./supabase-store";
import { loadLiveContext, SupabaseSink, type Deliver } from "./supabase-live";
import type { AutomationContext, AutomationRun } from "./types";
import { sendMessage as inboxSend } from "@/lib/inbox/server";

/** Automatiske meldinger går ut via innboksen (Channex, e-post, SMS) og vises der som «system». */
function inboxDeliver(orgId: string): Deliver | undefined {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return undefined;
  return async (conversationId, body, opts) => {
    const sent = await inboxSend(conversationId, body, { organizationId: orgId, senderType: "system", preferredMedium: opts.medium, templateId: opts.templateId ?? undefined });
    if (sent.status === "failed") throw new Error(`Sending feilet: ${sent.error ?? "ukjent feil"}`);
    return { id: sent.id };
  };
}

const smsConfigured = () => !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM);

/** Live-sink: dynamiske variabler, og e-post til gjester som har booket direkte. */
function liveSink(db: ConstructorParameters<typeof SupabaseSink>[0], orgId: string) {
  const sink = new SupabaseSink(db, orgId, (text, run) => personalizeWithAi(text, run, orgId), inboxDeliver(orgId));
  return withGuestEmail(withDynamicVariables(sink, orgId), {
    replyTo: async () => (await orgContactEmail(orgId)) ?? undefined,
    record: (m) => sink.recordSent(m),
    smsConfigured: smsConfigured(),
  });
}

export interface AutomationService {
  mode: "demo" | "live";
  orgId: string;
  canEdit: boolean;
  store: AutomationStore;
  loadContext(now: Date, lookbackMs?: number): Promise<AutomationContext>;
  sink: AutomationSink;
}

/** For innlogget bruker (eller demo). Null hvis ikke innlogget i live-modus. */
export async function getAutomationService(): Promise<AutomationService | null> {
  if (!isSupabaseConfigured) {
    const state = await getDemoState();
    return {
      mode: "demo",
      orgId: DEMO_ORG.id,
      canEdit: true,
      store: state.automations,
      loadContext: () => demoRepoContext(state.guides.books),
      // demoRepoSink lagrer meldingen i demo-innboksen; e-posten havner i demo-utboksen (sendes ikke på ekte).
      sink: (() => {
        const base = demoRepoSink(state.automations);
        const record = base.sendMessage.bind(base);
        return withGuestEmail(withDynamicVariables(base, DEMO_ORG.id), { replyTo: async () => (await orgContactEmail(DEMO_ORG.id)) ?? undefined, record });
      })(),
    };
  }
  const current = await getCurrentOrg();
  if (!current) return null;
  const db = await createClient();
  const orgId = current.organization.id;
  return {
    mode: "live",
    orgId,
    canEdit: canManage(current.role),
    store: new SupabaseAutomationStore(db, orgId, db, current.user.id),
    loadContext: (now, lookbackMs = DEFAULT_LOOKBACK_MS) => loadLiveContext(db, orgId, { now, lookbackMs, siteUrl: siteUrl() }),
    sink: liveSink(db, orgId),
  };
}

export interface RunSummary {
  orgId: string;
  executed: number;
  failed: number;
  skipped: number;
  runs: AutomationRun[];
}

/** Kjør alt som har forfalt for én organisasjon. */
export async function runDueForService(svc: Pick<AutomationService, "orgId" | "store" | "loadContext" | "sink">, now = new Date(), opts: { dryRun?: boolean; lookbackMs?: number } = {}): Promise<RunSummary> {
  const lookbackMs = opts.lookbackMs ?? DEFAULT_LOOKBACK_MS;
  const [automations, ctx] = await Promise.all([svc.store.listAutomations(), svc.loadContext(now, lookbackMs)]);
  const first = planDue(automations, ctx, { now, lookbackMs });
  const keys = [...first.due, ...first.skipped.map((s) => s.run)].map((r) => r.dedupeKey);
  const done = await svc.store.doneKeys(keys);
  const plan = planDue(automations, ctx, { now, lookbackMs, done });

  const runs: AutomationRun[] = [];
  for (const run of plan.due) {
    runs.push(await executeRun(run, ctx, svc.sink, { now, dryRun: opts.dryRun, newId: () => newId("r_") }));
  }
  for (const s of plan.skipped) runs.push(skippedRun(s, now, newId("r_")));
  if (!opts.dryRun) {
    await svc.store.recordRuns(runs);
    // Feilede kjøringer vises i kjøreloggen og varsles (uten gjestedata).
    for (const r of runs) if (r.status === "failed") await reportError(new Error(`Automasjon feilet: ${r.reason ?? "ukjent feil"}`), { area: "automations", automationId: r.automationId, bookingId: r.bookingId ?? null });
  }
  return {
    orgId: svc.orgId,
    executed: runs.filter((r) => r.status === "success" || r.status === "dry_run").length,
    failed: runs.filter((r) => r.status === "failed").length,
    skipped: runs.filter((r) => r.status === "skipped").length,
    runs,
  };
}

/** Cron: alle organisasjoner med minst én aktiv automasjon. */
export async function runCron(now = new Date()): Promise<RunSummary[]> {
  if (!isSupabaseConfigured) {
    const svc = await getAutomationService();
    return svc ? [await runDueForService(svc, now)] : [];
  }
  const admin = createAdminClient();
  const { data, error } = await admin.from("automations").select("organization_id").eq("enabled", true);
  if (error) throw new Error(error.message);
  const orgIds = [...new Set((data ?? []).map((r) => r.organization_id))];
  const out: RunSummary[] = [];
  for (const orgId of orgIds) {
    try {
      out.push(
        await runDueForService(
          {
            orgId,
            store: new SupabaseAutomationStore(admin, orgId),
            loadContext: (n, lookbackMs = DEFAULT_LOOKBACK_MS) => loadLiveContext(admin, orgId, { now: n, lookbackMs, siteUrl: siteUrl() }),
            sink: liveSink(admin, orgId),
          },
          now,
        ),
      );
    } catch (e) {
      await reportError(e, { area: "automations", step: "cron", organizationId: orgId });
      out.push({ orgId, executed: 0, failed: 1, skipped: 0, runs: [] });
    }
  }
  return out;
}

export { planUpcoming };
