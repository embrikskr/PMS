/**
 * Vertens side av renholdet (brukes av /app/oppgaver): vaskerliste og lenker, fast vasker og sats
 * per eiendom, vaskerapporter med bilder («bevis på vask»), avvik og utbetalingsoversikt.
 * Alle funksjoner tar organisasjonen som er sjekket av kalleren (innlogging).
 */
import type { ChecklistItem } from "@/lib/app/types";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import * as source from "@/lib/ops/source";
import { isoDay } from "@/lib/ops/time";
import { isStaffLang, st, type StaffLang } from "./i18n";
import { computePayouts, payoutsCsv, type PayoutCsvLabels, type PayoutRow } from "./payouts";
import { createIssueTask, syncIssues, UNASSIGNED } from "./routines";
import { minutesBetween, revokeStaffToken, rotateStaffToken, StaffError } from "./service";
import { getStaffStore, newId, type Cleaner, type IssueSeverity, type PropertyCleaning, type TaskIssue } from "./store";

// ---------------------------------------------------------------------------
// Vaskere
// ---------------------------------------------------------------------------

/** Det dashbordet får se om en vasker. Hash av lenken sendes aldri til nettleseren. */
export interface HostCleaner {
  id: string;
  name: string;
  email: string;
  phone: string;
  language: StaffLang;
  active: boolean;
  notify: boolean;
  hasLink: boolean;
  linkCreatedAt: string | null;
  linkLastUsedAt: string | null;
  hourlyRate: number | null;
}

const toHost = (c: Cleaner): HostCleaner => ({
  id: c.id,
  name: c.name,
  email: c.email,
  phone: c.phone,
  language: c.language,
  active: c.active,
  notify: c.notify,
  hasLink: Boolean(c.tokenHash),
  linkCreatedAt: c.tokenCreatedAt,
  linkLastUsedAt: c.tokenLastUsedAt,
  hourlyRate: c.hourlyRate,
});

export interface HostPropertySetup {
  propertyId: string;
  name: string;
  cleanerId: string | null;
  ratePerClean: number | null;
  cleanerNote: string;
  doorCode: string;
}

export async function cleanerAdmin(orgId: string): Promise<{ cleaners: HostCleaner[]; properties: HostPropertySetup[] }> {
  const store = getStaffStore();
  const [cleaners, setup, properties] = await Promise.all([store.listCleaners(orgId), store.listPropertyCleaning(orgId), source.listProperties(orgId)]);
  return {
    cleaners: cleaners.map(toHost),
    properties: properties.map((p) => {
      const s = setup.find((x) => x.propertyId === p.id);
      return { propertyId: p.id, name: p.nickname || p.name, cleanerId: s?.cleanerId ?? null, ratePerClean: s?.ratePerClean ?? null, cleanerNote: s?.cleanerNote ?? "", doorCode: s?.doorCode ?? "" };
    }),
  };
}

