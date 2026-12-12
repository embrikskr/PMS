/**
 * Lagring for låser og koder. Grensesnittet speiler tabellene smart_locks, lock_access_codes og
 * lock_settings i supabase/migrations/20261212140000_ops.sql. I dag i minnet (demo); en
 * Supabase-implementasjon kobles inn her når datalaget er på plass.
 */
import { randomUUID } from "node:crypto";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import { RULES_BY_BRAND } from "./codes";
import { DEMO_EXTERNAL_LOCKS } from "./providers/demo";
import { DEFAULT_LOCK_SETTINGS, type AccessCode, type LockSettings, type SmartLock } from "./types";

export interface LockStore {
  listLocks(orgId: string): Promise<SmartLock[]>;
  getLock(orgId: string, id: string): Promise<SmartLock | null>;
  saveLock(lock: SmartLock): Promise<SmartLock>;
  deleteLock(orgId: string, id: string): Promise<void>;
  listCodes(orgId: string, filter?: { bookingId?: string; lockId?: string; taskId?: string }): Promise<AccessCode[]>;
  getCode(orgId: string, id: string): Promise<AccessCode | null>;
  saveCode(code: AccessCode): Promise<AccessCode>;
  getSettings(orgId: string): Promise<LockSettings>;
  saveSettings(s: LockSettings): Promise<LockSettings>;
}

class MemoryLockStore implements LockStore {
  locks = new Map<string, SmartLock>();
  codes = new Map<string, AccessCode>();
  settings = new Map<string, LockSettings>();

  async listLocks(orgId: string) {
    return [...this.locks.values()].filter((l) => l.organizationId === orgId).sort((a, b) => a.name.localeCompare(b.name, "nb"));
  }
  async getLock(orgId: string, id: string) {
    const l = this.locks.get(id);
    return l && l.organizationId === orgId ? l : null;
  }
  async saveLock(lock: SmartLock) {
    this.locks.set(lock.id, lock);
    return lock;
  }
  async deleteLock(orgId: string, id: string) {
    if (this.locks.get(id)?.organizationId === orgId) this.locks.delete(id);
  }
  async listCodes(orgId: string, f: { bookingId?: string; lockId?: string; taskId?: string } = {}) {
    return [...this.codes.values()]
      .filter((c) => c.organizationId === orgId && (!f.bookingId || c.bookingId === f.bookingId) && (!f.lockId || c.lockId === f.lockId) && (!f.taskId || c.taskId === f.taskId))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  async getCode(orgId: string, id: string) {
    const c = this.codes.get(id);
    return c && c.organizationId === orgId ? c : null;
  }
  async saveCode(code: AccessCode) {
    this.codes.set(code.id, { ...code, updatedAt: new Date().toISOString() });
    return this.codes.get(code.id)!;
  }
  async getSettings(orgId: string) {
    return this.settings.get(orgId) ?? { organizationId: orgId, ...DEFAULT_LOCK_SETTINGS };
  }
  async saveSettings(s: LockSettings) {
    this.settings.set(s.organizationId, s);
    return s;
  }
}

/** Demo: låsene er allerede koblet til eiendommene som har smartlås i demodataene. */
const DEMO_ASSIGN: Record<string, string> = {
  "demo-nuki-fjordhytta": "p1",
  "demo-igloo-bergen": "p2",
  "demo-nuki-trysil": "p4",
  "demo-yale-reine": "p5",
  "demo-nuki-tromso": "p6",
  "demo-nuki-oyer": "p7",
  "demo-glue-stockholm": "p8",
};

function seed(store: MemoryLockStore) {
  if (process.env.FJORDLY_DEMO_DATA === "off") return;
  for (const ext of DEMO_EXTERNAL_LOCKS) {
    const id = randomUUID();
    store.locks.set(id, {
      id,
      organizationId: DEMO_ORG_ID,
      propertyId: DEMO_ASSIGN[ext.externalId] ?? null,
      provider: "demo",
      brand: ext.brand,
      name: ext.name,
      externalId: ext.externalId,
      online: ext.online,
      battery: ext.battery,
      offlineCodes: ext.offlineCodes,
      rules: RULES_BY_BRAND[ext.brand],
      createdAt: new Date().toISOString(),
    });
  }
}

const g = globalThis as unknown as { __fjordlyLockStore?: MemoryLockStore };
export function getLockStore(): LockStore {
  if (!g.__fjordlyLockStore) {
    g.__fjordlyLockStore = new MemoryLockStore();
    seed(g.__fjordlyLockStore);
  }
  return g.__fjordlyLockStore;
}

/** Kun for tester. */
export function resetLockStore() {
  g.__fjordlyLockStore = undefined;
}
