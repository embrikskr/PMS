/**
 * Smartlås-tjenesten. Sidene, API-rutene og cron kaller bare dette.
 *
 * Flyt: bekreftet booking → planCodes() → kode legges i låsen (Seam/Nuki) innenfor horisonten →
 * meldingsmalen henter koden med doorCodeForBooking() → koden fjernes ved avbestilling og
 * markeres utløpt etter utsjekk. Endres datoene, flyttes vinduet.
 */
import { randomUUID } from "node:crypto";
import * as source from "@/lib/ops/source";
import { generateCode, isValidCode, RULES_BY_BRAND } from "./codes";
import { planCodes, type PlanAction } from "./plan";
import { LOCK_PROVIDERS, LockProviderError } from "./providers";
import { getLockStore } from "./store";
import type { AccessCode, LockProviderId, LockSettings, SmartLock } from "./types";

export class LockError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

function providerFor(lock: SmartLock) {
  return LOCK_PROVIDERS[lock.provider];
}

export interface SyncResult {
  created: number;
  rescheduled: number;
  removed: number;
  expired: number;
  failed: { codeId?: string; bookingId?: string; error: string }[];
}

async function takenCodes(orgId: string, lockId: string) {
  const codes = await getLockStore().listCodes(orgId, { lockId });
  return codes.filter((c) => ["pending", "setting", "active"].includes(c.status)).map((c) => c.code);
}

function errorText(e: unknown) {
  if (e instanceof LockProviderError) return e.message;
  return (e as Error)?.message ?? "Ukjent feil";
}

async function runAction(orgId: string, a: PlanAction, result: SyncResult) {
  const store = getLockStore();
  const now = new Date().toISOString();
  if (a.type === "expire") {
    await store.saveCode({ ...a.code, status: "expired" });
    result.expired++;
    // Rydd i låsen også, så listen i låsens app ikke fylles opp. Feil her er ikke kritisk.
    const lock = await store.getLock(orgId, a.code.lockId);
    if (lock && a.code.externalId) await providerFor(lock).deleteCode(lock.externalId, a.code.externalId).catch(() => undefined);
    return;
  }
  if (a.type === "remove") {
    const lock = await store.getLock(orgId, a.code.lockId);
    try {
      if (lock && a.code.externalId) await providerFor(lock).deleteCode(lock.externalId, a.code.externalId);
      await store.saveCode({ ...a.code, status: "removed", error: null });
      result.removed++;
    } catch (e) {
      await store.saveCode({ ...a.code, status: "failed", error: `Kunne ikke fjerne: ${errorText(e)}` });
      result.failed.push({ codeId: a.code.id, error: errorText(e) });
    }
    return;
  }
  if (a.type === "reschedule") {
    const lock = await store.getLock(orgId, a.code.lockId);
    if (!lock) return;
    try {
      const res = a.code.externalId
        ? await providerFor(lock).updateCode(lock.externalId, a.code.externalId, { code: lock.offlineCodes ? null : a.code.code, name: a.code.name, ...a.window })
        : await providerFor(lock).createCode(lock.externalId, { code: lock.offlineCodes ? null : a.code.code, name: a.code.name, ...a.window });
      await store.saveCode({
        ...a.code,
        code: res.code || a.code.code,
        externalId: res.externalId,
        status: res.status,
        startsAt: a.window.startsAt.toISOString(),
        endsAt: a.window.endsAt.toISOString(),
        error: null,
        // Ny kode for offline-låser må sendes på nytt.
        sentAt: res.code && res.code !== a.code.code ? null : a.code.sentAt,
      });
      result.rescheduled++;
    } catch (e) {
      await store.saveCode({ ...a.code, status: "failed", error: errorText(e) });
      result.failed.push({ codeId: a.code.id, error: errorText(e) });
    }
    return;
  }
  // create
  const code = a.lock.offlineCodes ? null : generateCode(a.lock.rules, await takenCodes(orgId, a.lock.id));
  const row: AccessCode = {
    id: randomUUID(),
    organizationId: orgId,
    lockId: a.lock.id,
    bookingId: a.bookingId,
    taskId: null,
    kind: a.kind,
    name: a.name,
    code: code ?? "",
    startsAt: a.window.startsAt.toISOString(),
    endsAt: a.window.endsAt.toISOString(),
    status: "pending",
    externalId: null,
    error: null,
    sentAt: null,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const res = await providerFor(a.lock).createCode(a.lock.externalId, { code, name: a.name, ...a.window });
    await store.saveCode({ ...row, code: res.code || row.code, externalId: res.externalId, status: res.status });
    result.created++;
  } catch (e) {
    await store.saveCode({ ...row, status: "failed", error: errorText(e) });
    result.failed.push({ bookingId: a.bookingId, error: errorText(e) });
  }
}

