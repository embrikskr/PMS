/**
 * Eget domene for vertsnettsider: krav (pending) og verifiserte domener.
 *
 * - En organisasjon har høyst ett domene om gangen.
 * - Et domene som bare er `pending` hos noen blokkerer ingen: flere kan kreve det samme,
 *   den første som beviser eierskap i DNS vinner, og de andre kravene slettes.
 * - Et allerede verifisert domene kan bare tas over av noen som beviser eierskap i DNS
 *   mens den forrige eierens TXT-post er borte (domenet har byttet eier).
 *
 * Lagring: tabellen site_domains i Supabase, ellers i minnet (demomodus).
 */
import { randomBytes } from "node:crypto";
import { normalizeDomain } from "./config";
import { domainKey, rejectDomain, type DnsVerdict, type DomainEnv, type DomainRejection } from "./domain-rules";

export type DomainStatus = "pending" | "verified";

export interface DomainClaim {
  organizationId: string;
  /** Slik verten skrev det (normalisert), f.eks. book.minhytte.no eller www.minhytte.no. */
  domain: string;
  /** Uten www, brukes til unikhet og ruting. */
  key: string;
  token: string;
  status: DomainStatus;
  createdAt: string;
  verifiedAt: string | null;
  lastCheckedAt: string | null;
  /** Pekte domenet til oss ved siste sjekk? Styrer om det brukes som hovedadresse (canonical). */
  pointsHere: boolean;
}

export interface DomainStore {
  getForOrg(orgId: string): Promise<DomainClaim | null>;
  listByKey(key: string): Promise<DomainClaim[]>;
  /** Lagrer organisasjonens krav (erstatter det forrige). false = domenet er alt verifisert hos en annen. */
  save(claim: DomainClaim): Promise<boolean>;
  remove(orgId: string): Promise<void>;
  /** Sletter andres uverifiserte krav på domenet. */
  removePendingByKey(key: string, exceptOrgId: string): Promise<void>;
}

// ---------- I minnet (demomodus og tester) ----------

export class MemoryDomainStore implements DomainStore {
  constructor(private rows: Map<string, DomainClaim> = new Map()) {}
  async getForOrg(orgId: string) {
    const r = this.rows.get(orgId);
    return r ? { ...r } : null;
  }
  async listByKey(key: string) {
    return [...this.rows.values()].filter((r) => r.key === key).map((r) => ({ ...r }));
  }
  async save(claim: DomainClaim) {
    // Samme regel som den unike indeksen i databasen: ett verifisert krav per domene.
    if (claim.status === "verified" && [...this.rows.values()].some((r) => r.key === claim.key && r.status === "verified" && r.organizationId !== claim.organizationId)) return false;
    this.rows.set(claim.organizationId, { ...claim });
    return true;
  }
  async remove(orgId: string) {
    this.rows.delete(orgId);
  }
  async removePendingByKey(key: string, exceptOrgId: string) {
    for (const [id, r] of this.rows) if (r.key === key && r.status === "pending" && id !== exceptOrgId) this.rows.delete(id);
  }
}

// ---------- Supabase ----------

interface Row {
  organization_id: string;
  domain: string;
  domain_key: string;
  token: string;
  status: DomainStatus;
  created_at: string;
  verified_at: string | null;
  last_checked_at: string | null;
  points_here: boolean;
}

const fromRow = (r: Row): DomainClaim => ({
  organizationId: r.organization_id,
  domain: r.domain,
  key: r.domain_key,
  token: r.token,
  status: r.status,
  createdAt: r.created_at,
  verifiedAt: r.verified_at,
  lastCheckedAt: r.last_checked_at,
  pointsHere: !!r.points_here,
});

/** Minimal form av Supabase-klienten for en tabell som ikke er i de genererte typene ennå. */
interface Query extends PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> {
  select(cols?: string): Query;
  eq(col: string, v: string): Query;
  neq(col: string, v: string): Query;
  upsert(row: Record<string, unknown>, opts?: { onConflict: string }): Query;
  delete(): Query;
  maybeSingle(): Query;
}
interface Db {
  from(table: string): Query;
}

