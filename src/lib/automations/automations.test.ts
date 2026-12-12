import { describe, expect, it } from "vitest";
import { checkConditions } from "./conditions";
import { executeRun, planDue, planUpcoming, type AutomationSink } from "./engine";
import { MemoryAutomationStore, seedFromPresets } from "./memory-store";
import { describeTrigger, timeTriggerDueAt, zonedTime } from "./schedule";
import type { Automation, AutomationContext, PlannedRun } from "./types";
import { renderTemplate } from "./variables";

const NOW = new Date("2027-01-10T10:00:00Z"); // 11:00 i Oslo

function ctx(over: Partial<AutomationContext> = {}): AutomationContext {
  return {
    orgId: "o1",
    orgName: "Testutleie",
    hostName: "Kari",
    properties: [
      { id: "p1", name: "Fjordhytta", timezone: "Europe/Oslo", checkInTime: "16:00", checkOutTime: "11:00", wifiName: "Hytta", wifiPassword: "sogn", cleaner: "Vaskehjelpen AS", guidebookUrl: "https://x/guide/abc" },
    ],
    guests: [{ id: "g1", firstName: "Ingrid", lastName: "Solberg", language: "nb", stays: 2 }],
    bookings: [
      { id: "b1", code: "FJ1", propertyId: "p1", guestId: "g1", channel: "airbnb", status: "confirmed", checkIn: "2027-01-13", checkOut: "2027-01-15", nights: 2, adults: 2, children: 0, total: 5000, paid: 5000, currency: "NOK", bookedAt: "2027-01-10T09:55:00Z" },
      { id: "b2", code: "FJ2", propertyId: "p1", guestId: "g1", channel: "direct", status: "confirmed", checkIn: "2027-01-20", checkOut: "2027-01-22", nights: 2, adults: 1, children: 0, total: 4000, paid: 1000, currency: "NOK", bookedAt: "2026-12-01T09:00:00Z" },
    ],
    messages: [],
    completedTasks: [],
    ...over,
  };
}

function automation(over: Partial<Automation>): Automation {
  return {
    id: "a1",
    name: "Test",
    enabled: true,
    trigger: { type: "booking_created" },
    conditions: [],
    actions: [{ type: "send_message", medium: "channel", body: "Hei {{guest.first_name}}" }],
    activeSince: "2027-01-01T00:00:00Z",
    runCount: 0,
    createdAt: "2027-01-01T00:00:00Z",
    updatedAt: "2027-01-01T00:00:00Z",
    ...over,
  };
}

function recordingSink() {
  const log: string[] = [];
  const sink: AutomationSink = {
    async sendMessage(m) {
      log.push(`msg:${m.draft ? "draft:" : ""}${m.body}`);
      return { ref: "m1" };
    },
    async createTask(t) {
      log.push(`task:${t.title}:${t.assignee}:${t.due.toISOString()}`);
      return { ref: "t1" };
    },
    async notify(n) {
      log.push(`notify:${n.to}:${n.body}`);
      return { ref: "n1" };
    },
    async addTag(target, id, tag) {
      log.push(`tag:${target}:${id}:${tag}`);
    },
  };
  return { log, sink };
}

describe("schedule", () => {
  it("regner lokal tid i Oslo til UTC, også over sommertid", () => {
    expect(zonedTime("2027-01-13", "16:00", "Europe/Oslo").toISOString()).toBe("2027-01-13T15:00:00.000Z");
    expect(zonedTime("2027-07-13", "16:00", "Europe/Oslo").toISOString()).toBe("2027-07-13T14:00:00.000Z");
  });

  it("forskyver tidsbaserte triggere og bruker innsjekktid som standard", () => {
    const b = ctx().bookings[0];
    const p = ctx().properties[0];
    expect(timeTriggerDueAt({ type: "check_in", offsetDays: -3, at: "12:00" }, b, p).toISOString()).toBe("2027-01-10T11:00:00.000Z");
    expect(timeTriggerDueAt({ type: "check_out", offsetDays: 0 }, b, p).toISOString()).toBe("2027-01-15T10:00:00.000Z");
    expect(describeTrigger({ type: "check_in", offsetDays: -3, at: "12:00" })).toBe("3 dager før innsjekk kl. 12:00");
    expect(describeTrigger({ type: "check_out", offsetDays: 1, at: "11:00" })).toBe("1 dag etter utsjekk kl. 11:00");
  });
});