/** Kjøres av cron (hvert 15. min) og etter endringer på bookinger. */
export async function syncLockCodes(orgId: string, now = new Date()): Promise<SyncResult> {
  const store = getLockStore();
  const [settings, locks, codes, properties, bookings] = await Promise.all([
    store.getSettings(orgId),
    store.listLocks(orgId),
    store.listCodes(orgId),
    source.listProperties(orgId),
    source.listBookings(orgId, { from: new Date(now.getTime() - 2 * 86400000) }),
  ]);
  const guestNames = new Map<string, string>();
  await Promise.all(
    bookings.map(async (b) => {
      const g = await source.getGuest(orgId, b.guestId);
      if (g) guestNames.set(b.id, g.name);
    }),
  );
  const actions = planCodes({
    now,
    settings,
    locks,
    codes,
    properties,
    bookings: bookings.map((b) => ({ ...b, guestName: guestNames.get(b.id) })),
  });
  const result: SyncResult = { created: 0, rescheduled: 0, removed: 0, expired: 0, failed: [] };
  for (const a of actions) await runAction(orgId, a, result);
  return result;
}

export async function createManualCode(
  orgId: string,
  input: { lockId: string; name: string; startsAt: string; endsAt: string; code?: string },
): Promise<AccessCode> {
  const store = getLockStore();
  const lock = await store.getLock(orgId, input.lockId);
  if (!lock) throw new LockError("Fant ikke låsen", 404);
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (isNaN(+startsAt) || isNaN(+endsAt) || endsAt <= startsAt) throw new LockError("Sluttid må være etter starttid");
  if (endsAt <= new Date()) throw new LockError("Sluttid må være fram i tid");
  const name = input.name.trim().slice(0, 20) || "Manuell kode";
  let code: string | null = null;
  if (!lock.offlineCodes) {
    const taken = await takenCodes(orgId, lock.id);
    if (input.code) {
      if (!isValidCode(input.code, lock.rules)) throw new LockError(codeRuleText(lock));
      if (taken.includes(input.code)) throw new LockError("Koden er allerede i bruk på denne låsen");
      code = input.code;
    } else code = generateCode(lock.rules, taken);
  }
  const now = new Date().toISOString();
  const row: AccessCode = {
    id: randomUUID(),
    organizationId: orgId,
    lockId: lock.id,
    bookingId: null,
    taskId: null,
    kind: "manual",
    name,
    code: code ?? "",
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    status: "pending",
    externalId: null,
    error: null,
    sentAt: null,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const res = await providerFor(lock).createCode(lock.externalId, { code, name, startsAt, endsAt });
    return store.saveCode({ ...row, code: res.code || row.code, externalId: res.externalId, status: res.status });
  } catch (e) {
    await store.saveCode({ ...row, status: "failed", error: errorText(e) });
    throw new LockError(`Låsen avviste koden: ${errorText(e)}`, 502);
  }
}

export function codeRuleText(lock: Pick<SmartLock, "rules">): string {
  const r = lock.rules;
  const parts = [`${r.length} sifre`];
  if (!r.allowZero) parts.push("uten 0");
  if (r.forbiddenPrefixes.length) parts.push(`kan ikke starte med ${r.forbiddenPrefixes.join(" eller ")}`);
  return `Koden må ha ${parts.join(", ")}.`;
}

export async function revokeCode(orgId: string, codeId: string): Promise<AccessCode> {
  const store = getLockStore();
  const code = await store.getCode(orgId, codeId);
  if (!code) throw new LockError("Fant ikke koden", 404);
  const lock = await store.getLock(orgId, code.lockId);
  try {
    if (lock && code.externalId) await providerFor(lock).deleteCode(lock.externalId, code.externalId);
  } catch (e) {
    throw new LockError(`Kunne ikke fjerne koden fra låsen: ${errorText(e)}`, 502);
  }
  return store.saveCode({ ...code, status: "removed", error: null });
}