export interface CleanerInput {
  id?: string;
  name: string;
  email?: string;
  phone?: string;
  language?: string;
  active?: boolean;
  notify?: boolean;
  hourlyRate?: number | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveCleaner(orgId: string, input: CleanerInput): Promise<HostCleaner> {
  const store = getStaffStore();
  const name = String(input.name ?? "").trim().slice(0, 80);
  if (!name) throw new StaffError("Vaskeren må ha et navn");
  if (name === "Ikke tildelt") throw new StaffError("Velg et annet navn");
  const email = String(input.email ?? "").trim().toLowerCase();
  if (email && !EMAIL.test(email)) throw new StaffError("E-postadressen ser ikke riktig ut");
  const rate = input.hourlyRate == null || (input.hourlyRate as unknown) === "" ? null : Number(input.hourlyRate);
  if (rate !== null && !(rate >= 0 && rate < 100000)) throw new StaffError("Ugyldig timesats");
  const prev = input.id ? await store.getCleaner(orgId, input.id) : null;
  if (input.id && !prev) throw new StaffError("Fant ikke vaskeren", 404);
  const next: Cleaner = {
    id: prev?.id ?? newId(),
    organizationId: orgId,
    name,
    email,
    phone: String(input.phone ?? "").trim().slice(0, 40),
    language: isStaffLang(input.language) ? input.language : (prev?.language ?? "nb"),
    active: input.active ?? prev?.active ?? true,
    notify: input.notify ?? prev?.notify ?? true,
    tokenHash: prev?.tokenHash ?? null,
    tokenCreatedAt: prev?.tokenCreatedAt ?? null,
    tokenLastUsedAt: prev?.tokenLastUsedAt ?? null,
    hourlyRate: rate,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
  };
  let saved: Cleaner;
  try {
    saved = await store.saveCleaner(next);
  } catch (e) {
    throw new StaffError((e as Error).message);
  }
  // Oppgaver peker på vaskeren med navn: følg med når navnet endres.
  if (prev && prev.name !== name) {
    for (const t of await source.listTasks(orgId)) if (t.assignee === prev.name) await source.updateTask(orgId, t.id, { assignee: name });
  }
  return toHost(saved);
}

export async function removeCleaner(orgId: string, cleanerId: string) {
  await getStaffStore().deleteCleaner(orgId, cleanerId);
  return { ok: true };
}

/** Ny lenke. Returneres én gang, så verten kan kopiere den. Den gamle slutter å virke. */
export async function newCleanerLink(orgId: string, cleanerId: string) {
  const { cleaner, link } = await rotateStaffToken(orgId, cleanerId);
  return { cleaner: toHost(cleaner), link };
}

export async function revokeCleanerLink(orgId: string, cleanerId: string) {
  return toHost(await revokeStaffToken(orgId, cleanerId));
}

/** Lager ny lenke og sender den til vaskeren på e-post, på vaskerens språk. */
export async function emailCleanerLink(orgId: string, cleanerId: string) {
  const store = getStaffStore();
  const c = await store.getCleaner(orgId, cleanerId);
  if (!c) throw new StaffError("Fant ikke vaskeren", 404);
  if (!c.email) throw new StaffError("Vaskeren har ingen e-postadresse");
  const before = { tokenHash: c.tokenHash, tokenCreatedAt: c.tokenCreatedAt, tokenLastUsedAt: c.tokenLastUsedAt };
  const { cleaner, link } = await rotateStaffToken(orgId, cleanerId);
  const lang = c.language;
  const hello = st(lang, "mailHello", { name: c.name.split(" ")[0] });
  const body = st(lang, "mailLinkBody");
  const res = await sendEmail({
    to: c.email,
    subject: st(lang, "mailLinkSubject"),
    text: `${hello}\n\n${body}\n\n${link}`,
    html: emailLayout(
      `<p>${escapeHtml(hello)}</p><p>${escapeHtml(body)}</p><p><a href="${link}" style="display:inline-block;background:#1d3f6e;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">${escapeHtml(st(lang, "mailOpen"))}</a></p>`,
      { title: st(lang, "mailLinkSubject") },
    ),
    tag: "cleaner-notify",
  });
  if (!res.ok) {
    // E-posten gikk ikke ut: behold den gamle lenken.
    await store.saveCleaner({ ...cleaner, ...before });
    throw new StaffError(`Kunne ikke sende e-post: ${res.error ?? "ukjent feil"}`, 502);
  }
  return { cleaner: toHost(cleaner), demo: Boolean(res.demo) };
}

export async function savePropertyCleaning(orgId: string, propertyId: string, patch: Partial<Omit<PropertyCleaning, "organizationId" | "propertyId">>) {
  const store = getStaffStore();
  if (!(await source.getProperty(orgId, propertyId))) throw new StaffError("Fant ikke eiendommen", 404);
  const cur = (await store.listPropertyCleaning(orgId)).find((x) => x.propertyId === propertyId) ?? { organizationId: orgId, propertyId, cleanerId: null, ratePerClean: null, cleanerNote: "", doorCode: "" };
  const next: PropertyCleaning = { ...cur };
  if (patch.cleanerId !== undefined) {
    if (patch.cleanerId && !(await store.getCleaner(orgId, patch.cleanerId))) throw new StaffError("Fant ikke vaskeren", 404);
    next.cleanerId = patch.cleanerId || null;
  }
  if (patch.ratePerClean !== undefined) {
    const r = patch.ratePerClean === null || (patch.ratePerClean as unknown) === "" ? null : Number(patch.ratePerClean);
    if (r !== null && !(r >= 0 && r < 1_000_000)) throw new StaffError("Ugyldig sats");
    next.ratePerClean = r;
  }
  if (patch.cleanerNote !== undefined) next.cleanerNote = String(patch.cleanerNote).slice(0, 2000);
  if (patch.doorCode !== undefined) next.doorCode = String(patch.doorCode).trim().slice(0, 20);
  return store.savePropertyCleaning(next);
}

// ---------------------------------------------------------------------------
// Avvik
// ---------------------------------------------------------------------------

export interface HostIssue {
  id: string;
  text: string;
  severity: IssueSeverity;
  status: TaskIssue["status"];
  reportedBy: string;
  createdAt: string;
  resolvedAt: string | null;
  taskId: string | null;
  propertyId: string | null;
  propertyName: string;
  bookingId: string | null;
  followupTaskId: string | null;
  /** Oppgaven avviket ble til: status, ansvarlig og frist. */
  followup: { status: "todo" | "doing" | "done"; assignee: string; due: string } | null;
  photos: { id: string; url: string }[];
}

async function decorateIssues(orgId: string, issues: TaskIssue[], withPhotos: boolean): Promise<HostIssue[]> {
  if (issues.length === 0) return [];
  const store = getStaffStore();
  const [properties, tasks] = await Promise.all([source.listProperties(orgId), source.listTasks(orgId)]);
  const photos = withPhotos ? (await store.listPhotos(orgId)).filter((p) => p.issueId && issues.some((i) => i.id === p.issueId)) : [];
  const urls = await store.photoUrls(photos);
  return issues.map((i) => {
    const p = properties.find((x) => x.id === i.propertyId);
    return {
      id: i.id,
      text: i.text,
      severity: i.severity,
      status: i.status,
      reportedBy: i.reportedBy,
      createdAt: i.createdAt,
      resolvedAt: i.resolvedAt,
      taskId: i.taskId,
      propertyId: i.propertyId,
      propertyName: p ? p.nickname || p.name : "",
      bookingId: i.bookingId,
      followupTaskId: i.followupTaskId,
      followup: (() => {
        const t = i.followupTaskId ? tasks.find((x) => x.id === i.followupTaskId) : null;
        return t ? { status: t.status, assignee: t.assignee, due: isoDay(t.due) } : null;
      })(),
      photos: photos.filter((ph) => ph.issueId === i.id).map((ph) => ({ id: ph.id, url: urls.get(ph.id) ?? "" })).filter((ph) => ph.url),
    };
  });
}

/** Åpne avvik, nyeste først, de som haster øverst. For oversikten i dashbordet (uten bilder). */
export async function listOpenIssues(orgId: string): Promise<HostIssue[]> {
  await syncIssues(orgId);
  const issues = await getStaffStore().listIssues(orgId, { status: "open" });
  const rank = { høy: 0, normal: 1, lav: 2 };
  return (await decorateIssues(orgId, issues, false)).sort((a, b) => rank[a.severity] - rank[b.severity] || b.createdAt.localeCompare(a.createdAt));
}

/** Alle avvik med bilder, for avvikslisten. */
export async function listIssues(orgId: string): Promise<HostIssue[]> {
  await syncIssues(orgId);
  return decorateIssues(orgId, await getStaffStore().listIssues(orgId), true);
}

export async function setIssueResolved(orgId: string, issueId: string, resolved: boolean) {
  const store = getStaffStore();
  const i = await store.getIssue(orgId, issueId);
  if (!i) throw new StaffError("Fant ikke avviket", 404);
  await store.saveIssue({ ...i, status: resolved ? "resolved" : "open", resolvedAt: resolved ? new Date().toISOString() : null });
  // Oppgaven følger avviket, så de ikke kommer ut av takt.
  const t = i.followupTaskId ? await source.getTask(orgId, i.followupTaskId) : null;
  if (t && resolved && t.status !== "done") await source.updateTask(orgId, t.id, { status: "done" });
  if (t && !resolved && t.status === "done") await source.updateTask(orgId, t.id, { status: "todo" });
  return { ok: true };
}

/** Endrer ansvarlig, frist eller status på oppgaven et avvik er blitt til. */
export async function updateIssueTask(orgId: string, issueId: string, patch: { assignee?: string; due?: string; status?: "todo" | "doing" | "done" }) {
  const i = await getStaffStore().getIssue(orgId, issueId);
  if (!i) throw new StaffError("Fant ikke avviket", 404);
  if (!i.followupTaskId) throw new StaffError("Avviket har ingen oppgave");
  const next: source.TaskPatch = {};
  if (patch.assignee !== undefined) next.assignee = String(patch.assignee).trim().slice(0, 80) || UNASSIGNED;
  if (patch.due !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(patch.due)) throw new StaffError("Ugyldig dato");
    const [y, m, d] = patch.due.split("-").map(Number);
    next.due = new Date(y, m - 1, d);
  }
  if (patch.status !== undefined) {
    if (!["todo", "doing", "done"].includes(patch.status)) throw new StaffError("Ugyldig status");
    next.status = patch.status;
  }
  await source.updateTask(orgId, i.followupTaskId, next);
  await syncIssues(orgId);
  return { ok: true };
}

