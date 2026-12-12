/**
 * Lagring for låser og koder. Speiler tabellene smart_locks, lock_access_codes og lock_settings
 * i supabase/migrations/20261212140000_ops.sql. Supabase (service-rollen, alltid filtrert på
 * organisasjon) når det er satt opp, ellers i minnet med demolåser.
 */
import { randomUUID } from "node:crypto";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import { isSupabaseConfigured } from "@/lib/supabase/env";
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

// Tabellene er nyere enn de genererte typene, derfor løst typet klient.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
type Row = Record<string, unknown>;

function ok<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}
const str = (v: unknown) => (v == null ? "" : String(v));
const strOrNull = (v: unknown) => (v == null ? null : String(v));

function toLock(r: Row): SmartLock {
  const brand = str(r.brand) as SmartLock["brand"];
  const rules = (r.code_rules && typeof r.code_rules === "object" ? r.code_rules : null) as SmartLock["rules"] | null;
  return {
    id: str(r.id),
    organizationId: str(r.organization_id),
    propertyId: strOrNull(r.property_id),
    provider: str(r.provider) as SmartLock["provider"],
    brand,
    name: str(r.name),
    externalId: str(r.external_id),
    online: Boolean(r.online),
    battery: r.battery == null ? null : Number(r.battery),
    offlineCodes: Boolean(r.offline_codes),
    rules: rules ?? RULES_BY_BRAND[brand] ?? RULES_BY_BRAND.other,
    createdAt: str(r.created_at),
  };
}

function toCode(r: Row): AccessCode {
  return {
    id: str(r.id),
    organizationId: str(r.organization_id),
    lockId: str(r.lock_id),
    bookingId: strOrNull(r.booking_id),
    taskId: strOrNull(r.task_id),
    kind: str(r.kind) as AccessCode["kind"],
    name: str(r.name),
    code: str(r.code),
    startsAt: new Date(str(r.starts_at)).toISOString(),
    endsAt: new Date(str(r.ends_at)).toISOString(),
    status: str(r.status) as AccessCode["status"],
    externalId: strOrNull(r.external_id),
    error: strOrNull(r.error),
    sentAt: strOrNull(r.sent_at),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  };
}

class SupabaseLockStore implements LockStore {
  private client: Db | null = null;
  private async db(): Promise<Db> {
    if (!this.client) {
      const { createAdminClient } = await import("@/lib/supabase/server");
      this.client = createAdminClient();
    }
    return this.client;
  }

  async listLocks(orgId: string) {
    const db = await this.db();
    return (ok<Row[] | null>(await db.from("smart_locks").select("*").eq("organization_id", orgId).order("name"), "Kunne ikke hente låser") ?? []).map(toLock);
  }
  async getLock(orgId: string, id: string) {
    const db = await this.db();
    const r = ok<Row | null>(await db.from("smart_locks").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(), "Kunne ikke hente låsen");
    return r ? toLock(r) : null;
  }
  async saveLock(lock: SmartLock) {
    const db = await this.db();
    const r = ok<Row>(
      await db
        .from("smart_locks")
        .upsert({
          id: lock.id,
          organization_id: lock.organizationId,
          property_id: lock.propertyId,
          provider: lock.provider,
          brand: lock.brand,
          name: lock.name,
          external_id: lock.externalId,
          online: lock.online,
          battery: lock.battery,
          offline_codes: lock.offlineCodes,
          code_rules: lock.rules,
        })
        .select("*")
        .single(),
      "Kunne ikke lagre låsen",
    );
    return toLock(r);
  }
  async deleteLock(orgId: string, id: string) {
    const db = await this.db();
    ok(await db.from("smart_locks").delete().eq("organization_id", orgId).eq("id", id), "Kunne ikke slette låsen");
  }
  async listCodes(orgId: string, f: { bookingId?: string; lockId?: string; taskId?: string } = {}) {
    const db = await this.db();
    let q = db.from("lock_access_codes").select("*").eq("organization_id", orgId).order("starts_at").limit(5000);
    if (f.bookingId) q = q.eq("booking_id", f.bookingId);
    if (f.lockId) q = q.eq("lock_id", f.lockId);
    if (f.taskId) q = q.eq("task_id", f.taskId);
    return (ok<Row[] | null>(await q, "Kunne ikke hente koder") ?? []).map(toCode);
  }
  async getCode(orgId: string, id: string) {
    const db = await this.db();
    const r = ok<Row | null>(await db.from("lock_access_codes").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(), "Kunne ikke hente koden");
    return r ? toCode(r) : null;
  }
  async saveCode(code: AccessCode) {
    const db = await this.db();
    const r = ok<Row>(
      await db
        .from("lock_access_codes")
        .upsert({
          id: code.id,
          organization_id: code.organizationId,
          lock_id: code.lockId,
          booking_id: code.bookingId,
          task_id: code.taskId,
          kind: code.kind,
          name: code.name,
          code: code.code,
          starts_at: code.startsAt,
          ends_at: code.endsAt,
          status: code.status,
          external_id: code.externalId,
          error: code.error,
          sent_at: code.sentAt,
        })
        .select("*")
        .single(),
      "Kunne ikke lagre koden",
    );
    return toCode(r);
  }
  async getSettings(orgId: string): Promise<LockSettings> {
    const db = await this.db();
    const r = ok<Row | null>(await db.from("lock_settings").select("*").eq("organization_id", orgId).maybeSingle(), "Kunne ikke hente låsinnstillinger");
    if (!r) return { organizationId: orgId, ...DEFAULT_LOCK_SETTINGS };
    return {
      organizationId: orgId,
      autoCodes: Boolean(r.auto_codes),
      horizonDays: Number(r.horizon_days),
      earlyMinutes: Number(r.early_minutes),
      lateMinutes: Number(r.late_minutes),
      cleanerCodes: Boolean(r.cleaner_codes),
    };
  }
  async saveSettings(s: LockSettings) {
    const db = await this.db();
    ok(
      await db.from("lock_settings").upsert({
        organization_id: s.organizationId,
        auto_codes: s.autoCodes,
        horizon_days: s.horizonDays,
        early_minutes: s.earlyMinutes,
        late_minutes: s.lateMinutes,
        cleaner_codes: s.cleanerCodes,
        updated_at: new Date().toISOString(),
      }),
      "Kunne ikke lagre låsinnstillinger",
    );
    return s;
  }
}

const g = globalThis as unknown as { __fjordlyLockStore?: LockStore };
export function getLockStore(): LockStore {
  if (!g.__fjordlyLockStore) {
    if (isSupabaseConfigured) g.__fjordlyLockStore = new SupabaseLockStore();
    else {
      // Demolåser finnes bare uten database. Ekte organisasjoner ser aldri oppdiktede låser eller koder.
      const m = new MemoryLockStore();
      seed(m);
      g.__fjordlyLockStore = m;
    }
  }
  return g.__fjordlyLockStore;
}

/** Kun for tester. */
export function resetLockStore() {
  g.__fjordlyLockStore = undefined;
}
