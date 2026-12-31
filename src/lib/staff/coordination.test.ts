import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetDemoLevels, saveLevels } from "@/lib/autopilot/levels";
import { AutopilotSettingsInput } from "@/lib/autopilot/settings";
import type { CleaningLevels } from "@/lib/autopilot/topics";
import { clearDemoOutbox, demoOutbox } from "@/lib/email";
import { createTask, DEMO_ORG_ID as ORG, getProperty, listTasks, today, updateTask } from "@/lib/ops/source";
import { isoDay, zonedTime } from "@/lib/ops/time";
import { saveCleaner } from "./host";
import type { CleanerAnswer } from "./ai";

const ai = vi.hoisted(() => ({ on: false, calls: [] as unknown[], answer: null as unknown }));
vi.mock("@/lib/ai/client", async (orig) => ({ ...(await orig<object>()), isAiConfigured: () => ai.on }));
vi.mock("./ai", () => ({
  answerCleaner: async (o: unknown) => {
    ai.calls.push(o);
    if (ai.answer instanceof Error) throw ai.answer;
    return ai.answer;
  },
  translateForCleaner: async (_c: unknown, text: string, to: string) => `[${to}] ${text}`,
}));

import { answerQuestion, approveReminder, decideCleanerAnswer, dismissCleaningMessage, followupTimes, listCleaningMessages, runCleaningFollowup } from "./coordination";
import { applyStaffAction, taskDetail, type StaffSession } from "./service";
import { getStaffStore, resetStaffStore } from "./store";

const good: CleanerAnswer = { kind: "question", answer: "W szafie na korytarzu.", needsHost: false, confidence: "high", questionForHost: "Hvor er håndklærne?", answerForHost: "I skapet i gangen." };
let seq = 0;

const levels = (cleaning: Partial<CleaningLevels>) => resetDemoLevels({ org: AutopilotSettingsInput.parse({ cleaning }), properties: {} });

async function job(opts: { email?: string; language?: string } = {}) {
  const name = `Koordvasker ${++seq}`;
  const c = await saveCleaner(ORG, { name, email: opts.email ?? `koord${seq}@example.com`, language: opts.language ?? "pl" });
  const t = await createTask(ORG, { title: "Vask etter utsjekk", type: "Vask", propertyId: "p1", assignee: name, due: today(), priority: "normal", checklist: [{ label: "Vask bad", done: false }] });
  const s: StaffSession = { orgId: ORG, cleanerId: c.id, name, lang: c.language };
  return { c, t, s };
}
const at = async (hhmm: string) => zonedTime(isoDay(today()), hhmm, (await getProperty(ORG, "p1"))!.timezone);
const mine = async (taskId: string) => (await listCleaningMessages(ORG)).filter((m) => m.taskId === taskId);

beforeEach(async () => {
  resetStaffStore();
  clearDemoOutbox();
  Object.assign(ai, { on: false, calls: [], answer: good });
  // Demo-oppdragene for i dag skal ikke blande seg inn.
  for (const t of await listTasks(ORG)) if (t.type === "Vask" && t.status !== "done") await updateTask(ORG, t.id, { status: "done" });
});

describe("spørsmål fra vaskeren", () => {
  it("regelen: bare sikre svar på rene spørsmål sendes selv", () => {
    expect(decideCleanerAnswer("auto", good)).toBe("send");
    expect(decideCleanerAnswer("draft", good)).toBe("suggest");
    expect(decideCleanerAnswer("off", good)).toBe("host");
    for (const x of [{ needsHost: true }, { confidence: "medium" as const }, { kind: "late" as const }, { kind: "cannot" as const }, { kind: "problem" as const }]) expect(decideCleanerAnswer("auto", { ...good, ...x })).toBe("suggest");
  });

  it("av: AI kalles ikke, og spørsmålet venter på utleier", async () => {
    ai.on = true;
    levels({ questions: "off" });
    const { t, s } = await job();
    await applyStaffAction(s, t.id, { type: "ask", text: "Gdzie są ręczniki?" });
    expect(ai.calls).toHaveLength(0);
    expect((await mine(t.id))[0]).toMatchObject({ status: "waiting", text: "Gdzie są ręczniki?" });
  });

  it("sender selv: vaskeren får svaret, og fakta har verken gjestenavn, koder eller beløp", async () => {
    ai.on = true;
    levels({ questions: "auto" });
    const { t, s } = await job();
    await applyStaffAction(s, t.id, { type: "ask", text: "Gdzie są ręczniki?" });
    expect((await taskDetail(s, t.id)).questions).toEqual([expect.objectContaining({ reply: good.answer, byAi: true })]);
    expect((await mine(t.id))[0]).toMatchObject({ status: "answered", replyBy: "ai", text: good.questionForHost, replyHost: good.answerForHost });
    const { property, task } = ai.calls[0] as Record<string, object>;
    expect(JSON.stringify({ property, task })).not.toMatch(/guestId|e-?mail|phone|wifiPassword|fjord2026|baseRate|cleaningFee|Vask etter utsjekk/i);
  });

  it("foreslår: vaskeren ser ikke forslaget før utleier har sendt det", async () => {
    ai.on = true;
    levels({ questions: "draft" });
    const { t, s, c } = await job();
    await applyStaffAction(s, t.id, { type: "ask", text: "Gdzie są ręczniki?" });
    expect((await taskDetail(s, t.id)).questions[0].reply).toBeNull();
    const m = (await mine(t.id))[0];
    expect(m).toMatchObject({ status: "suggested", suggestion: good.answer });
    await answerQuestion(ORG, m.id);
    expect((await taskDetail(s, t.id)).questions[0]).toMatchObject({ reply: good.answer, byAi: false });
    expect(demoOutbox()[0]).toMatchObject({ to: [c.email] });
    await expect(answerQuestion(ORG, m.id, "En gang til")).rejects.toThrow(/allerede/);
  });

  it("AI feiler: spørsmålet går til utleier, og utleiers svar oversettes", async () => {
    ai.on = true;
    ai.answer = new Error("nede");
    levels({ questions: "auto" });
    const { t, s } = await job();
    await applyStaffAction(s, t.id, { type: "ask", text: "Gdzie są ręczniki?" });
    const m = (await mine(t.id))[0];
    expect(m.status).toBe("waiting");
    await answerQuestion(ORG, m.id, "I skapet");
    expect((await taskDetail(s, t.id)).questions[0].reply).toBe("[pl] I skapet");
  });

  it("egne valg på eiendommen gjelder foran standarden", async () => {
    ai.on = true;
    levels({ questions: "auto" });
    await saveLevels(ORG, { propertyIds: ["p1"], input: { cleaning: { questions: "off" } } });
    const { t, s } = await job();
    await applyStaffAction(s, t.id, { type: "ask", text: "Hei?" });
    expect(ai.calls).toHaveLength(0);
  });

  it("andre vaskere kan ikke spørre på oppgaven, og tomt spørsmål avvises", async () => {
    const a = await job();
    const b = await job();
    await expect(applyStaffAction(b.s, a.t.id, { type: "ask", text: "Hei" })).rejects.toThrow(/Fant ikke/);
    await expect(applyStaffAction(a.s, a.t.id, { type: "ask", text: "  " })).rejects.toThrow(/spørsmål/);
  });
});

