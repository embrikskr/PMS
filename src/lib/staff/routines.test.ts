import { beforeEach, describe, expect, it } from "vitest";
import type { Task } from "@/lib/app/types";
import { createTask, DEMO_ORG_ID, getTask, listTasks, updateTask } from "@/lib/ops/source";
import { isoDay } from "@/lib/ops/time";
import { listIssues, setIssueResolved, updateIssueTask } from "./host";
import { newCleanerLink, saveCleaner } from "./host";
import { getPlansStore, resetPlansStore, type MaintenancePlan } from "./plans";
import { addInterval, applyTemplates, canApplyTemplate, checklistFromTemplate, nextDue, pickTemplate, runMaintenance, saveMaintenance, saveTemplate } from "./routines";
import { resetRateLimit } from "./ratelimit";
import { applyStaffAction, staffSession, taskDetail } from "./service";
import { resetStaffStore } from "./store";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const ORG = DEMO_ORG_ID;
let seq = 0;

async function cleaner() {
  const c = await saveCleaner(ORG, { name: `Rutinevasker ${++seq}` });
  const { link } = await newCleanerLink(ORG, c.id);
  return { c, session: (await staffSession(link.split("/renhold/k/")[1]))! };
}

const tomorrow = () => new Date(Date.now() + 86400000);

beforeEach(() => {
  resetStaffStore();
  resetPlansStore(true);
  resetRateLimit();
});

describe("sjekklistemaler", () => {
  const tpl = (id: string, propertyIds: string[], updatedAt = "2026-01-01") => ({
    id,
    organizationId: ORG,
    name: id,
    taskType: "Vask" as const,
    propertyIds,
    rooms: [{ name: "Bad", items: [{ label: `Vask ${id}`, photo: true }] }],
    createdAt: updatedAt,
    updatedAt,
  });

  it("en mal for eiendommen vinner over en felles mal", () => {
    const list = [tpl("felles", [], "2026-02-01"), tpl("p1-mal", ["p1"])];
    expect(pickTemplate(list, "p1", "Vask")?.id).toBe("p1-mal");
    expect(pickTemplate(list, "p2", "Vask")?.id).toBe("felles");
    expect(pickTemplate(list, "p2", "Vedlikehold")).toBeNull();
  });

  it("bygger punkter med rom og bildekrav", () => {
    expect(checklistFromTemplate(tpl("x", []))).toEqual([{ label: "Vask x", done: false, room: "Bad", photo: true }]);
  });

  it("overskriver aldri en sjekkliste verten har skrevet, eller en som er startet", () => {
    const base: Task = { id: "t", title: "x", type: "Vask", propertyId: "p1", assignee: "A", due: new Date(), status: "todo", priority: "normal", checklist: [{ label: "Eget punkt", done: false }] };
    expect(canApplyTemplate(base)).toBe(false);
    expect(canApplyTemplate({ ...base, checklist: [] })).toBe(true);
    expect(canApplyTemplate({ ...base, autoCreated: true })).toBe(true);
    expect(canApplyTemplate({ ...base, autoCreated: true, checklist: [{ label: "a", done: true }] })).toBe(false);
    expect(canApplyTemplate({ ...base, autoCreated: true, status: "done" })).toBe(false);
  });

  it("legges på nye automatiske vaskeoppgaver, også når vaskeren åpner oppgaven", async () => {
    await saveTemplate(ORG, { name: "Standard", taskType: "Vask", propertyIds: [], rooms: [{ name: "Bad", items: [{ label: "Vask dusj", photo: true }, { label: "Håndklær" }] }] });
    const { c, session } = await cleaner();
    const auto = await createTask(ORG, { title: "Vask etter utsjekk", type: "Vask", propertyId: "p1", assignee: c.name, due: tomorrow(), priority: "normal", checklist: [{ label: "Vask bad og kjøkken", done: false }], autoCreated: true });
    const detail = await taskDetail(session, auto.id);
    expect(detail.task.checklist.map((x) => x.label)).toEqual(["Vask dusj", "Håndklær"]);
    expect(detail.task.checklist[0]).toMatchObject({ room: "Bad", photo: true });
    // Andre urørte automatiske oppgaver får malen også, men bare én gang.
    await applyTemplates(ORG);
    expect(await applyTemplates(ORG)).toBe(0);
  });

  it("bilde påkrevd: punktet kan ikke krysses av uten bilde, og oppgaven kan ikke meldes ferdig", async () => {
    const { c, session } = await cleaner();
    const t = await createTask(ORG, { title: "Vask", type: "Vask", propertyId: "p1", assignee: c.name, due: tomorrow(), priority: "normal", checklist: [{ label: "Vask dusj", done: false, room: "Bad", photo: true }, { label: "Håndklær", done: false, room: "Bad" }] });
    await expect(applyStaffAction(session, t.id, { type: "check", index: 0, done: true })).rejects.toThrow(/bilde/i);
    await applyStaffAction(session, t.id, { type: "check", index: 1, done: true });
    await applyStaffAction(session, t.id, { type: "itemPhoto", index: 0, dataUrl: PNG });
    const after = (await getTask(ORG, t.id))!;
    expect(after.checklist[0].done).toBe(true);
    expect(after.checklist[0].photoIds).toHaveLength(1);
    await applyStaffAction(session, t.id, { type: "done" });
    expect((await getTask(ORG, t.id))!.status).toBe("done");
  });

  it("ferdig avvises når et bildepunkt er krysset av uten bilde (f.eks. fra dashbordet)", async () => {
    const { c, session } = await cleaner();
    const t = await createTask(ORG, { title: "Vask", type: "Vask", propertyId: "p1", assignee: c.name, due: tomorrow(), priority: "normal", checklist: [{ label: "Vask dusj", done: true, photo: true }] });
    await applyStaffAction(session, t.id, { type: "photo", dataUrl: PNG });
    await expect(applyStaffAction(session, t.id, { type: "done" })).rejects.toThrow(/mangler bilde/);
  });

  it("validerer input", async () => {
    await expect(saveTemplate(ORG, { name: "", taskType: "Vask", propertyIds: [], rooms: [] })).rejects.toThrow(/navn/);
    await expect(saveTemplate(ORG, { name: "Tom", taskType: "Vask", propertyIds: [], rooms: [{ name: "Bad", items: [{ label: "  " }] }] })).rejects.toThrow(/minst ett punkt/);
    const saved = await saveTemplate(ORG, { name: "Ok", taskType: "Vask", propertyIds: ["p1", "finnes-ikke"], rooms: [{ name: "Bad", items: [{ label: "a" }] }] });
    expect(saved.propertyIds).toEqual(["p1"]);
  });
});

