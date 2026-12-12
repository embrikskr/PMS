/**
 * Lagring for verifiseringer. Speiler tabellene guest_verifications og id_settings i
 * supabase/migrations/20261212140000_ops.sql. I minnet til datalaget er koblet inn.
 */
import type { GuestVerification, IdSettings } from "./types";

export interface IdentityStore {
  get(id: string): Promise<GuestVerification | null>;
  byToken(token: string): Promise<GuestVerification | null>;
  byState(state: string): Promise<GuestVerification | null>;
  list(orgId: string): Promise<GuestVerification[]>;
  save(v: GuestVerification): Promise<GuestVerification>;
  getSettings(orgId: string): Promise<IdSettings>;
  saveSettings(s: IdSettings): Promise<IdSettings>;
}

class MemoryIdentityStore implements IdentityStore {
  rows = new Map<string, GuestVerification>();
  settings = new Map<string, IdSettings>();
  async get(id: string) {
    return this.rows.get(id) ?? null;
  }
  async byToken(token: string) {
    return [...this.rows.values()].find((v) => v.token === token) ?? null;
  }
  async byState(state: string) {
    return [...this.rows.values()].find((v) => v.pending?.state === state) ?? null;
  }
  async list(orgId: string) {
    return [...this.rows.values()].filter((v) => v.organizationId === orgId);
  }
  async save(v: GuestVerification) {
    this.rows.set(v.id, v);
    return v;
  }
  async getSettings(orgId: string) {
    return this.settings.get(orgId) ?? { organizationId: orgId, requireBeforeCode: false, minAge: 0 };
  }
  async saveSettings(s: IdSettings) {
    this.settings.set(s.organizationId, s);
    return s;
  }
}

const g = globalThis as unknown as { __fjordlyIdentityStore?: MemoryIdentityStore };
export function getIdentityStore(): IdentityStore {
  return (g.__fjordlyIdentityStore ??= new MemoryIdentityStore());
}
export function resetIdentityStore() {
  g.__fjordlyIdentityStore = undefined;
}