describe("påminnelse og forsinkelse", () => {
  it("tidspunktene følger inn- og utsjekk i eiendommens tidssone", () => {
    const o = { day: "2027-02-10", checkOutTime: "11:00", checkInTime: "16:00", tz: "Europe/Oslo", remindAfterMinutes: 60, delayBeforeMinutes: 90 };
    expect(followupTimes({ ...o, arrivalToday: true })).toEqual({ remindFrom: new Date("2027-02-10T11:00:00Z"), remindUntil: new Date("2027-02-10T19:00:00Z"), delayFrom: new Date("2027-02-10T13:30:00Z") });
    expect(followupTimes({ ...o, arrivalToday: false }).delayFrom).toEqual(new Date("2027-02-10T19:00:00Z"));
  });

  it("alt av: ingenting skjer", async () => {
    levels({});
    await job();
    expect(await runCleaningFollowup(ORG, await at("19:00"))).toEqual({ reminded: 0, suggested: 0, delays: 0, failed: 0 });
  });

  it("sender selv: én påminnelse per oppdrag, på vaskerens språk, og ikke før tiden", async () => {
    levels({ remind: "auto" });
    const { t, c } = await job();
    expect((await runCleaningFollowup(ORG, await at("06:00"))).reminded).toBe(0);
    const late = await at("19:00");
    expect((await runCleaningFollowup(ORG, late)).reminded).toBe(1);
    expect((await runCleaningFollowup(ORG, late)).reminded).toBe(0);
    expect(demoOutbox()).toHaveLength(1);
    expect(demoOutbox()[0]).toMatchObject({ to: [c.email] });
    expect(demoOutbox()[0].subject).toContain("Przypomnienie");
    expect((await mine(t.id))[0].text).toContain("er ikke startet");
  });

  it("påminner ikke når vasken er startet", async () => {
    levels({ remind: "auto" });
    const { t, s } = await job();
    await applyStaffAction(s, t.id, { type: "start" });
    expect((await runCleaningFollowup(ORG, await at("19:00"))).reminded).toBe(0);
  });

  it("foreslår: utleier godkjenner, og et forslag om svar kan ikke godkjennes som påminnelse", async () => {
    levels({ remind: "draft" });
    const { t } = await job();
    expect((await runCleaningFollowup(ORG, await at("19:00"))).suggested).toBe(1);
    expect(demoOutbox()).toHaveLength(0);
    const m = (await mine(t.id))[0];
    await approveReminder(ORG, m.id);
    expect(demoOutbox()).toHaveLength(1);
    await expect(approveReminder(ORG, m.id)).rejects.toThrow(/allerede/);
  });

  it("vasker uten e-post: utleier får vite det i stedet", async () => {
    levels({ remind: "auto" });
    const { t, c } = await job();
    await getStaffStore().saveCleaner({ ...(await getStaffStore().getCleaner(ORG, c.id))!, email: "" });
    await runCleaningFollowup(ORG, await at("19:00"));
    expect((await mine(t.id))[0]).toMatchObject({ status: "waiting", noEmail: true });
  });

  it("forsinkelse varsles én gang, også når oppdraget er startet, men ikke når det er ferdig", async () => {
    levels({ delay: "auto" });
    const a = await job();
    const b = await job();
    await applyStaffAction(a.s, a.t.id, { type: "start" });
    await updateTask(ORG, b.t.id, { status: "done" });
    const late = await at("20:30");
    expect((await runCleaningFollowup(ORG, late)).delays).toBe(1);
    expect((await runCleaningFollowup(ORG, late)).delays).toBe(0);
    const m = (await mine(a.t.id))[0];
    expect(m).toMatchObject({ kind: "delay", status: "waiting" });
    expect(m.text).toContain("startet, men ikke ferdig");
    await dismissCleaningMessage(ORG, m.id);
    expect((await mine(a.t.id))[0].status).toBe("dismissed");
  });
});