describe("avvik blir oppgave", () => {
  it("avvik fra vaskeappen blir egen oppgave, og lukkes når oppgaven er ferdig", async () => {
    const { c, session } = await cleaner();
    const t = await createTask(ORG, { title: "Vask", type: "Vask", propertyId: "p1", assignee: c.name, due: tomorrow(), priority: "normal", checklist: [] });
    await applyStaffAction(session, t.id, { type: "issue", text: "Lekker kran på badet", severity: "høy" });
    let issue = (await listIssues(ORG)).find((i) => i.taskId === t.id)!;
    expect(issue.followupTaskId).toBeTruthy();
    expect(issue.followup).toMatchObject({ status: "todo", assignee: "Ikke tildelt" });
    const followup = (await getTask(ORG, issue.followupTaskId!))!;
    expect(followup).toMatchObject({ type: "Vedlikehold", priority: "høy", propertyId: "p1" });
    expect(followup.checklist.some((x) => x.photo)).toBe(true);

    await updateIssueTask(ORG, issue.id, { assignee: "Ahmed Saleh", due: "2030-01-02" });
    issue = (await listIssues(ORG)).find((i) => i.id === issue.id)!;
    expect(issue.followup).toMatchObject({ assignee: "Ahmed Saleh", due: "2030-01-02" });

    await updateTask(ORG, followup.id, { status: "done" });
    issue = (await listIssues(ORG)).find((i) => i.id === issue.id)!;
    expect(issue.status).toBe("resolved");

    // Åpnes avviket igjen, åpnes oppgaven også.
    await setIssueResolved(ORG, issue.id, false);
    expect((await getTask(ORG, followup.id))!.status).toBe("todo");
    await setIssueResolved(ORG, issue.id, true);
    expect((await getTask(ORG, followup.id))!.status).toBe("done");
  });

  it("vaskeren ser at avviket er sendt videre", async () => {
    const { c, session } = await cleaner();
    const t = await createTask(ORG, { title: "Vask", type: "Vask", propertyId: "p1", assignee: c.name, due: tomorrow(), priority: "normal", checklist: [] });
    await applyStaffAction(session, t.id, { type: "issue", text: "Knust glass", severity: "lav" });
    const d = await taskDetail(session, t.id);
    expect(d.report.issues[0]).toMatchObject({ hasTask: true, status: "open" });
  });
});

