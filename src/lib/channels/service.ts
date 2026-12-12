// Kun for serveren: bruker service_role-nøkkelen.
import { ProviderRegistry, readChannelConfig, type ChannelConfig } from "./config";
import { verifyWebhookSecret, parseChannexWebhook } from "./channex/webhook";
import { addDays, todayISO } from "./dates";
import { generateICal } from "./ical/generate";
import type { ChannelStore } from "./store";
import { createServiceSupabase, SupabaseChannelStore } from "./supabase-store";
import { buildAvailability, buildRestrictions, closedBlocks, type CalendarDay } from "./sync/ari";
import { syncConnection, syncMany, type SyncResult } from "./sync/engine";
import type { PushResult } from "./provider";

/** Hvor langt frem vi eksporterer og pusher tilgjengelighet. */
export const ARI_HORIZON_DAYS = 540;

export interface ChannelService {
  config: ChannelConfig;
  store: ChannelStore;
  registry: ProviderRegistry;
}

export function createChannelService(overrides: Partial<ChannelService> = {}): ChannelService {
  const config = overrides.config ?? readChannelConfig();
  return {
    config,
    store: overrides.store ?? new SupabaseChannelStore(createServiceSupabase()),
    registry: overrides.registry ?? ProviderRegistry.fromConfig(config),
  };
}

/** Kjøres av cron: synker alle aktive koblinger og pusher tilgjengelighet til Channex. */
export async function runScheduledSync(svc: ChannelService): Promise<SyncResult[]> {
  const connections = await svc.store.listConnections();
  const runnable = connections.filter((c) => c.enabled && svc.registry.isEnabled(c.provider));
  const results = await syncMany(runnable, (c) => svc.registry.forConnection(c), svc.store);
  const touchedUnits = new Set(
    results
      .filter((r) => r.created + r.updated + r.cancelled > 0)
      .map((r) => runnable.find((c) => c.id === r.connectionId)?.unitId)
      .filter((u): u is string => !!u),
  );
  for (const unitId of touchedUnits) await pushAvailabilityForUnit(svc, unitId);
  return results;
}

/**
 * Pusher tilgjengelighet (og priser/restriksjoner fra unit_calendar) for én
 * enhet til alle providere som støtter det. Kall etter enhver bookingendring.
 */
export async function pushAvailabilityForUnit(
  svc: ChannelService,
  unitId: string,
  now: Date = new Date(),
): Promise<PushResult[]> {
  const connections = (await svc.store.listConnections()).filter((c) => c.unitId === unitId && c.enabled);
  const from = todayISO(now);
  const to = addDays(from, ARI_HORIZON_DAYS);
  const results: PushResult[] = [];
  let stays: Awaited<ReturnType<ChannelStore["listActiveStays"]>> | null = null;
  let days: CalendarDay[] | null = null;
  for (const c of connections) {
    const provider = svc.registry.forConnection(c);
    if (!provider?.capabilities.pushAvailability) continue;
    stays ??= await svc.store.listActiveStays(unitId, from, to);
    try {
      // Manuelt sperrede dager er ikke ledige, selv uten rate plan å sende stoppsalg på.
      days ??= await svc.store.listCalendar(unitId, from, to);
      results.push(await provider.pushAvailability(c, buildAvailability(unitId, [...stays, ...closedBlocks(unitId, days, stays)], from, to)));
      if (provider.capabilities.pushRates && c.channexRatePlanId) {
        results.push(await provider.pushRestrictions(c, buildRestrictions(unitId, c.channexRatePlanId, days)));
      }
    } catch (err) {
      await svc.store.updateConnection(c.id, { lastError: (err as Error).message });
      results.push({ ok: false, accepted: 0, warnings: [(err as Error).message] });
    }
  }
  return results;
}

/** Lager .ics for en eksportlenke, eller null hvis lenken ikke finnes/er trukket tilbake. */
export async function exportCalendar(svc: ChannelService, token: string, now: Date = new Date()): Promise<string | null> {
  const target = await svc.store.resolveExportToken(token);
  if (!target) return null;
  // Ta med litt historikk så kanalene ikke "glemmer" pågående opphold.
  const from = addDays(todayISO(now), -30);
  const to = addDays(from, ARI_HORIZON_DAYS + 30);
  const all = await svc.store.listActiveStays(target.unitId, from, to);
  const stays = all.filter((s) => !target.excludeChannel || s.channel !== target.excludeChannel);
  // Dager verten har sperret manuelt eksporteres som opptatt. Dager som dekkes av et opphold
  // (også kanalens egne, som er utelatt over) lages det ikke egen sperring for, så kanalen
  // aldri får sin egen booking tilbake som en sperring.
  let blocks: ReturnType<typeof closedBlocks> = [];
  try {
    blocks = closedBlocks(target.unitId, await svc.store.listCalendar(target.unitId, todayISO(now), to), all);
  } catch (err) {
    // Uten kalenderdata eksporteres bookingene alene heller enn at kanalen får feil.
    console.error("[channels] kunne ikke lese sperrede dager for eksport:", (err as Error).message);
  }
  return generateICal([...stays, ...blocks], { calendarName: target.unitName, uidDomain: svc.config.icalUidDomain, now });
}

export type WebhookOutcome = { status: number; body: Record<string, unknown> };

/**
 * Channex-webhook: vi stoler ikke på innholdet, men bruker det som et
 * signal om å hente revisjonsfeeden for eiendommen (som også acker).
 */
export async function handleChannexWebhook(
  svc: ChannelService,
  secretHeader: string | null,
  body: unknown,
  hooks: {
    /** Kalles for meldingshendelser (samlet innboks). */
    onMessage?: (threadId: string, channexPropertyId: string | null) => Promise<{ stored: number }>;
  } = {},
): Promise<WebhookOutcome> {
  const provider = svc.registry.get("channex");
  if (!provider) return { status: 404, body: { error: "Channex er ikke slått på" } };
  if (!svc.config.channex.webhookSecret || !verifyWebhookSecret(secretHeader, svc.config.channex.webhookSecret)) {
    return { status: 401, body: { error: "Ugyldig hemmelighet" } };
  }
  let hook;
  try {
    hook = parseChannexWebhook(body);
  } catch (err) {
    return { status: 400, body: { error: (err as Error).message } };
  }
  if (hook.event.startsWith("message") && hooks.onMessage) {
    const p = hook.payload;
    const threadId = (p.message_thread_id ?? p.thread_id ?? (p.message_thread as { id?: string } | undefined)?.id ?? null) as
      | string
      | null;
    if (!threadId) return { status: 200, body: { ignored: hook.event, reason: "mangler tråd-ID" } };
    const r = await hooks.onMessage(String(threadId), hook.propertyId);
    return { status: 200, body: { messages: r.stored } };
  }
  if (!hook.isBookingEvent || !hook.propertyId) return { status: 200, body: { ignored: hook.event } };

  const connections = (await svc.store.listConnections({ provider: "channex" })).filter(
    (c) => c.enabled && c.channexPropertyId === hook.propertyId,
  );
  // Én kobling per eiendom holder: feeden filtreres per room type i provideren.
  const results: SyncResult[] = [];
  for (const c of connections) {
    results.push(await syncConnection(c, { store: svc.store, provider }));
    await pushAvailabilityForUnit(svc, c.unitId);
  }
  return { status: 200, body: { synced: results.length, ok: results.every((r) => r.ok) } };
}