describe("maler", () => {
  it("fyller inn variabler og melder fra om manglende og ukjente", () => {
    const c = ctx();
    const r = renderTemplate("Hei {{guest.first_name}}! Wi-Fi {{property.wifi_password}}, kode {{property.door_code}} {{guest.shoe_size}}", {
      booking: c.bookings[0],
      guest: c.guests[0],
      property: c.properties[0],
    });
    expect(r.text).toContain("Hei Ingrid! Wi-Fi sogn");
    expect(r.missing).toEqual(["property.door_code"]);
    expect(r.unknown).toEqual(["guest.shoe_size"]);
  });

  it("formaterer dato og beløp på norsk", () => {
    const c = ctx();
    const r = renderTemplate("{{booking.check_in}} · {{booking.balance_due}}", { booking: c.bookings[1], guest: c.guests[0] });
    expect(r.text).toBe("onsdag 20. januar · 3 000 kr");
  });
});

describe("planlegging", () => {
  it("kjører ny booking én gang og hopper over det som er gjort", () => {
    const a = automation({});
    const plan = planDue([a], ctx(), { now: NOW });
    expect(plan.due.map((r) => r.booking?.id)).toEqual(["b1"]); // b2 er eldre enn activeSince
    const again = planDue([a], ctx(), { now: NOW, done: new Set(plan.due.map((r) => r.dedupeKey)) });
    expect(again.due).toHaveLength(0);
  });

  it("tar ikke igjen hendelser fra før automasjonen ble slått på", () => {
    const a = automation({ activeSince: "2027-01-10T09:59:00Z" });
    expect(planDue([a], ctx(), { now: NOW }).due).toHaveLength(0);
  });

  it("tidsbasert trigger forfaller på riktig tidspunkt", () => {
    const a = automation({ trigger: { type: "check_in", offsetDays: -3, at: "12:00" } });
    expect(planDue([a], ctx(), { now: NOW }).due).toHaveLength(0); // 11:00 lokal, forfaller 12:00
    const at = new Date("2027-01-10T11:05:00Z");
    expect(planDue([a], ctx(), { now: at }).due.map((r) => r.booking?.id)).toEqual(["b1"]);
  });

  it("filtrerer på betingelser og logger hvorfor", () => {
    const a = automation({
      trigger: { type: "check_in", offsetDays: -14, at: "10:00" },
      conditions: [
        { field: "channel", op: "in", value: ["direct"] },
        { field: "balance_due", op: "gte", value: 1 },
      ],
      activeSince: "2026-12-01T00:00:00Z",
    });
    const upcoming = planUpcoming([a], ctx(), { now: new Date("2027-01-01T00:00:00Z"), days: 30 });
    expect(upcoming.map((r) => r.booking?.id)).toEqual(["b2"]);
  });

  it("sen utsjekk bare når neste natt er ledig", () => {
    const c = ctx();
    const run = (id: string): PlannedRun => ({ automation: automation({}), booking: c.bookings.find((b) => b.id === id), dueAt: NOW, dedupeKey: id });
    const cond = [{ field: "gap_after_days" as const, op: "gte" as const, value: 1 }];
    expect(checkConditions(cond, run("b1"), c).ok).toBe(true);
    c.bookings.push({ ...c.bookings[0], id: "b3", checkIn: "2027-01-15", checkOut: "2027-01-17" });
    expect(checkConditions(cond, run("b1"), c).ok).toBe(false);
  });

  it("hastemelding: message_received med nøkkelord", () => {
    const a = automation({
      trigger: { type: "message_received" },
      conditions: [{ field: "message_contains", op: "contains", value: "lekker, strøm" }],
      actions: [{ type: "notify", to: "owner", via: "sms", message: "Hastesak fra {{guest.first_name}}" }],
    });
    const c = ctx({
      messages: [
        { id: "m1", bookingId: "b1", body: "Det lekker fra taket!", receivedAt: "2027-01-10T09:30:00Z" },
        { id: "m2", bookingId: "b1", body: "Takk for sist", receivedAt: "2027-01-10T09:31:00Z" },
      ],
    });
    const plan = planDue([a], c, { now: NOW });
    expect(plan.due.map((r) => r.message?.id)).toEqual(["m1"]);
    expect(plan.skipped).toHaveLength(1);
  });
});