describe("fast vedlikehold", () => {
  it("regner intervaller med månedsslutt", () => {
    expect(addInterval("2027-01-31", 1, "måned")).toBe("2027-02-28");
    expect(addInterval("2027-03-15", 6, "måned")).toBe("2027-09-15");
    expect(addInterval("2027-03-15", 1, "år")).toBe("2028-03-15");
    expect(addInterval("2027-03-15", 2, "uke")).toBe("2027-03-29");
  });

  it("hopper over frister som ble glemt", () => {
    const plan = { startOn: "2026-01-10", every: 3, unit: "måned", lastDue: { p1: "2026-01-10" } } as unknown as MaintenancePlan;
    expect(nextDue(plan, "p1", "2026-12-01")).toBe("2027-01-10");
    expect(nextDue(plan, "p2", "2026-12-01")).toBe("2026-01-10");
  });

  it("lager én oppgave per eiendom når fristen nærmer seg, og ikke to ganger", async () => {
    const today = isoDay(new Date());
    const soon = addInterval(today, 1, "uke");
    await saveMaintenance(ORG, { title: "Sjekk pipe", propertyIds: ["p1", "p4"], every: 1, unit: "år", startOn: soon, leadDays: 14, assignee: "Ahmed Saleh", checklist: [{ label: "Se etter sprekker", photo: true }] });
    const before = (await listTasks(ORG)).length;
    const made = await runMaintenance(ORG, today);
    expect(made.map((m) => m.propertyId).sort()).toEqual(["p1", "p4"]);
    expect((await listTasks(ORG)).length).toBe(before + 2);
    const task = (await getTask(ORG, made[0].taskId))!;
    expect(task).toMatchObject({ title: "Sjekk pipe", assignee: "Ahmed Saleh", type: "Vedlikehold" });
    expect(isoDay(task.due)).toBe(soon);
    expect(task.checklist[0]).toMatchObject({ label: "Se etter sprekker", photo: true });
    expect(await runMaintenance(ORG, today)).toHaveLength(0);
    // Neste år, to uker før: ny oppgave.
    const nextYear = new Date(`${addInterval(soon, 1, "år")}T12:00:00`);
    nextYear.setDate(nextYear.getDate() - 7);
    expect(await runMaintenance(ORG, isoDay(nextYear))).toHaveLength(2);
  });

  it("venter til «dager før», og pausede jobber lager ingenting", async () => {
    const today = isoDay(new Date());
    const far = addInterval(today, 2, "måned");
    const plan = await saveMaintenance(ORG, { title: "Filter", propertyIds: [], every: 6, unit: "måned", startOn: far, leadDays: 14 });
    expect(await runMaintenance(ORG, today)).toHaveLength(0);
    await saveMaintenance(ORG, { ...plan, active: false });
    expect(await runMaintenance(ORG, far)).toHaveLength(0);
  });

  it("uten egen sjekkliste brukes malen for oppgavetypen", async () => {
    const today = isoDay(new Date());
    await saveTemplate(ORG, { name: "Inspeksjon", taskType: "Inspeksjon", propertyIds: [], rooms: [{ name: "Ute", items: [{ label: "Sjekk taket", photo: true }] }] });
    await saveMaintenance(ORG, { title: "Kvartalsinspeksjon", taskType: "Inspeksjon", propertyIds: ["p2"], every: 3, unit: "måned", startOn: today });
    const [m] = await runMaintenance(ORG, today);
    expect((await getTask(ORG, m.taskId))!.checklist[0]).toMatchObject({ label: "Sjekk taket", room: "Ute", photo: true });
  });

  it("validerer input", async () => {
    await expect(saveMaintenance(ORG, { title: "", propertyIds: [], every: 1, unit: "år", startOn: "2027-01-01" })).rejects.toThrow(/navn/);
    await expect(saveMaintenance(ORG, { title: "X", propertyIds: [], every: 0, unit: "år", startOn: "2027-01-01" })).rejects.toThrow(/intervall/);
    await expect(saveMaintenance(ORG, { title: "X", propertyIds: [], every: 1, unit: "år", startOn: "snart" })).rejects.toThrow(/dato/);
    expect((await getPlansStore().listMaintenance(ORG)).length).toBe(0);
  });
});
