/**
 * Rutiner rundt oppgavene, som i Breezeway:
 *  - sjekklistemaler per rom med «bilde påkrevd», valgt per eiendom og oppgavetype
 *  - avvik fra vaskeappen blir egen oppgave med status og ansvarlig, og avviket lukkes når oppgaven er ferdig
 *  - fast vedlikehold som gjentar seg (pipe, filter, røykvarslere) lager oppgaver selv
 * Alle funksjoner tar organisasjonen som er sjekket av kalleren (innlogging, signert lenke eller cron).
 */
import type { ChecklistItem, Task, TaskType } from "@/lib/app/types";
import * as source from "@/lib/ops/source";
import { isoDay } from "@/lib/ops/time";
import { getPlansStore, newPlanId, type ChecklistTemplate, type IntervalUnit, type MaintenancePlan, type TemplateItem } from "./plans";
import { getStaffStore, type TaskIssue } from "./store";

export const UNASSIGNED = "Ikke tildelt";

// ---------------------------------------------------------------------------
// Sjekklister
// ---------------------------------------------------------------------------

/** Malen for en eiendom og oppgavetype: en mal for akkurat denne eiendommen vinner over en felles mal. */
export function pickTemplate(templates: ChecklistTemplate[], propertyId: string, type: TaskType): ChecklistTemplate | null {
  const ofType = templates.filter((t) => t.taskType === type && t.rooms.some((r) => r.items.length > 0));
  const newest = (list: ChecklistTemplate[]) => [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
  return newest(ofType.filter((t) => t.propertyIds.includes(propertyId))) ?? newest(ofType.filter((t) => t.propertyIds.length === 0));
}

export function checklistFromTemplate(t: ChecklistTemplate): ChecklistItem[] {
  return t.rooms.flatMap((room) => room.items.filter((i) => i.label.trim()).map((i) => ({ label: i.label.trim(), done: false, room: room.name.trim() || undefined, ...(i.photo ? { photo: true } : {}) })));
}

/**
 * Malen kan legges på når oppgaven ikke er rørt: ikke ferdig, ingen punkter krysset av eller med bilder,
 * ikke allerede fra en mal, og enten laget av systemet (standardlisten) eller uten sjekkliste.
 * En sjekkliste verten har skrevet selv blir aldri overskrevet.
 */
export function canApplyTemplate(task: Task): boolean {
  if (task.status === "done") return false;
  if (task.checklist.some((c) => c.done || c.room || c.photoIds?.length)) return false;
  return Boolean(task.autoCreated) || task.checklist.length === 0;
}

/** Legger riktig mal på oppgaven hvis den kan. Returnerer oppgaven slik den er etterpå. */
export async function applyTemplateToTask(orgId: string, task: Task, templates?: ChecklistTemplate[]): Promise<Task> {
  if (!canApplyTemplate(task) || !task.propertyId) return task;
  const tpl = pickTemplate(templates ?? (await getPlansStore().listTemplates(orgId)), task.propertyId, task.type);
  if (!tpl) return task;
  return source.updateTask(orgId, task.id, { checklist: checklistFromTemplate(tpl) });
}

/** Legger malene på kommende oppgaver som ikke er rørt ennå. Trygt å kjøre ofte. */
export async function applyTemplates(orgId: string): Promise<number> {
  const templates = await getPlansStore().listTemplates(orgId);
  if (templates.length === 0) return 0;
  const from = isoDay(source.days(-1));
  let n = 0;
  for (const t of await source.listTasks(orgId)) {
    if (isoDay(t.due) < from || !canApplyTemplate(t)) continue;
    const after = await applyTemplateToTask(orgId, t, templates);
    if (after !== t) n++;
  }
  return n;
}

/** Punkter som krever bilde, men mangler det. */
export function missingPhotos(checklist: ChecklistItem[]): number {
  return checklist.filter((c) => c.photo && !(c.photoIds?.length)).length;
}

export interface TemplateInput {
  id?: string;
  name: string;
  taskType: TaskType;
  propertyIds: string[];
  rooms: { name: string; items: { label: string; photo?: boolean }[] }[];
}

const TASK_TYPES: TaskType[] = ["Vask", "Vedlikehold", "Inspeksjon", "Brøyting", "Påfyll", "Innsjekk", "Annet"];

export class RoutineError extends Error {}

export async function saveTemplate(orgId: string, input: TemplateInput): Promise<ChecklistTemplate> {
  const store = getPlansStore();
  const name = String(input.name ?? "").trim().slice(0, 80);
  if (!name) throw new RoutineError("Sjekklisten må ha et navn");
  if (!TASK_TYPES.includes(input.taskType)) throw new RoutineError("Ukjent oppgavetype");
  const known = new Set((await source.listProperties(orgId)).map((p) => p.id));
  const propertyIds = [...new Set((input.propertyIds ?? []).filter((id) => known.has(id)))];
  const rooms = (input.rooms ?? [])
    .slice(0, 20)
    .map((r) => ({
      name: String(r.name ?? "").trim().slice(0, 60),
      items: (r.items ?? []).slice(0, 40).map((i) => ({ label: String(i.label ?? "").trim().slice(0, 200), photo: Boolean(i.photo) })).filter((i) => i.label),
    }))
    .filter((r) => r.items.length > 0);
  if (rooms.length === 0) throw new RoutineError("Legg til minst ett punkt");
  const prev = input.id ? await store.getTemplate(orgId, input.id) : null;
  if (input.id && !prev) throw new RoutineError("Fant ikke sjekklisten");
  const now = new Date().toISOString();
  return store.saveTemplate({ id: prev?.id ?? newPlanId(), organizationId: orgId, name, taskType: input.taskType, propertyIds, rooms, createdAt: prev?.createdAt ?? now, updatedAt: now });
}

export async function deleteTemplate(orgId: string, id: string) {
  await getPlansStore().deleteTemplate(orgId, id);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Fast vedlikehold
// ---------------------------------------------------------------------------

const parseDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Legger til `times` intervaller. Månedsslutt håndteres som i kalenderen (31. jan + 1 måned = 28./29. feb). */
export function addInterval(iso: string, every: number, unit: IntervalUnit, times = 1): string {
  const d = parseDay(iso);
  const n = Math.max(1, Math.round(every)) * times;
  if (unit === "uke") d.setDate(d.getDate() + 7 * n);
  else {
    const months = unit === "år" ? 12 * n : n;
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
  }
  return isoDay(d);
}

/** Neste frist for planen på en eiendom. Tidligere frister som aldri ble laget hoppes over. */
export function nextDue(plan: MaintenancePlan, propertyId: string, today: string): string {
  const last = plan.lastDue[propertyId];
  if (!last) return plan.startOn;
  let next = addInterval(last, plan.every, plan.unit);
  for (let i = 0; next < today && i < 1000; i++) next = addInterval(next, plan.every, plan.unit);
  return next;
}

const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);

/** Eiendommene planen gjelder (alle når listen er tom), bare de som finnes. */
const scope = (plan: MaintenancePlan, propertyIds: string[]) => (plan.propertyIds.length ? plan.propertyIds.filter((id) => propertyIds.includes(id)) : propertyIds);

export function maintenanceChecklist(items: TemplateItem[]): ChecklistItem[] {
  return items.filter((i) => i.label.trim()).map((i) => ({ label: i.label.trim(), done: false, ...(i.photo ? { photo: true } : {}) }));
}

/**
 * Lager oppgaver for fast vedlikehold som nærmer seg (fristen minus «dager før»). Én oppgave per eiendom
 * og frist; trygt å kjøre ofte. Oppgaven får planens sjekkliste, eller oppgavetypens mal hvis planen ikke har en.
 */
export async function runMaintenance(orgId: string, todayIso = isoDay(source.today())): Promise<{ planId: string; propertyId: string; taskId: string; due: string }[]> {
  const store = getPlansStore();
  const plans = (await store.listMaintenance(orgId)).filter((p) => p.active);
  if (plans.length === 0) return [];
  const propertyIds = (await source.listProperties(orgId)).map((p) => p.id);
  const templates = await getPlansStore().listTemplates(orgId);
  const created: { planId: string; propertyId: string; taskId: string; due: string }[] = [];
  for (const plan of plans) {
    let changed = false;
    for (const pid of scope(plan, propertyIds)) {
      const due = nextDue(plan, pid, todayIso);
      if (daysBetween(todayIso, due) > plan.leadDays) continue;
      const checklist = plan.checklist.length ? maintenanceChecklist(plan.checklist) : (() => {
        const tpl = pickTemplate(templates, pid, plan.taskType);
        return tpl ? checklistFromTemplate(tpl) : [];
      })();
      const task = await source.createTask(orgId, {
        title: plan.title,
        type: plan.taskType,
        propertyId: pid,
        assignee: plan.assignee || UNASSIGNED,
        due: parseDay(due),
        priority: "normal",
        checklist,
      });
      plan.lastDue[pid] = due;
      changed = true;
      created.push({ planId: plan.id, propertyId: pid, taskId: task.id, due });
    }
    if (changed) await store.saveMaintenance({ ...plan, updatedAt: new Date().toISOString() });
  }
  return created;
}

export interface MaintenanceInput {
  id?: string;
  title: string;
  taskType?: TaskType;
  propertyIds: string[];
  every: number;
  unit: IntervalUnit;
  startOn: string;
  leadDays?: number;
  assignee?: string;
  checklist?: { label: string; photo?: boolean }[];
  active?: boolean;
}

export async function saveMaintenance(orgId: string, input: MaintenanceInput): Promise<MaintenancePlan> {
  const store = getPlansStore();
  const title = String(input.title ?? "").trim().slice(0, 120);
  if (!title) throw new RoutineError("Gi jobben et navn");
  const every = Math.round(Number(input.every));
  if (!(every >= 1 && every <= 100)) throw new RoutineError("Ugyldig intervall");
  if (!["uke", "måned", "år"].includes(input.unit)) throw new RoutineError("Ugyldig intervall");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.startOn ?? ""))) throw new RoutineError("Velg dato for neste gang");
  const type = input.taskType && TASK_TYPES.includes(input.taskType) ? input.taskType : "Vedlikehold";
  const lead = Math.round(Number(input.leadDays ?? 14));
  const known = new Set((await source.listProperties(orgId)).map((p) => p.id));
  const prev = input.id ? await store.getMaintenance(orgId, input.id) : null;
  if (input.id && !prev) throw new RoutineError("Fant ikke vedlikeholdsjobben");
  const now = new Date().toISOString();
  // Ny startdato eller nytt intervall: begynn på nytt fra datoen verten har valgt.
  const reset = !prev || prev.startOn !== input.startOn || prev.every !== every || prev.unit !== input.unit;
  return store.saveMaintenance({
    id: prev?.id ?? newPlanId(),
    organizationId: orgId,
    title,
    taskType: type,
    propertyIds: [...new Set((input.propertyIds ?? []).filter((id) => known.has(id)))],
    every,
    unit: input.unit,
    startOn: input.startOn,
    leadDays: lead >= 0 && lead <= 90 ? lead : 14,
    assignee: String(input.assignee ?? "").trim().slice(0, 80) || UNASSIGNED,
    checklist: (input.checklist ?? []).slice(0, 40).map((i) => ({ label: String(i.label ?? "").trim().slice(0, 200), photo: Boolean(i.photo) })).filter((i) => i.label),
    active: input.active ?? prev?.active ?? true,
    lastDue: reset ? {} : (prev?.lastDue ?? {}),
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  });
}