/** Lager en vedlikeholdsoppgave fra avviket og kobler dem sammen. */
export async function createFollowupTask(orgId: string, issueId: string, input: { assignee?: string; due?: string } = {}) {
  const store = getStaffStore();
  const i = await store.getIssue(orgId, issueId);
  if (!i) throw new StaffError("Fant ikke avviket", 404);
  if (i.followupTaskId) throw new StaffError("Det er allerede laget en oppgave for dette avviket");
  if (!i.propertyId) throw new StaffError("Avviket er ikke knyttet til en eiendom");
  const task = await createIssueTask(orgId, i, input);
  return { taskId: task!.id };
}

// ---------------------------------------------------------------------------
// Vaskerapport («bevis på vask»)
// ---------------------------------------------------------------------------

export interface TaskProof {
  taskId: string;
  title: string;
  type: string;
  status: string;
  day: string;
  propertyId: string;
  propertyName: string;
  bookingId: string | null;
  cleanerName: string;
  startedAt: string | null;
  finishedAt: string | null;
  minutes: number | null;
  checklist: ChecklistItem[];
  photos: { id: string; url: string; at: string; by: string; issueId: string | null }[];
  issues: HostIssue[];
}

export async function taskProof(orgId: string, taskId: string): Promise<TaskProof | null> {
  const t = await source.getTask(orgId, taskId);
  if (!t) return null;
  const store = getStaffStore();
  const [p, report, photos, issues] = await Promise.all([
    t.propertyId ? source.getProperty(orgId, t.propertyId) : null,
    store.getReport(orgId, t.id),
    store.listPhotos(orgId, t.id),
    store.listIssues(orgId, { taskId: t.id }),
  ]);
  const urls = await store.photoUrls(photos);
  return {
    taskId: t.id,
    title: t.title,
    type: t.type,
    status: t.status,
    day: isoDay(t.due),
    propertyId: t.propertyId,
    propertyName: p ? p.nickname || p.name : "",
    bookingId: t.bookingId ?? null,
    cleanerName: report?.cleanerName ?? t.assignee,
    startedAt: report?.startedAt ?? null,
    finishedAt: report?.finishedAt ?? null,
    minutes: minutesBetween(report?.startedAt ?? null, report?.finishedAt ?? null),
    checklist: t.checklist,
    photos: photos.map((ph) => ({ id: ph.id, url: urls.get(ph.id) ?? "", at: ph.createdAt, by: ph.byName, issueId: ph.issueId })).filter((ph) => ph.url),
    issues: await decorateIssues(orgId, issues, false),
  };
}

