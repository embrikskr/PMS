/**
 * Lagring for innsjekk-krav og status per booking. Speiler tabellene i
 * supabase/migrations/20261217000000_guest_checkin.sql. Supabase med service-rollen når det er
 * satt opp (alle spørringer filtrerer på organisasjon eller et token som ikke kan gjettes),
 * ellers i minnet.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceStoreMode } from "@/lib/payments/persistence";
import type { CheckinRequirements, ContractVersion, GuestCheckin } from "./types";

export interface CheckinStore {
  listRequirements(orgId: string): Promise<CheckinRequirements[]>;
  saveRequirements(r: CheckinRequirements): Promise<CheckinRequirements>;
  deleteRequirements(orgId: string, propertyId: string): Promise<void>;
  saveContractVersion(v: ContractVersion): Promise<void>;
  getContractVersion(orgId: string, propertyId: string | null, version: number): Promise<ContractVersion | null>;
  byBooking(orgId: string, bookingId: string): Promise<GuestCheckin | null>;
  byToken(token: string): Promise<GuestCheckin | null>;
  bySession(sessionId: string): Promise<GuestCheckin | null>;
  list(orgId: string): Promise<GuestCheckin[]>;
  /** Verifiserte/feilede sjekker der bildene ikke er slettet hos Stripe ennå. */
  listUnredacted(): Promise<GuestCheckin[]>;
  save(c: GuestCheckin): Promise<GuestCheckin>;
}

class MemoryCheckinStore implements CheckinStore {
  reqs = new Map<string, CheckinRequirements>();
  versions: ContractVersion[] = [];
  rows = new Map<string, GuestCheckin>();
  private key = (orgId: string, propertyId: string | null) => `${orgId}:${propertyId ?? "*"}`;

