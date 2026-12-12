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

describe("dørkode i demo", () => {
  it("henter ekte kode fra låsemodulen for en kommende booking", async () => {
    const { resolveDynamicVariables } = await import("./dynamic");
    const { DEMO_ORG } = await import("./demo");
    const state = await getDemoState();
    const ctx = await demoRepoContext(state.guides.books);
    const upcoming = ctx.bookings.filter((b) => b.status === "confirmed" && b.checkIn > new Date().toISOString().slice(0, 10));
    let found = "";
    for (const b of upcoming.slice(0, 15)) {
      const v = await resolveDynamicVariables(DEMO_ORG.id, ["property.door_code", "booking.addon_url"], { automation: {} as Automation, booking: b, dueAt: new Date(), dedupeKey: "x" }, { dryRun: false });
      expect(v["booking.addon_url"]).toMatch(/\/tillegg\//);
      if (v["property.door_code"]) {
        found = v["property.door_code"];
        break;
      }
    }
    expect(found).toMatch(/\d{4,}/);
  });
});
