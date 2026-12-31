/**
 * Lagring for renhold: vaskere, fast vasker og sats per eiendom, vaskerapporter (tid), bilder,
 * avvik og varslingslogg. Supabase (service-rollen, alltid filtrert på organisasjon) når det er
 * satt opp, ellers i minnet. Tabellene ligger i supabase/migrations/20261213100000_ops_persist.sql.
 */
import { createHash, randomUUID } from "node:crypto";
import * as demo from "@/lib/app/data";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { pickStaffLang, type StaffLang } from "./i18n";

export interface Cleaner {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  phone: string;
  language: StaffLang;
  active: boolean;
  /** E-postvarsler av/på. */
  notify: boolean;
  /** sha256 av lenketokenet. Selve tokenet lagres aldri. */
  tokenHash: string | null;
  tokenCreatedAt: string | null;
  tokenLastUsedAt: string | null;
  /** Kroner per time. null = betales per vask (sats på eiendommen). */
  hourlyRate: number | null;
  createdAt: string;
}

export interface PropertyCleaning {
  propertyId: string;
  organizationId: string;
  /** Fast vasker for eiendommen. */
  cleanerId: string | null;
  /** Kroner per vask. */
  ratePerClean: number | null;
  /** Vertens faste notat til vaskeren. */
  cleanerNote: string;
  /** Dørkode verten selv har lagt inn til vaskeren. */
  doorCode: string;
}

export interface TaskReport {
  taskId: string;
  organizationId: string;
  startedAt: string | null;
  finishedAt: string | null;
  cleanerId: string | null;
  cleanerName: string | null;
}

export interface TaskPhoto {
  id: string;
  organizationId: string;
  taskId: string;
  issueId: string | null;
  /** Sti i bøtta task-photos (Supabase) eller data-URL (demo). */
  path: string;
  byName: string;
  createdAt: string;
}

export type IssueSeverity = "lav" | "normal" | "høy";