export async function deleteMaintenance(orgId: string, id: string) {
  await getPlansStore().deleteMaintenance(orgId, id);
  return { ok: true };
}

export interface MaintenanceRow extends MaintenancePlan {
  /** Neste frist per eiendom, tidligst først. */
  upcoming: { propertyId: string; due: string }[];
}

export async function maintenanceOverview(orgId: string): Promise<MaintenanceRow[]> {
  const today = isoDay(source.today());
  const propertyIds = (await source.listProperties(orgId)).map((p) => p.id);
  return (await getPlansStore().listMaintenance(orgId)).map((p) => ({
    ...p,
    upcoming: scope(p, propertyIds)
      // Har oppgaven for neste frist allerede blitt laget, vises den fristen til den har passert.
      .map((pid) => ({ propertyId: pid, due: p.lastDue[pid] && p.lastDue[pid] >= today ? p.lastDue[pid] : nextDue(p, pid, today) }))
      .sort((a, b) => a.due.localeCompare(b.due)),
  }));
}

// ---------------------------------------------------------------------------
// Avvik blir oppgave
// ---------------------------------------------------------------------------

/** Bildepunktet på avviksoppgaver (lagret på norsk, oversettes i vaskeappen). */
export const FIXED_PHOTO_LABEL = "Ta bilde når det er fikset";