export class SupabaseDomainStore implements DomainStore {
  constructor(private db: Db) {}
  private t() {
    return this.db.from("site_domains");
  }
  async getForOrg(orgId: string) {
    const { data, error } = await this.t().select("*").eq("organization_id", orgId).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? fromRow(data as Row) : null;
  }
  async listByKey(key: string) {
    const { data, error } = await this.t().select("*").eq("domain_key", key);
    if (error) throw new Error(error.message);
    return ((data as Row[] | null) ?? []).map(fromRow);
  }
  async save(c: DomainClaim) {
    const { error } = await this.t().upsert(
      { organization_id: c.organizationId, domain: c.domain, token: c.token, status: c.status, created_at: c.createdAt, verified_at: c.verifiedAt, last_checked_at: c.lastCheckedAt, points_here: c.pointsHere },
      { onConflict: "organization_id" },
    );
    if (error?.code === "23505") return false; // unik indeks: verifisert hos en annen
    if (error) throw new Error(error.message);
    return true;
  }
  async remove(orgId: string) {
    const { error } = await this.t().delete().eq("organization_id", orgId);
    if (error) throw new Error(error.message);
  }
  async removePendingByKey(key: string, exceptOrgId: string) {
    const { error } = await this.t().delete().eq("domain_key", key).eq("status", "pending").neq("organization_id", exceptOrgId);
    if (error) throw new Error(error.message);
  }
}

const g = globalThis as unknown as { __siteDomains?: Map<string, DomainClaim> };

/** Riktig lager for miljøet. Supabase-varianten bruker service_role: kall bare etter tilgangssjekk. */
export async function getDomainStore(): Promise<DomainStore> {
  const { isSupabaseConfigured } = await import("@/lib/supabase/env");
  if (!isSupabaseConfigured) return new MemoryDomainStore((g.__siteDomains ??= new Map()));
  const { createAdminClient } = await import("@/lib/supabase/server");
  return new SupabaseDomainStore(createAdminClient() as unknown as Db);
}

// ---------- Reglene ----------

export type ClaimError = DomainRejection | "taken";
export type ClaimResult = { ok: true; claim: DomainClaim } | { ok: false; error: ClaimError };

/** Organisasjonen krever et domene. Gir et nytt tilfeldig token (eller det samme om kravet finnes fra før). */
export async function claimDomain(store: DomainStore, orgId: string, input: string, env?: DomainEnv, now = new Date()): Promise<ClaimResult> {
  const rejected = rejectDomain(input, env);
  if (rejected) return { ok: false, error: rejected };
  const domain = normalizeDomain(input);
  const key = domainKey(domain);
  const mine = await store.getForOrg(orgId);
  if (mine && mine.key === key) {
    if (mine.domain === domain) return { ok: true, claim: mine };
    const next = { ...mine, domain, pointsHere: false };
    await store.save(next);
    return { ok: true, claim: next };
  }
  const claim: DomainClaim = {
    organizationId: orgId,
    domain,
    key,
    token: randomBytes(16).toString("hex"),
    status: "pending",
    createdAt: now.toISOString(),
    verifiedAt: null,
    lastCheckedAt: null,
    pointsHere: false,
  };
  await store.save(claim);
  return { ok: true, claim };
}

export type DnsCheck = (domain: string, token: string) => Promise<DnsVerdict>;

export type VerifyResult =
  | { ok: true; claim: DomainClaim; verdict: DnsVerdict; newlyVerified: boolean }
  | { ok: false; error: "none" | "taken" };

/**
 * «Sjekk nå»: slår opp DNS og gjør kravet `verified` når tokenet finnes.
 * Er domenet verifisert hos en annen, må den andres TXT-post være borte for at vi skal overta.
 */
export async function verifyDomain(store: DomainStore, orgId: string, check: DnsCheck, now = new Date()): Promise<VerifyResult> {
  const claim = await store.getForOrg(orgId);
  if (!claim) return { ok: false, error: "none" };
  const verdict = await check(claim.domain, claim.token);
  const at = now.toISOString();
  if (claim.status === "verified" || !verdict.tokenFound) {
    const next = { ...claim, lastCheckedAt: at, pointsHere: verdict.pointing === "ok" };
    await store.save(next);
    return { ok: true, claim: next, verdict, newlyVerified: false };
  }
  const holder = (await store.listByKey(claim.key)).find((c) => c.status === "verified" && c.organizationId !== orgId);
  if (holder) {
    const theirs = await check(holder.domain, holder.token);
    if (theirs.tokenFound) return { ok: false, error: "taken" };
    await store.remove(holder.organizationId);
  }
  const next: DomainClaim = { ...claim, status: "verified", verifiedAt: at, lastCheckedAt: at, pointsHere: verdict.pointing === "ok" };
  if (!(await store.save(next))) return { ok: false, error: "taken" };
  await store.removePendingByKey(claim.key, orgId);
  return { ok: true, claim: next, verdict, newlyVerified: true };
}

/** Organisasjonen som har verifisert dette vertsnavnet (med eller uten www), ellers null. */
export async function findVerifiedOrg(store: DomainStore, host: string): Promise<DomainClaim | null> {
  const key = domainKey(host);
  if (!key) return null;
  return (await store.listByKey(key)).find((c) => c.status === "verified") ?? null;
}
