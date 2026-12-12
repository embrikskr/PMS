import { describe, expect, it } from "vitest";
import { applyStaffAction, myTasks, staffLink, staffSession, taskDetail } from "./service";
import { DEMO_ORG_ID, listTasks } from "@/lib/ops/source";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("renholder-appen", () => {
  it("lenken gir bare tilgang til egne oppgaver", async () => {
    const token = new URL(staffLink(DEMO_ORG_ID, "Kari Nilsen")).searchParams.get("t")!;
    const s = staffSession(token)!;
    expect(s.name).toBe("Kari Nilsen");
    expect(staffSession(token + "x")).toBeNull();
    const mine = await myTasks(s);
    expect(mine.length).toBeGreaterThan(0);
    const other = (await listTasks(DEMO_ORG_ID)).find((t) => t.assignee !== "Kari Nilsen")!;
    await expect(taskDetail(s, other.id)).rejects.toThrow(/Fant ikke/);
  });

  it("sjekkliste, bilde, avvik og ferdigmelding", async () => {
    const s = { orgId: DEMO_ORG_ID, name: "Kari Nilsen" };
    const t = (await listTasks(DEMO_ORG_ID)).find((x) => x.assignee === s.name && x.type === "Vask" && x.status !== "done")!;
    await applyStaffAction(s, t.id, { type: "start" });
    await expect(applyStaffAction(s, t.id, { type: "done" })).rejects.toThrow(/sjekklisten/);
    for (let i = 0; i < t.checklist.length; i++) await applyStaffAction(s, t.id, { type: "check", index: i, done: true });
    await expect(applyStaffAction(s, t.id, { type: "done" })).rejects.toThrow(/bilde/);
    await applyStaffAction(s, t.id, { type: "photo", dataUrl: PNG });
    await expect(applyStaffAction(s, t.id, { type: "photo", dataUrl: "javascript:alert(1)" })).rejects.toThrow(/Ugyldig/);
    const before = (await listTasks(DEMO_ORG_ID)).length;
    await applyStaffAction(s, t.id, { type: "issue", text: "Tett sluk på badet", urgent: true });
    expect((await listTasks(DEMO_ORG_ID)).length).toBe(before + 1);
    await applyStaffAction(s, t.id, { type: "done" });
    const d = await taskDetail(s, t.id);
    expect(d.task.status).toBe("done");
    expect(d.report.photos).toHaveLength(1);
    expect(d.report.issues[0].text).toBe("Tett sluk på badet");
  });
});