  async listRequirements(orgId: string) {
    return [...this.reqs.values()].filter((r) => r.organizationId === orgId);
  }
  async saveRequirements(r: CheckinRequirements) {
    this.reqs.set(this.key(r.organizationId, r.propertyId), r);
    return r;
  }
  async deleteRequirements(orgId: string, propertyId: string) {
    this.reqs.delete(this.key(orgId, propertyId));
  }
  async saveContractVersion(v: ContractVersion) {
    this.versions.push(v);
  }
  async getContractVersion(orgId: string, propertyId: string | null, version: number) {
    return this.versions.find((v) => v.organizationId === orgId && v.propertyId === propertyId && v.version === version) ?? null;
  }
  async byBooking(orgId: string, bookingId: string) {
    return [...this.rows.values()].find((c) => c.organizationId === orgId && c.bookingId === bookingId) ?? null;
  }
  async byToken(token: string) {
    return [...this.rows.values()].find((c) => c.token === token) ?? null;
  }
  async bySession(sessionId: string) {
    return [...this.rows.values()].find((c) => c.idSessionId === sessionId) ?? null;
  }
  async list(orgId: string) {
    return [...this.rows.values()].filter((c) => c.organizationId === orgId);
  }
  async listUnredacted() {
    return [...this.rows.values()].filter((c) => c.idSessionId && !c.idRedactedAt);
  }
  async save(c: GuestCheckin) {
    const row = { ...c, updatedAt: new Date().toISOString() };
    this.rows.set(c.id, row);
    return row;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function fail(what: string, error: { message: string } | null) {
  if (error) throw new Error(`Database (${what}): ${error.message}`);
}

const toReq = (r: Row): CheckinRequirements => ({
  organizationId: r.organization_id,
  propertyId: r.property_id,
  requireId: r.require_id,
  requireContract: r.require_contract,
  contractText: r.contract_text ?? "",
  contractVersion: r.contract_version ?? 0,
  updatedAt: r.updated_at,
});

const toCheckin = (r: Row): GuestCheckin => ({
  id: r.id,
  organizationId: r.organization_id,
  bookingId: r.booking_id,
  propertyId: r.property_id,
  token: r.token,
  idStatus: r.id_status,
  idProvider: r.id_provider,
  idSessionId: r.id_session_id,
  idNameMatches: r.id_name_matches,
  idError: r.id_error,
  idVerifiedAt: r.id_verified_at,
  idRedactedAt: r.id_redacted_at,
  idNote: r.id_note,
  contractVersion: r.contract_version,
  contractSha256: r.contract_sha256,
  contractSignedName: r.contract_signed_name,
  contractAcceptedAt: r.contract_accepted_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  expiresAt: r.expires_at,
});

class SupabaseCheckinStore implements CheckinStore {
  private client: Db | null = null;
  private async db(): Promise<Db> {
    if (!this.client) {
      const { createAdminClient } = await import("@/lib/supabase/server");
      this.client = createAdminClient() as unknown as Db;
    }
    return this.client;
  }

  async listRequirements(orgId: string) {
    const { data, error } = await (await this.db()).from("checkin_requirements").select("*").eq("organization_id", orgId);
    fail("checkin_requirements", error);
    return (data ?? []).map(toReq);
  }
  async saveRequirements(r: CheckinRequirements) {
    const db = await this.db();
    const row = {
      organization_id: r.organizationId,
      property_id: r.propertyId,
      require_id: r.requireId,
      require_contract: r.requireContract,
      contract_text: r.contractText,
      contract_version: r.contractVersion,
    };
    // Delvise unike indekser (standard vs. eiendom) kan ikke brukes i upsert: finn raden først.
    let q = db.from("checkin_requirements").select("id").eq("organization_id", r.organizationId);
    q = r.propertyId ? q.eq("property_id", r.propertyId) : q.is("property_id", null);
    const { data: existing, error: e1 } = await q.maybeSingle();
    fail("checkin_requirements", e1);
    const { error } = existing
      ? await db.from("checkin_requirements").update(row).eq("id", existing.id)
      : await db.from("checkin_requirements").insert(row);
    fail("checkin_requirements", error);
    return r;
  }
  async deleteRequirements(orgId: string, propertyId: string) {
    const { error } = await (await this.db()).from("checkin_requirements").delete().eq("organization_id", orgId).eq("property_id", propertyId);
    fail("checkin_requirements", error);
  }
  async saveContractVersion(v: ContractVersion) {
    const { error } = await (await this.db())
      .from("checkin_contract_versions")
      .insert({ organization_id: v.organizationId, property_id: v.propertyId, version: v.version, body: v.body, sha256: v.sha256 });
    fail("checkin_contract_versions", error);
  }
  async getContractVersion(orgId: string, propertyId: string | null, version: number) {
    let q = (await this.db()).from("checkin_contract_versions").select("*").eq("organization_id", orgId).eq("version", version);
    q = propertyId ? q.eq("property_id", propertyId) : q.is("property_id", null);
    const { data, error } = await q.maybeSingle();
    fail("checkin_contract_versions", error);
    return data ? { organizationId: data.organization_id, propertyId: data.property_id, version: data.version, body: data.body, sha256: data.sha256, createdAt: data.created_at } : null;
  }
  async byBooking(orgId: string, bookingId: string) {
    const { data, error } = await (await this.db()).from("guest_checkins").select("*").eq("organization_id", orgId).eq("booking_id", bookingId).maybeSingle();
    fail("guest_checkins", error);
    return data ? toCheckin(data) : null;
  }
  async byToken(token: string) {
    const { data, error } = await (await this.db()).from("guest_checkins").select("*").eq("token", token).maybeSingle();
    fail("guest_checkins", error);
    return data ? toCheckin(data) : null;
  }
  async bySession(sessionId: string) {
    const { data, error } = await (await this.db()).from("guest_checkins").select("*").eq("id_session_id", sessionId).maybeSingle();
    fail("guest_checkins", error);
    return data ? toCheckin(data) : null;
  }
  async list(orgId: string) {
    const { data, error } = await (await this.db()).from("guest_checkins").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(500);
    fail("guest_checkins", error);
    return (data ?? []).map(toCheckin);
  }
  async listUnredacted() {
    const { data, error } = await (await this.db()).from("guest_checkins").select("*").not("id_session_id", "is", null).is("id_redacted_at", null).limit(500);
    fail("guest_checkins", error);
    return (data ?? []).map(toCheckin);
  }
  async save(c: GuestCheckin) {
    const row = {
      id: c.id,
      organization_id: c.organizationId,
      booking_id: c.bookingId,
      property_id: c.propertyId,
      token: c.token,
      id_status: c.idStatus,
      id_provider: c.idProvider,
      id_session_id: c.idSessionId,
      id_name_matches: c.idNameMatches,
      id_error: c.idError,
      id_verified_at: c.idVerifiedAt,
      id_redacted_at: c.idRedactedAt,
      id_note: c.idNote,
      contract_version: c.contractVersion,
      contract_sha256: c.contractSha256,
      contract_signed_name: c.contractSignedName,
      contract_accepted_at: c.contractAcceptedAt,
      expires_at: c.expiresAt,
    };
    const { data, error } = await (await this.db()).from("guest_checkins").upsert(row, { onConflict: "id" }).select("*").single();
    fail("guest_checkins", error);
    return toCheckin(data);
  }
}

const g = globalThis as unknown as { __checkinStore?: CheckinStore };
export function getCheckinStore(): CheckinStore {
  return (g.__checkinStore ??= serviceStoreMode("booking", "Innsjekk") === "live" ? new SupabaseCheckinStore() : new MemoryCheckinStore());
}
export function resetCheckinStore() {
  g.__checkinStore = undefined;
}