/** Henter låser fra leverandøren og legger nye til (eksisterende oppdateres med batteri/online). */
export async function importLocks(orgId: string, providerId: LockProviderId): Promise<{ added: number; updated: number }> {
  const provider = LOCK_PROVIDERS[providerId];
  if (!provider.configured()) throw new LockError(`${providerId} er ikke satt opp på serveren`, 503);
  const store = getLockStore();
  const existing = await store.listLocks(orgId);
  let added = 0;
  let updated = 0;
  for (const ext of await provider.listLocks()) {
    const match = existing.find((l) => l.provider === providerId && l.externalId === ext.externalId);
    if (match) {
      await store.saveLock({ ...match, name: ext.name, online: ext.online, battery: ext.battery, offlineCodes: ext.offlineCodes });
      updated++;
    } else {
      await store.saveLock({
        id: randomUUID(),
        organizationId: orgId,
        propertyId: null,
        provider: providerId,
        brand: ext.brand,
        name: ext.name,
        externalId: ext.externalId,
        online: ext.online,
        battery: ext.battery,
        offlineCodes: ext.offlineCodes,
        rules: RULES_BY_BRAND[ext.brand],
        createdAt: new Date().toISOString(),
      });
      added++;
    }
  }
  return { added, updated };
}

export async function assignLock(orgId: string, lockId: string, propertyId: string | null) {
  const store = getLockStore();
  const lock = await store.getLock(orgId, lockId);
  if (!lock) throw new LockError("Fant ikke låsen", 404);
  if (propertyId && !(await source.getProperty(orgId, propertyId))) throw new LockError("Fant ikke eiendommen", 404);
  return store.saveLock({ ...lock, propertyId });
}

export async function updateLockSettings(orgId: string, patch: Partial<Omit<LockSettings, "organizationId">>) {
  const store = getLockStore();
  const cur = await store.getSettings(orgId);
  const next: LockSettings = { ...cur, ...patch, organizationId: orgId };
  next.horizonDays = Math.min(60, Math.max(1, Math.round(next.horizonDays)));
  next.earlyMinutes = Math.min(240, Math.max(0, Math.round(next.earlyMinutes)));
  next.lateMinutes = Math.min(240, Math.max(0, Math.round(next.lateMinutes)));
  return store.saveSettings(next);
}

/**
 * Dørkoden til gjesten, for meldingsmalen {dørkode}. Lager koden med en gang hvis den mangler
 * (f.eks. sen booking), og markerer den som sendt når `markSent` er satt.
 */
export async function doorCodeForBooking(orgId: string, bookingId: string, opts: { markSent?: boolean } = {}) {
  const store = getLockStore();
  let codes = (await store.listCodes(orgId, { bookingId })).filter((c) => c.kind === "guest" && ["setting", "active", "pending"].includes(c.status));
  if (codes.length === 0) {
    await syncLockCodes(orgId);
    codes = (await store.listCodes(orgId, { bookingId })).filter((c) => c.kind === "guest" && ["setting", "active", "pending"].includes(c.status));
  }
  if (opts.markSent) for (const c of codes) await store.saveCode({ ...c, sentAt: new Date().toISOString() });
  const locks = await store.listLocks(orgId);
  return codes.map((c) => ({ code: c.code, lock: locks.find((l) => l.id === c.lockId)?.name ?? "Lås", startsAt: c.startsAt, endsAt: c.endsAt }));
}

/** Renholderens kode for en booking (vises i renholder-appen). */
export async function cleanerCodeForBooking(orgId: string, bookingId: string) {
  const store = getLockStore();
  const codes = (await store.listCodes(orgId, { bookingId })).filter((c) => c.kind === "cleaner" && ["setting", "active", "pending"].includes(c.status));
  const locks = await store.listLocks(orgId);
  return codes.map((c) => ({ code: c.code, lock: locks.find((l) => l.id === c.lockId)?.name ?? "Lås", startsAt: c.startsAt, endsAt: c.endsAt }));
}

export interface LockOverview {
  locks: SmartLock[];
  codes: AccessCode[];
  settings: LockSettings;
  providers: { id: LockProviderId; configured: boolean }[];
}

export async function lockOverview(orgId: string): Promise<LockOverview> {
  const store = getLockStore();
  // Første visning: sørg for at kommende bookinger har koder.
  const settings = await store.getSettings(orgId);
  if (settings.autoCodes) await syncLockCodes(orgId);
  const [locks, codes] = await Promise.all([store.listLocks(orgId), store.listCodes(orgId)]);
  return {
    locks,
    codes,
    settings,
    providers: (["seam", "nuki"] as const).map((id) => ({ id, configured: LOCK_PROVIDERS[id].configured() })),
  };
}