describe("utførelse", () => {
  it("sender melding, lager oppgave til fast renholder og varsler", async () => {
    const a = automation({
      actions: [
        { type: "send_message", medium: "channel", body: "Hei {{guest.first_name}}, guide: {{property.guidebook_url}}" },
        { type: "create_task", taskType: "cleaning", title: "Utvask {{property.name}}", assignee: "property_cleaner", dueRelativeTo: "check_out", dueOffsetHours: 4 },
        { type: "notify", to: "owner", via: "app", message: "Ny booking {{booking.code}}" },
        { type: "add_tag", target: "guest", tag: "VIP" },
      ],
    });
    const c = ctx();
    const [run] = planDue([a], c, { now: NOW }).due;
    const { log, sink } = recordingSink();
    const result = await executeRun(run, c, sink, { now: NOW, newId: () => "r1" });
    expect(result.status).toBe("success");
    expect(log).toEqual([
      "msg:Hei Ingrid, guide: https://x/guide/abc",
      "task:Utvask Fjordhytta:Vaskehjelpen AS:2027-01-15T14:00:00.000Z",
      "notify:owner:Ny booking FJ1",
      "tag:guest:g1:VIP",
    ]);
  });

  it("legger meldingen som utkast når en variabel mangler", async () => {
    const a = automation({ actions: [{ type: "send_message", medium: "sms", body: "Kode: {{property.door_code}}" }] });
    const c = ctx();
    const [run] = planDue([a], c, { now: NOW }).due;
    const { log, sink } = recordingSink();
    const result = await executeRun(run, c, sink, { now: NOW, newId: () => "r1" });
    expect(log[0]).toBe("msg:draft:Kode:");
    expect(result.results[0].detail).toContain("mangler property.door_code");
  });

  it("feiler tydelig på ukjente variabler", async () => {
    const a = automation({ actions: [{ type: "send_message", medium: "sms", body: "{{guest.skostørrelse}}" }] });
    const c = ctx();
    const [run] = planDue([a], c, { now: NOW }).due;
    const result = await executeRun(run, c, recordingSink().sink, { now: NOW, newId: () => "r1" });
    expect(result.status).toBe("failed");
    expect(result.reason).toContain("guest.skostørrelse");
  });
});

describe("minnelagring", () => {
  it("teller vellykkede kjøringer og dedupliserer", async () => {
    const seed = seedFromPresets("2027-01-01T00:00:00Z");
    const store = new MemoryAutomationStore(seed);
    const a = seed.automations[0];
    const run = { id: "r1", automationId: a.id, automationName: a.name, dedupeKey: "k1", status: "success" as const, dueAt: NOW.toISOString(), executedAt: NOW.toISOString(), results: [] };
    await store.recordRuns([run, run]);
    await store.recordRuns([run]);
    expect((await store.getAutomation(a.id))?.runCount).toBe(1);
    expect(await store.doneKeys(["k1", "k2"])).toEqual(new Set(["k1"]));
  });

  it("forhåndsmalene er gyldige", () => {
    const seed = seedFromPresets("2027-01-01T00:00:00Z");
    for (const a of seed.automations) {
      for (const act of a.actions) {
        if (act.type === "send_message") expect(renderTemplate(act.body, {}).unknown).toEqual([]);
      }
    }
  });
});