/**
 * Bevis på vask for ett opphold: vaskeoppgavene knyttet til bookingen, med bilder, sjekkliste,
 * tid og avvik. Bare lesing, så den også kan brukes av eierportalen.
 */
export async function cleaningProofForBooking(orgId: string, bookingId: string): Promise<TaskProof[]> {
  const tasks = (await source.listTasks(orgId)).filter((t) => t.bookingId === bookingId && t.type === "Vask");
  const proofs = await Promise.all(tasks.map((t) => taskProof(orgId, t.id)));
  return proofs.filter((p): p is TaskProof => p !== null);
}

/** Siste ferdige vasker med rapport, for listen «Vaskerapporter». */
export async function recentProofs(orgId: string, limit = 30): Promise<{ taskId: string; title: string; day: string; propertyName: string; bookingId: string | null; cleanerName: string; minutes: number | null; photos: number; openIssues: number; finishedAt: string | null }[]> {
  const store = getStaffStore();
  const [tasks, reports, photos, issues, properties] = await Promise.all([source.listTasks(orgId), store.listReports(orgId), store.listPhotos(orgId), store.listIssues(orgId), source.listProperties(orgId)]);
  return reports
    .filter((r) => r.startedAt)
    .map((r) => {
      const t = tasks.find((x) => x.id === r.taskId);
      if (!t) return null;
      const p = properties.find((x) => x.id === t.propertyId);
      return {
        taskId: t.id,
        title: t.title,
        day: isoDay(t.due),
        propertyName: p ? p.nickname || p.name : "",
        bookingId: t.bookingId ?? null,
        cleanerName: r.cleanerName ?? t.assignee,
        minutes: minutesBetween(r.startedAt, r.finishedAt),
        photos: photos.filter((ph) => ph.taskId === t.id).length,
        openIssues: issues.filter((i) => i.taskId === t.id && i.status === "open").length,
        finishedAt: r.finishedAt,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => (b.finishedAt ?? b.day).localeCompare(a.finishedAt ?? a.day))
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Utbetaling
// ---------------------------------------------------------------------------

export async function payoutOverview(orgId: string, month: string, csv?: { labels?: PayoutCsvLabels; currency?: string }): Promise<{ month: string; rows: PayoutRow[]; csv: string }> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new StaffError("Ugyldig måned");
  const store = getStaffStore();
  const [tasks, reports, cleaners, propertyCleaning, properties] = await Promise.all([source.listTasks(orgId), store.listReports(orgId), store.listCleaners(orgId), store.listPropertyCleaning(orgId), source.listProperties(orgId)]);
  const rows = computePayouts({ month, tasks, reports, cleaners, propertyCleaning });
  const name = (id: string) => {
    const p = properties.find((x) => x.id === id);
    return p ? p.nickname || p.name : "";
  };
  return { month, rows, csv: payoutsCsv(rows, month, name, csv?.labels, csv?.currency) };
}
