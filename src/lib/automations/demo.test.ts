import { describe, expect, it } from "vitest";
import { DemoRepo } from "@/lib/data/demo";
import { demoRepoContext, demoRepoSink, getDemoState } from "./demo";
import { executeRun, planDue } from "./engine";
import type { Automation } from "./types";

describe("demo mot felles datalag", () => {
  it("ny booking i demoen fyrer automasjon og lager oppgave under Oppgaver", async () => {
    const state = await getDemoState();
    const repo = new DemoRepo();
    const props = await repo.listProperties();
    const now = new Date();
    const checkIn = new Date(now.getTime() + 200 * 86_400_000);
    const { booking } = await repo.createBooking({
      propertyId: props[0].id,
      checkIn,
      checkOut: new Date(checkIn.getTime() + 3 * 86_400_000),
      guest: { name: "Test Testesen", email: "t@example.com" },
      adults: 2,
    });
    const a: Automation = {
      id: "t-auto",
      name: "Test",
      enabled: true,
      trigger: { type: "booking_created" },
      conditions: [],
      actions: [{ type: "create_task", taskType: "inspection", title: "Sjekk {{property.name}}", dueRelativeTo: "check_in", dueOffsetHours: -24 }],
      activeSince: new Date(now.getTime() - 60_000).toISOString(),
      runCount: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    const ctx = await demoRepoContext(state.guides.books);
    const due = planDue([a], ctx, { now: new Date(now.getTime() + 1000) }).due.filter((r) => r.booking?.id === booking.id);
    expect(due).toHaveLength(1);
    const run = await executeRun(due[0], ctx, demoRepoSink(state.automations), { now, newId: () => "r" });
    expect(run.status).toBe("success");
    const tasks = await repo.listTasks();
    expect(tasks.some((t) => t.bookingId === booking.id && t.title === `Sjekk ${props[0].name}`)).toBe(true);
  });
});