describe("vanlige ord", async () => {
  const { draftFromText } = await import("./natural");
  it("forstår tid før innsjekk og SMS", () => {
    const d = draftFromText("Send SMS med veibeskrivelse 2 dager før innsjekk kl 14");
    expect(d.trigger).toEqual({ type: "check_in", offsetDays: -2, at: "14:00" });
    expect(d.actions[0]).toMatchObject({ type: "send_message", medium: "sms" });
  });
  it("forstår varsel og vaskeoppgave", () => {
    expect(draftFromText("Varsle meg når vasken er ferdig").actions[0].type).toBe("notify");
    const v = draftFromText("Lag vaskeoppgave dagen etter utsjekk for bookinger på minst 7 netter");
    expect(v.trigger).toMatchObject({ type: "check_out", offsetDays: 1 });
    expect(v.actions[0]).toMatchObject({ type: "create_task", taskType: "cleaning" });
    expect(v.conditions).toEqual([{ field: "nights", op: "gte", value: 7 }]);
  });
});

describe("vanlige ord, tekst", async () => {
  const { draftFromText } = await import("./natural");
  it("lager en ren plassholder uten tidspunkt i teksten", () => {
    const d = draftFromText("Send SMS med veibeskrivelse 2 dager før innsjekk kl 14");
    expect(d.actions[0]).toMatchObject({ body: "Hei {{guest.first_name}}!\n\n[Skriv veibeskrivelse her]\n\nHilsen {{host.name}}" });
  });
});

describe("dynamiske variabler", () => {
  it("henter dørkode ved sending og bruker plassholder i forhåndsvisning", async () => {
    const a = automation({ actions: [{ type: "send_message", medium: "sms", body: "Kode: {{property.door_code}} Butikk: {{booking.addon_url}}" }] });
    const c = ctx();
    const [run] = planDue([a], c, { now: NOW }).due;
    const { log, sink } = recordingSink();
    const calls: boolean[] = [];
    sink.resolveVariables = async (keys, _run, o) => {
      calls.push(o.dryRun);
      expect(keys).toEqual(["property.door_code", "booking.addon_url"]);
      return o.dryRun ? { "property.door_code": "[kode]", "booking.addon_url": "https://x/tillegg/t" } : { "property.door_code": "Dør: 123456", "booking.addon_url": "https://x/tillegg/t" };
    };
    const dry = await executeRun(run, c, sink, { now: NOW, dryRun: true, newId: () => "r" });
    expect(dry.results[0].detail).toBe("Kode: [kode] Butikk: https://x/tillegg/t");
    await executeRun(run, c, sink, { now: NOW, newId: () => "r" });
    expect(log).toEqual(["msg:Kode: Dør: 123456 Butikk: https://x/tillegg/t"]);
    expect(calls).toEqual([true, false]);
  });
});

describe("tidssone for eiendommer", () => {
  it("følger landet for Sverige, Danmark og Finland, ellers organisasjonen", async () => {
    const { propertyTimezone, contextFromApp } = await import("./source");
    expect(propertyTimezone("Finland")).toBe("Europe/Helsinki");
    expect(propertyTimezone("Finland", "Europe/Oslo")).toBe("Europe/Helsinki");
    expect(propertyTimezone("Sverige")).toBe("Europe/Stockholm");
    expect(propertyTimezone("Danmark")).toBe("Europe/Copenhagen");
    expect(propertyTimezone("Norge")).toBe("Europe/Oslo");
    expect(propertyTimezone("Norge", "Europe/Helsinki")).toBe("Europe/Helsinki");
    expect(propertyTimezone(undefined, "Europe/Stockholm")).toBe("Europe/Stockholm");
    expect(propertyTimezone(null, " ")).toBe("Europe/Oslo");
    type Data = Parameters<typeof contextFromApp>[0];
    const data = { properties: [{ id: "p1", name: "Mökki", city: "Levi", region: "Lappi", country: "Finland" }], guests: [], bookings: [] } as unknown as Data;
    const ctx = contextFromApp(data, { orgId: "o", orgName: "O", hostName: "H", timezone: "Europe/Oslo" });
    expect(ctx.properties[0].timezone).toBe("Europe/Helsinki");
  });
});