/** Frist etter alvorlighet: haster = i dag, bør fikses = om 2 dager, lite = om en uke. */
export function issueDue(severity: TaskIssue["severity"], today = source.today()): Date {
  const add = severity === "høy" ? 0 : severity === "normal" ? 2 : 7;
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + add);
}

/** Lager oppgaven for et avvik og kobler dem sammen. Gjør ingenting hvis avviket allerede har en oppgave. */
export async function createIssueTask(orgId: string, issue: TaskIssue, input: { assignee?: string; due?: string } = {}): Promise<Task | null> {
  if (issue.followupTaskId || !issue.propertyId) return null;
  const due = input.due && /^\d{4}-\d{2}-\d{2}$/.test(input.due) ? parseDay(input.due) : issueDue(issue.severity);
  const task = await source.createTask(orgId, {
    title: `Avvik: ${issue.text.slice(0, 60)}${issue.text.length > 60 ? "…" : ""}`,
    type: "Vedlikehold",
    propertyId: issue.propertyId,
    bookingId: issue.bookingId ?? undefined,
    assignee: input.assignee?.trim() || UNASSIGNED,
    due,
    priority: issue.severity === "høy" ? "høy" : issue.severity === "lav" ? "lav" : "normal",
    checklist: [
      { label: issue.text.slice(0, 200), done: false },
      { label: FIXED_PHOTO_LABEL, done: false, photo: true },
    ],
  });
  await getStaffStore().saveIssue({ ...issue, followupTaskId: task.id });
  return task;
}

/**
 * Holder avvik og oppgave i takt: ferdig oppgave lukker avviket, og en oppgave som åpnes igjen åpner avviket.
 * Kalles når avvikslisten hentes.
 */
export async function syncIssues(orgId: string, tasks?: Task[]): Promise<number> {
  const store = getStaffStore();
  const linked = (await store.listIssues(orgId)).filter((i) => i.followupTaskId);
  if (linked.length === 0) return 0;
  const all = tasks ?? (await source.listTasks(orgId));
  let n = 0;
  for (const i of linked) {
    const t = all.find((x) => x.id === i.followupTaskId);
    if (!t) continue;
    if (t.status === "done" && i.status === "open") {
      await store.saveIssue({ ...i, status: "resolved", resolvedAt: new Date().toISOString() });
      n++;
    } else if (t.status !== "done" && i.status === "resolved") {
      await store.saveIssue({ ...i, status: "open", resolvedAt: null });
      n++;
    }
  }
  return n;
}
