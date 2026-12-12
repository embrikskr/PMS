/**
 * Serverinngang for kanalsiden, cron og dashbordet. Velger lager (Supabase med
 * service_role, eller demolager i minnet) og kobler på e-post og feilrapportering.
 */
import "server-only";

import { sendEmail, internalInbox } from "@/lib/email";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";
import { ProviderRegistry, readChannelConfig } from "./config";
import { DEMO_ORG_ID, DemoChannelStore, type DemoDataState } from "./demo-store";
import { createICalProvider } from "./ical/provider";
import {
  openConflicts,
  staleConnections,
  syncConnections,
  type ConflictView,
  type ManageCtx,
  type SyncSummary,
} from "./manage";
import type { ChannelProvider } from "./provider";
import { pushAvailabilityForUnit, type ChannelService } from "./service";
import type { ChannelStore } from "./store";
import { createServiceSupabase, SupabaseChannelStore } from "./supabase-store";
import type { ChannelConnection } from "./types";

export { DEMO_ORG_ID };
export type { ConflictView };

interface Globals {
  __fjordlyDemo?: DemoDataState;
  __fjordlyChannelDemo?: DemoChannelStore;
  __fjordlyChannelLazy?: { checked: Map<string, number>; running: Map<string, Promise<SyncSummary | null>> };
}
const g = globalThis as unknown as Globals;

/** Demodataene til dashbordet. Datalaget lager dem første gang de leses. */
async function demoData(): Promise<DemoDataState> {
  if (!g.__fjordlyDemo) {
    const { DemoRepo } = await import("@/lib/data/demo");
    await new DemoRepo().listProperties();
  }
  if (!g.__fjordlyDemo) throw new Error("Demodata er ikke tilgjengelig");
  return g.__fjordlyDemo;
}

export const isChannelDemo = !isSupabaseConfigured;

export function getChannelStore(): ChannelStore {
  if (isSupabaseConfigured) return new SupabaseChannelStore(createServiceSupabase());
  return (g.__fjordlyChannelDemo ??= new DemoChannelStore(demoData));
}

/** Eksempelkalenderne i demo svarer fra minnet; alt annet hentes på ordentlig. */
function demoProvider(store: DemoChannelStore, c: ChannelConnection): ChannelProvider {
  const body = store.demoFeeds.get(c.id) ?? "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n";
  return createICalProvider({
    fetchImpl: (async () => new Response(body, { status: 200 })) as unknown as typeof fetch,
    resolve: async () => ["93.184.216.34"],
  });
}

export function getChannelService(store: ChannelStore = getChannelStore()): ChannelService {
  const config = readChannelConfig();
  return { config, store, registry: ProviderRegistry.fromConfig(config) };
}

export function getManageCtx(): ManageCtx {
  const store = getChannelStore();
  const svc = getChannelService(store);
  return {
    store,
    providerFor: (c) => (c.demo && store instanceof DemoChannelStore ? demoProvider(store, c) : svc.registry.forConnection(c)),
    send: (msg) => sendEmail(msg),
    report: (err, context) => reportError(err, context),
    appUrl: siteUrl(),
    fallbackEmail: internalInbox(),
    afterChange: async (unitId) => {
      // Bare Channex tar imot push; iCal-kanalene henter eksporten selv.
      if (svc.registry.isEnabled("channex")) await pushAvailabilityForUnit(svc, unitId);
    },
  };
}

/** Demo: legg inn eksempelkalenderne og kjør første synk, én gang per prosess. */
export async function ensureDemoExamples(): Promise<void> {
  if (isSupabaseConfigured) return;
  const store = getChannelStore();
  if (!(store instanceof DemoChannelStore) || store.seeded) return;
  const made = await store.seedExamples();
  if (made.length) await syncConnections(getManageCtx(), made);
}

/**
 * Åpne dobbeltbookinger for organisasjonen, tidligste først. Til «Trenger oppmerksomhet»
 * på oversikten. Kaster aldri: gir tom liste hvis noe går galt.
 */
export async function listOpenConflicts(organizationId: string): Promise<ConflictView[]> {
  try {
    return await openConflicts(getChannelStore(), organizationId);
  } catch (err) {
    await reportError(err, { area: "channels", step: "listOpenConflicts" });
    return [];
  }
}

const LAZY_CHECK_INTERVAL_MS = 60_000;

/**
 * Reserve for cron: synker organisasjonens kalendere i bakgrunnen hvis noen av dem
 * ikke er forsøkt synket på 15 minutter. Billig å kalle (sjekker høyst én gang i
 * minuttet per organisasjon) og kaster aldri. Venter ikke på synken.
 */
export function syncIfStale(organizationId: string): void {
  try {
    const lazy = (g.__fjordlyChannelLazy ??= { checked: new Map(), running: new Map() });
    const now = Date.now();
    if (lazy.running.has(organizationId)) return;
    if (now - (lazy.checked.get(organizationId) ?? 0) < LAZY_CHECK_INTERVAL_MS) return;
    lazy.checked.set(organizationId, now);

    const job = (async (): Promise<SyncSummary | null> => {
      try {
        await ensureDemoExamples();
        const ctx = getManageCtx();
        const stale = staleConnections(await ctx.store.listConnections({ organizationId }), new Date());
        if (stale.length === 0) return null;
        return await syncConnections(ctx, stale);
      } catch (err) {
        await reportError(err, { area: "channels", step: "syncIfStale" });
        return null;
      } finally {
        lazy.running.delete(organizationId);
      }
    })();
    lazy.running.set(organizationId, job);

    // På serverless må jobben meldes inn, ellers fryses den når svaret er sendt.
    void import("next/server")
      .then(({ after }) => after(() => job))
      .catch(() => {});
  } catch {
    // Aldri la reservesynken velte en sidevisning.
  }
}

/** For tester og «Synk nå»: vent på en eventuell bakgrunnssynk som alt er i gang. */
export async function waitForBackgroundSync(organizationId: string): Promise<void> {
  await g.__fjordlyChannelLazy?.running.get(organizationId)?.catch(() => {});
}