export interface TaskIssue {
  id: string;
  organizationId: string;
  taskId: string | null;
  propertyId: string | null;
  bookingId: string | null;
  text: string;
  severity: IssueSeverity;
  status: "open" | "resolved";
  reportedBy: string;
  followupTaskId: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export type NotificationKind = "seen" | "new" | "changed" | "cancelled" | "digest";

export interface NotificationRow {
  organizationId: string;
  cleanerId: string;
  /** "task:<id>" eller "digest:<YYYY-MM-DD>". */
  key: string;
  kind: NotificationKind;
  /** Det vaskeren sist ble varslet om (dato for oppgaven). */
  version: string;
  dueOn: string | null;
  snapshot: { title?: string; property?: string; type?: string };
  sentAt: string | null;
}

export type CleaningMessageKind = "question" | "reminder" | "delay";
/** waiting = venter på utleier, suggested = AI-forslag venter på utleier. */
export type CleaningMessageStatus = "waiting" | "suggested" | "answered" | "sent" | "dismissed";

/** Spørsmål fra vaskeren, påminnelse til vaskeren eller varsel om forsinkelse. */
export interface CleaningMessage {
  id: string;
  organizationId: string;
  taskId: string | null;
  propertyId: string | null;
  cleanerId: string | null;
  cleanerName: string;
  kind: CleaningMessageKind;
  status: CleaningMessageStatus;
  /** Vaskerens språk. */
  language: StaffLang;
  body: string;
  bodyHost: string | null;
  suggestion: string | null;
  suggestionHost: string | null;
  reply: string | null;
  replyBy: "ai" | "host" | null;
  note: string | null;
  dedupeKey: string | null;
  createdAt: string;
  handledAt: string | null;
}

export const PHOTO_BUCKET = "task-photos";
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export interface StaffStore {
  listCleaners(orgId: string): Promise<Cleaner[]>;
  getCleaner(orgId: string, id: string): Promise<Cleaner | null>;
  findCleanerByTokenHash(hash: string): Promise<Cleaner | null>;
  saveCleaner(c: Cleaner): Promise<Cleaner>;
  deleteCleaner(orgId: string, id: string): Promise<void>;

  listPropertyCleaning(orgId: string): Promise<PropertyCleaning[]>;
  savePropertyCleaning(pc: PropertyCleaning): Promise<PropertyCleaning>;

  getReport(orgId: string, taskId: string): Promise<TaskReport | null>;
  listReports(orgId: string): Promise<TaskReport[]>;
  saveReport(r: TaskReport): Promise<TaskReport>;

  listPhotos(orgId: string, taskId?: string): Promise<TaskPhoto[]>;
  /** Lagrer bildet (opplasting til privat bøtte, eller i minnet i demo). */
  addPhoto(p: Omit<TaskPhoto, "path">, dataUrl: string): Promise<TaskPhoto>;
  /** Visnings-URL-er: signerte (1 time) fra Supabase, data-URL i demo. */
  photoUrls(photos: TaskPhoto[]): Promise<Map<string, string>>;

  listIssues(orgId: string, filter?: { status?: TaskIssue["status"]; taskId?: string }): Promise<TaskIssue[]>;
  getIssue(orgId: string, id: string): Promise<TaskIssue | null>;
  saveIssue(i: TaskIssue): Promise<TaskIssue>;

  listNotifications(orgId: string): Promise<NotificationRow[]>;
  saveNotification(n: NotificationRow): Promise<void>;
  deleteNotification(orgId: string, cleanerId: string, key: string): Promise<void>;

  /** Nyeste først. */
  listMessages(orgId: string, filter?: { taskId?: string; limit?: number }): Promise<CleaningMessage[]>;
  getMessage(orgId: string, id: string): Promise<CleaningMessage | null>;
  /** Lagrer en ny melding. false når dedupeKey er brukt før (da er den alt sendt). */
  addMessage(m: CleaningMessage): Promise<boolean>;
  /** Oppdaterer bare hvis meldingen fortsatt har en av disse statusene. null = noen andre var raskere. */
  updateMessage(orgId: string, id: string, from: CleaningMessageStatus[], patch: Partial<CleaningMessage>): Promise<CleaningMessage | null>;
  deleteMessage(orgId: string, id: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Minne (demo og tester)
// ---------------------------------------------------------------------------

/** Demo: maks så mange bilder holdes i minnet (eldste kastes). */
const MEMORY_PHOTO_LIMIT = 150;

class MemoryStaffStore implements StaffStore {
  cleaners = new Map<string, Cleaner>();
  property = new Map<string, PropertyCleaning>();
  reports = new Map<string, TaskReport>();
  photos: TaskPhoto[] = [];
  issues = new Map<string, TaskIssue>();
  notifications = new Map<string, NotificationRow>();
  messages: CleaningMessage[] = [];

  async listCleaners(orgId: string) {
    return [...this.cleaners.values()].filter((c) => c.organizationId === orgId).sort((a, b) => a.name.localeCompare(b.name, "nb"));
  }
  async getCleaner(orgId: string, id: string) {
    const c = this.cleaners.get(id);
    return c && c.organizationId === orgId ? c : null;
  }
  async findCleanerByTokenHash(hash: string) {
    return [...this.cleaners.values()].find((c) => c.tokenHash === hash) ?? null;
  }
  async saveCleaner(c: Cleaner) {
    const clash = [...this.cleaners.values()].find((x) => x.organizationId === c.organizationId && x.id !== c.id && x.name.toLowerCase() === c.name.toLowerCase());
    if (clash) throw new Error("Det finnes allerede en vasker med dette navnet");
    this.cleaners.set(c.id, { ...c });
    return c;
  }
  async deleteCleaner(orgId: string, id: string) {
    if (this.cleaners.get(id)?.organizationId !== orgId) return;
    this.cleaners.delete(id);
    for (const pc of this.property.values()) if (pc.cleanerId === id) pc.cleanerId = null;
    for (const [k, n] of this.notifications) if (n.cleanerId === id) this.notifications.delete(k);
  }

  async listPropertyCleaning(orgId: string) {
    return [...this.property.values()].filter((p) => p.organizationId === orgId);
  }
  async savePropertyCleaning(pc: PropertyCleaning) {
    this.property.set(`${pc.organizationId}:${pc.propertyId}`, { ...pc });
    return pc;
  }

  async getReport(orgId: string, taskId: string) {
    return this.reports.get(`${orgId}:${taskId}`) ?? null;
  }
  async listReports(orgId: string) {
    return [...this.reports.values()].filter((r) => r.organizationId === orgId);
  }
  async saveReport(r: TaskReport) {
    this.reports.set(`${r.organizationId}:${r.taskId}`, { ...r });
    return r;
  }

  async listPhotos(orgId: string, taskId?: string) {
    return this.photos.filter((p) => p.organizationId === orgId && (!taskId || p.taskId === taskId));
  }
  async addPhoto(p: Omit<TaskPhoto, "path">, dataUrl: string) {
    const row: TaskPhoto = { ...p, path: dataUrl };
    this.photos.push(row);
    if (this.photos.length > MEMORY_PHOTO_LIMIT) this.photos.splice(0, this.photos.length - MEMORY_PHOTO_LIMIT);
    return row;
  }
  async photoUrls(photos: TaskPhoto[]) {
    return new Map(photos.map((p) => [p.id, p.path]));
  }

  async listIssues(orgId: string, f: { status?: TaskIssue["status"]; taskId?: string } = {}) {
    return [...this.issues.values()]
      .filter((i) => i.organizationId === orgId && (!f.status || i.status === f.status) && (!f.taskId || i.taskId === f.taskId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async getIssue(orgId: string, id: string) {
    const i = this.issues.get(id);
    return i && i.organizationId === orgId ? i : null;
  }
  async saveIssue(i: TaskIssue) {
    this.issues.set(i.id, { ...i });
    return i;
  }

  async listNotifications(orgId: string) {
    return [...this.notifications.values()].filter((n) => n.organizationId === orgId);
  }
  async saveNotification(n: NotificationRow) {
    this.notifications.set(`${n.cleanerId}|${n.key}`, { ...n });
  }
  async deleteNotification(_orgId: string, cleanerId: string, key: string) {
    this.notifications.delete(`${cleanerId}|${key}`);
  }

  async listMessages(orgId: string, f: { taskId?: string; limit?: number } = {}) {
    return this.messages
      .filter((m) => m.organizationId === orgId && (!f.taskId || m.taskId === f.taskId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, f.limit ?? 200)
      .map((m) => ({ ...m }));
  }
  async getMessage(orgId: string, id: string) {
    const m = this.messages.find((x) => x.organizationId === orgId && x.id === id);
    return m ? { ...m } : null;
  }
  async addMessage(m: CleaningMessage) {
    if (m.dedupeKey && this.messages.some((x) => x.organizationId === m.organizationId && x.dedupeKey === m.dedupeKey)) return false;
    this.messages.push({ ...m });
    if (this.messages.length > 500) this.messages.shift();
    return true;
  }
  async updateMessage(orgId: string, id: string, from: CleaningMessageStatus[], patch: Partial<CleaningMessage>) {
    const m = this.messages.find((x) => x.organizationId === orgId && x.id === id && from.includes(x.status));
    return m ? { ...Object.assign(m, patch) } : null;
  }
  async deleteMessage(orgId: string, id: string) {
    this.messages = this.messages.filter((m) => m.organizationId !== orgId || m.id !== id);
  }
}

/** Token for demo-vaskerne, så «Hvem er du?»-siden kan lenke rett inn. Finnes bare i demomodus. */
export const demoCleanerToken = (cleanerId: string) => `demo-${cleanerId}`;

const DEMO_LANG: Record<string, StaffLang> = { "Sparkle Cleaning": "pl", "CleanTeam AB": "sv" };

/** Demo: eksempler på hva AI gjør for renholdet. Knyttet til dagens og gårsdagens demo-oppdrag. */
function seedMessages(store: MemoryStaffStore) {
  const jobs = demo.tasks.filter((t) => t.type === "Vask" && t.assignee && t.assignee !== "Ikke tildelt");
  const add = (i: number, minutesAgo: number, m: Pick<CleaningMessage, "kind" | "status" | "body"> & Partial<CleaningMessage>) => {
    const t = jobs[i];
    const c = t && [...store.cleaners.values()].find((x) => x.name === t.assignee);
    if (!t || !c) return;
    const createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString();
    store.messages.push({
      id: `demo-message-${store.messages.length + 1}`,
      organizationId: DEMO_ORG_ID,
      taskId: t.id,
      propertyId: t.propertyId,
      cleanerId: c.id,
      cleanerName: c.name,
      language: "nb",
      bodyHost: null,
      suggestion: null,
      suggestionHost: null,
      reply: null,
      replyBy: null,
      note: null,
      dedupeKey: null,
      createdAt,
      handledAt: null,
      ...m,
    });
  };
  add(0, 25, {
    kind: "question",
    status: "suggested",
    language: "en",
    body: "How many beds should I make for the next guests?",
    bodyHost: "Hvor mange senger skal jeg re opp til neste gjester?",
    suggestion: "Please make up beds for the number of guests shown under Next guests in the job.",
    suggestionHost: "Re opp til det antallet gjester som står under Neste gjester i oppdraget.",
  });
  add(1, 70, { kind: "reminder", status: "sent", body: "Oppdraget i dag er ikke startet ennå. Åpne det og trykk start når du begynner.", handledAt: new Date(Date.now() - 70 * 60_000).toISOString() });
  add(2, 180, { kind: "question", status: "answered", body: "Når må jeg være ferdig?", reply: "Neste gjester kan sjekke inn fra tidspunktet som står øverst i oppdraget, så vasken må være ferdig før det.", replyBy: "ai", handledAt: new Date(Date.now() - 180 * 60_000).toISOString() });
}

/** Demo: vaskerne og satsene som hører til demo-eiendommene. Aldri for ekte organisasjoner. */
function seed(store: MemoryStaffStore) {
  if (isSupabaseConfigured || process.env.FJORDLY_DEMO_DATA === "off") return;
  const names = [...new Set(demo.properties.map((p) => p.cleaner).filter(Boolean))];
  const now = new Date().toISOString();
  names.forEach((name, i) => {
    const id = `demo-cleaner-${i + 1}`;
    const member = demo.team.find((m) => m.name === name);
    store.cleaners.set(id, {
      id,
      organizationId: DEMO_ORG_ID,
      name,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@example.com`,
      phone: member?.phone ?? "",
      language: DEMO_LANG[name] ?? "nb",
      active: true,
      notify: true,
      tokenHash: hashToken(demoCleanerToken(id)),
      tokenCreatedAt: now,
      tokenLastUsedAt: null,
      hourlyRate: null,
      createdAt: now,
    });
  });
  for (const p of demo.properties) {
    const cleaner = [...store.cleaners.values()].find((c) => c.name === p.cleaner);
    store.property.set(`${DEMO_ORG_ID}:${p.id}`, {
      propertyId: p.id,
      organizationId: DEMO_ORG_ID,
      cleanerId: cleaner?.id ?? null,
      ratePerClean: Math.round((p.cleaningFee * 0.7) / 50) * 50,
      cleanerNote: "",
      doorCode: "",
    });
  }
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------

// Tabellene er nyere enn de genererte typene (src/types/database.ts), derfor løst typet klient.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
type Row = Record<string, unknown>;

const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const sn = (v: unknown) => (v == null ? null : String(v));
const nn = (v: unknown) => (v == null ? null : Number(v));

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

const toCleaner = (r: Row): Cleaner => ({
  id: s(r.id),
  organizationId: s(r.organization_id),
  name: s(r.name),
  email: s(r.email),
  phone: s(r.phone),
  language: pickStaffLang(s(r.language)),
  active: Boolean(r.active),
  notify: Boolean(r.notify),
  tokenHash: sn(r.token_hash),
  tokenCreatedAt: sn(r.token_created_at),
  tokenLastUsedAt: sn(r.token_last_used_at),
  hourlyRate: nn(r.hourly_rate),
  createdAt: s(r.created_at),
});

const toIssue = (r: Row): TaskIssue => ({
  id: s(r.id),
  organizationId: s(r.organization_id),
  taskId: sn(r.task_id),
  propertyId: sn(r.property_id),
  bookingId: sn(r.booking_id),
  text: s(r.text),
  severity: (["lav", "normal", "høy"].includes(s(r.severity)) ? s(r.severity) : "normal") as IssueSeverity,
  status: r.status === "resolved" ? "resolved" : "open",
  reportedBy: s(r.reported_by),
  followupTaskId: sn(r.followup_task_id),
  createdAt: s(r.created_at),
  resolvedAt: sn(r.resolved_at),
});

const toPhoto = (r: Row): TaskPhoto => ({
  id: s(r.id),
  organizationId: s(r.organization_id),
  taskId: s(r.task_id),
  issueId: sn(r.issue_id),
  path: s(r.path),
  byName: s(r.by_name),
  createdAt: s(r.created_at),
});

const toMessage = (r: Row): CleaningMessage => ({
  id: s(r.id),
  organizationId: s(r.organization_id),
  taskId: sn(r.task_id),
  propertyId: sn(r.property_id),
  cleanerId: sn(r.cleaner_id),
  cleanerName: s(r.cleaner_name),
  kind: s(r.kind) as CleaningMessageKind,
  status: s(r.status) as CleaningMessageStatus,
  language: pickStaffLang(s(r.language)),
  body: s(r.body),
  bodyHost: sn(r.body_host),
  suggestion: sn(r.suggestion),
  suggestionHost: sn(r.suggestion_host),
  reply: sn(r.reply),
  replyBy: r.reply_by === "ai" || r.reply_by === "host" ? r.reply_by : null,
  note: sn(r.note),
  dedupeKey: sn(r.dedupe_key),
  createdAt: s(r.created_at),
  handledAt: sn(r.handled_at),
});

const MESSAGE_COLUMN: Partial<Record<keyof CleaningMessage, string>> = {
  id: "id",
  organizationId: "organization_id",
  taskId: "task_id",
  propertyId: "property_id",
  cleanerId: "cleaner_id",
  cleanerName: "cleaner_name",
  kind: "kind",
  status: "status",
  language: "language",
  body: "body",
  bodyHost: "body_host",
  suggestion: "suggestion",
  suggestionHost: "suggestion_host",
  reply: "reply",
  replyBy: "reply_by",
  note: "note",
  dedupeKey: "dedupe_key",
  createdAt: "created_at",
  handledAt: "handled_at",
};
const messageRow = (m: Partial<CleaningMessage>): Row => Object.fromEntries(Object.entries(m).map(([k, v]) => [MESSAGE_COLUMN[k as keyof CleaningMessage]!, v]));

const toReport = (r: Row): TaskReport => ({
  taskId: s(r.task_id),
  organizationId: s(r.organization_id),
  startedAt: sn(r.started_at),
  finishedAt: sn(r.finished_at),
  cleanerId: sn(r.cleaner_id),
  cleanerName: sn(r.cleaner_name),
});

class SupabaseStaffStore implements StaffStore {
  private client: Db | null = null;

  private async db(): Promise<Db> {
    if (!this.client) {
      const { createAdminClient } = await import("@/lib/supabase/server");
      this.client = createAdminClient();
    }
    return this.client;
  }

  async listCleaners(orgId: string) {
    const db = await this.db();
    return (check<Row[] | null>(await db.from("cleaners").select("*").eq("organization_id", orgId).order("name"), "Kunne ikke hente vaskere") ?? []).map(toCleaner);
  }
  async getCleaner(orgId: string, id: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("cleaners").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(), "Kunne ikke hente vasker");
    return r ? toCleaner(r) : null;
  }
  async findCleanerByTokenHash(hash: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("cleaners").select("*").eq("token_hash", hash).maybeSingle(), "Kunne ikke slå opp lenken");
    return r ? toCleaner(r) : null;
  }
  async saveCleaner(c: Cleaner) {
    const db = await this.db();
    const res = await db
      .from("cleaners")
      .upsert({
        id: c.id,
        organization_id: c.organizationId,
        name: c.name,
        email: c.email || null,
        phone: c.phone || null,
        language: c.language,
        active: c.active,
        notify: c.notify,
        token_hash: c.tokenHash,
        token_created_at: c.tokenCreatedAt,
        token_last_used_at: c.tokenLastUsedAt,
        hourly_rate: c.hourlyRate,
      })
      .select("*")
      .single();
    if (res.error?.code === "23505") throw new Error("Det finnes allerede en vasker med dette navnet");
    return toCleaner(check<Row>(res, "Kunne ikke lagre vasker"));
  }
  async deleteCleaner(orgId: string, id: string) {
    const db = await this.db();
    check(await db.from("cleaners").delete().eq("organization_id", orgId).eq("id", id), "Kunne ikke slette vasker");
  }

  async listPropertyCleaning(orgId: string) {
    const db = await this.db();
    return (check<Row[] | null>(await db.from("property_cleaning").select("*").eq("organization_id", orgId), "Kunne ikke hente vaskeoppsett") ?? []).map((r) => ({
      propertyId: s(r.property_id),
      organizationId: s(r.organization_id),
      cleanerId: sn(r.cleaner_id),
      ratePerClean: nn(r.rate_per_clean),
      cleanerNote: s(r.cleaner_note),
      doorCode: s(r.door_code),
    }));
  }
  async savePropertyCleaning(pc: PropertyCleaning) {
    const db = await this.db();
    check(
      await db.from("property_cleaning").upsert({
        property_id: pc.propertyId,
        organization_id: pc.organizationId,
        cleaner_id: pc.cleanerId,
        rate_per_clean: pc.ratePerClean,
        cleaner_note: pc.cleanerNote,
        door_code: pc.doorCode,
        updated_at: new Date().toISOString(),
      }),
      "Kunne ikke lagre vaskeoppsett",
    );
    return pc;
  }

  async getReport(orgId: string, taskId: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("task_reports").select("*").eq("organization_id", orgId).eq("task_id", taskId).maybeSingle(), "Kunne ikke hente rapport");
    return r ? toReport(r) : null;
  }
  async listReports(orgId: string) {
    const db = await this.db();
    return (check<Row[] | null>(await db.from("task_reports").select("*").eq("organization_id", orgId).order("updated_at", { ascending: false }).limit(3000), "Kunne ikke hente rapporter") ?? []).map(toReport);
  }
  async saveReport(r: TaskReport) {
    const db = await this.db();
    check(
      await db.from("task_reports").upsert({
        task_id: r.taskId,
        organization_id: r.organizationId,
        started_at: r.startedAt,
        finished_at: r.finishedAt,
        cleaner_id: r.cleanerId,
        cleaner_name: r.cleanerName,
        updated_at: new Date().toISOString(),
      }),
      "Kunne ikke lagre rapport",
    );
    return r;
  }

  async listPhotos(orgId: string, taskId?: string) {
    const db = await this.db();
    let q = db.from("task_photos").select("*").eq("organization_id", orgId).order("created_at").limit(3000);
    if (taskId) q = q.eq("task_id", taskId);
    return (check<Row[] | null>(await q, "Kunne ikke hente bilder") ?? []).map(toPhoto);
  }
  async addPhoto(p: Omit<TaskPhoto, "path">, dataUrl: string) {
    const db = await this.db();
    const m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
    if (!m) throw new Error("Ugyldig bilde");
    const ext = m[2] === "jpeg" ? "jpg" : m[2];
    const path = `${p.organizationId}/${p.taskId}/${p.id}.${ext}`;
    const up = await db.storage.from(PHOTO_BUCKET).upload(path, Buffer.from(m[3], "base64"), { contentType: m[1], upsert: false });
    if (up.error) throw new Error(`Kunne ikke laste opp bildet: ${up.error.message}`);
    const res = await db
      .from("task_photos")
      .insert({ id: p.id, organization_id: p.organizationId, task_id: p.taskId, issue_id: p.issueId, path, by_name: p.byName, created_at: p.createdAt })
      .select("*")
      .single();
    if (res.error) {
      // Rydd opp filen hvis raden ikke kunne lagres.
      await db.storage.from(PHOTO_BUCKET).remove([path]);
      throw new Error(`Kunne ikke lagre bildet: ${res.error.message}`);
    }
    return toPhoto(res.data as Row);
  }
  async photoUrls(photos: TaskPhoto[]) {
    const out = new Map<string, string>();
    if (photos.length === 0) return out;
    const db = await this.db();
    const { data, error } = await db.storage.from(PHOTO_BUCKET).createSignedUrls(
      photos.map((p) => p.path),
      3600,
    );
    if (error) throw new Error(`Kunne ikke hente bilder: ${error.message}`);
    (data as { path: string | null; signedUrl: string | null }[]).forEach((d, i) => {
      if (d.signedUrl) out.set(photos[i].id, d.signedUrl);
    });
    return out;
  }

  async listIssues(orgId: string, f: { status?: TaskIssue["status"]; taskId?: string } = {}) {
    const db = await this.db();
    let q = db.from("task_issues").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(1000);
    if (f.status) q = q.eq("status", f.status);
    if (f.taskId) q = q.eq("task_id", f.taskId);
    return (check<Row[] | null>(await q, "Kunne ikke hente avvik") ?? []).map(toIssue);
  }
  async getIssue(orgId: string, id: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("task_issues").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(), "Kunne ikke hente avvik");
    return r ? toIssue(r) : null;
  }
  async saveIssue(i: TaskIssue) {
    const db = await this.db();
    check(
      await db.from("task_issues").upsert({
        id: i.id,
        organization_id: i.organizationId,
        task_id: i.taskId,
        property_id: i.propertyId,
        booking_id: i.bookingId,
        text: i.text,
        severity: i.severity,
        status: i.status,
        reported_by: i.reportedBy,
        followup_task_id: i.followupTaskId,
        created_at: i.createdAt,
        resolved_at: i.resolvedAt,
      }),
      "Kunne ikke lagre avvik",
    );
    return i;
  }

  async listNotifications(orgId: string) {
    const db = await this.db();
    // Bare det som fortsatt kan gi varsel: oppgaver fra i går og framover, og ferske oppsummeringer.
    const since = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
    const rows = check<Row[] | null>(await db.from("cleaner_notifications").select("*").eq("organization_id", orgId).or(`due_on.gte.${since},due_on.is.null`).limit(5000), "Kunne ikke hente varslingslogg") ?? [];
    return rows.map((r) => ({
      organizationId: s(r.organization_id),
      cleanerId: s(r.cleaner_id),
      key: s(r.key),
      kind: s(r.kind) as NotificationKind,
      version: s(r.version),
      dueOn: sn(r.due_on),
      snapshot: (r.snapshot && typeof r.snapshot === "object" ? r.snapshot : {}) as NotificationRow["snapshot"],
      sentAt: sn(r.sent_at),
    }));
  }
  async saveNotification(n: NotificationRow) {
    const db = await this.db();
    check(
      await db.from("cleaner_notifications").upsert(
        {
          organization_id: n.organizationId,
          cleaner_id: n.cleanerId,
          key: n.key,
          kind: n.kind,
          version: n.version,
          due_on: n.dueOn,
          snapshot: n.snapshot,
          sent_at: n.sentAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "cleaner_id,key" },
      ),
      "Kunne ikke lagre varslingslogg",
    );
  }
  async deleteNotification(orgId: string, cleanerId: string, key: string) {
    const db = await this.db();
    check(await db.from("cleaner_notifications").delete().eq("organization_id", orgId).eq("cleaner_id", cleanerId).eq("key", key), "Kunne ikke rydde varslingslogg");
  }

  async listMessages(orgId: string, f: { taskId?: string; limit?: number } = {}) {
    const db = await this.db();
    let q = db.from("cleaning_messages").select("*").eq("organization_id", orgId);
    if (f.taskId) q = q.eq("task_id", f.taskId);
    return (check<Row[] | null>(await q.order("created_at", { ascending: false }).limit(f.limit ?? 200), "Kunne ikke hente meldinger om renhold") ?? []).map(toMessage);
  }
  async getMessage(orgId: string, id: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("cleaning_messages").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(), "Kunne ikke hente meldingen");
    return r ? toMessage(r) : null;
  }
  async addMessage(m: CleaningMessage) {
    const db = await this.db();
    const res = await db.from("cleaning_messages").insert(messageRow(m));
    if (res.error?.code === "23505") return false;
    check(res, "Kunne ikke lagre meldingen");
    return true;
  }
  async updateMessage(orgId: string, id: string, from: CleaningMessageStatus[], patch: Partial<CleaningMessage>) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("cleaning_messages").update(messageRow(patch)).eq("organization_id", orgId).eq("id", id).in("status", from).select("*").maybeSingle(), "Kunne ikke lagre meldingen");
    return r ? toMessage(r) : null;
  }
  async deleteMessage(orgId: string, id: string) {
    const db = await this.db();
    check(await db.from("cleaning_messages").delete().eq("organization_id", orgId).eq("id", id), "Kunne ikke slette meldingen");
  }
}

const g = globalThis as unknown as { __fjordlyStaffStore?: StaffStore };

export function getStaffStore(): StaffStore {
  if (!g.__fjordlyStaffStore) {
    if (isSupabaseConfigured) g.__fjordlyStaffStore = new SupabaseStaffStore();
    else {
      const m = new MemoryStaffStore();
      seed(m);
      if (process.env.NODE_ENV !== "test") seedMessages(m);
      g.__fjordlyStaffStore = m;
    }
  }
  return g.__fjordlyStaffStore;
}

/** Kun for tester. */
export function resetStaffStore() {
  g.__fjordlyStaffStore = undefined;
}

export const newId = () => randomUUID();
