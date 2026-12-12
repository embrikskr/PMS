import { beforeEach, describe, expect, it } from "vitest";
import { clearDemoOutbox, demoOutbox } from "@/lib/email";
import { goesByEmail, isChannelEmail, withGuestEmail } from "./direct-email";
import type { AutomationSink, SinkMessage } from "./engine";
import { MemoryAutomationStore } from "./memory-store";
import { PRESETS } from "./presets";
import { runDueForService } from "./service";
import type { Automation, AutomationContext } from "./types";
import { renderTemplate } from "./variables";

const NOW = new Date("2027-01-10T10:00:00Z");

function ctx(): AutomationContext {
  return {
    orgId: "o1",
    orgName: "Testutleie",
    hostName: "Kari",
    properties: [{ id: "p1", name: "Fjordhytta", timezone: "Europe/Oslo", checkInTime: "16:00", checkOutTime: "11:00", accessInstructions: "Nøkkelboks ved døra.", guidebookUrl: "https://x/guide/abc" }],
    guests: [
      { id: "g1", firstName: "Ingrid", lastName: "Solberg", language: "nb", stays: 1, email: "ingrid@example.no" },
      { id: "g2", firstName: "Tom", language: "en", stays: 1, email: "tom@example.com" },
      { id: "g3", firstName: "Uten", language: "nb", stays: 1, email: null },
    ],
    bookings: [
      { id: "b1", code: "FJ1", propertyId: "p1", guestId: "g1", channel: "direct", status: "confirmed", checkIn: "2027-01-13", checkOut: "2027-01-15", nights: 2, adults: 2, children: 0, total: 5000, paid: 5000, currency: "NOK", bookedAt: "2027-01-01T09:00:00Z" },
      { id: "b2", code: "FJ2", propertyId: "p1", guestId: "g2", channel: "airbnb", status: "confirmed", checkIn: "2027-01-13", checkOut: "2027-01-15", nights: 2, adults: 2, children: 0, total: 5000, paid: 5000, currency: "NOK", bookedAt: "2027-01-01T09:00:00Z" },
    ],
    messages: [],
    completedTasks: [],
  };
}

function fromPreset(id: string, over: Partial<Automation> = {}): Automation {
  const p = PRESETS.find((x) => x.preset === id)!;
  return { ...p, id: `a_${id}`, activeSince: "2027-01-01T00:00:00Z", runCount: 0, createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z", ...over };
}

/** Sink som husker hva som gikk via kanal/innboks, med e-post til direktegjester lagt oppå. */
function service(automations: Automation[], doorCode: string | undefined) {
  const viaChannel: SinkMessage[] = [];
  const recorded: SinkMessage[] = [];
  const base: AutomationSink = {
    async sendMessage(m) {
      viaChannel.push(m);
      return { ref: "kanal" };
    },
    async createTask() {
      return { ref: "t" };
    },
    async notify() {
      return { ref: "n" };
    },
    async addTag() {},
    async resolveVariables(keys) {
      return Object.fromEntries(keys.map((k) => [k, k === "property.door_code" ? doorCode : undefined]));
    },
  };
  const sink = withGuestEmail(base, {
    replyTo: async () => "vert@example.no",
    record: async (m) => {
      recorded.push(m);
      return { ref: "lagret" };
    },
  });
  const store = new MemoryAutomationStore({ automations });
  return { viaChannel, recorded, store, svc: { orgId: "o1", store, loadContext: async () => ctx(), sink } };
}

beforeEach(() => clearDemoOutbox());

describe("standardmaler", () => {
  it("har innsjekkinfo, gjesteguide og takk for oppholdet", () => {
    const byId = Object.fromEntries(PRESETS.map((p) => [p.preset, p]));
    expect(byId.check_in_info.trigger).toMatchObject({ type: "check_in", offsetDays: -3 });
    expect(byId.guidebook.trigger).toMatchObject({ type: "check_in" });
    expect(JSON.stringify(byId.guidebook.actions)).toContain("{{property.guidebook_url}}");
    expect(byId.thank_you.trigger).toMatchObject({ type: "check_out" });
    expect(new Set(PRESETS.map((p) => p.preset)).size).toBe(PRESETS.length);
  });
});

describe("dørkode", () => {
  const body = PRESETS.find((p) => p.preset === "check_in_info")!.actions[0];
  const template = body.type === "send_message" ? body.body : "";
  const c = ctx();
  const rctx = { booking: c.bookings[0], guest: c.guests[0], property: c.properties[0], hostName: "Kari", orgName: "Testutleie" };

  it("utelater linjen (og etiketten) når eiendommen ikke har noen kode", () => {
    const r = renderTemplate(template, rctx, { "property.door_code": "" });
    expect(r.missing).toEqual([]);
    expect(r.text).not.toMatch(/Dørkode/i);
    expect(r.text).not.toMatch(/\d{4,}/);
    expect(r.text).toContain("Nøkkelboks ved døra.");
    expect(r.text).toContain("https://x/guide/abc");
    expect(r.text).not.toMatch(/\n{3,}/);
  });

  it("setter inn den ekte koden når den finnes", () => {
    const r = renderTemplate(template, rctx, { "property.door_code": "Inngangsdør: 481920" });
    expect(r.text).toMatch(/Dørkode:\nInngangsdør: 481920/);
  });

  it("uten svar fra låsmodulen mangler variabelen (meldingen blir utkast), aldri en oppdiktet kode", () => {
    const r = renderTemplate(template, rctx, {});
    expect(r.missing).toEqual(["property.door_code"]);
    expect(r.text).not.toMatch(/\d{4,}/);
  });
});

describe("e-post til direktegjester", () => {
  it("velger e-post bare for direktebookinger med e-postadresse", () => {
    const c = ctx();
    const m = (over: Partial<SinkMessage>): SinkMessage => ({ booking: c.bookings[0], guest: c.guests[0], body: "x", medium: "channel", draft: false, automationId: "a", ...over });
    expect(goesByEmail(m({}))).toBe(true);
    expect(goesByEmail(m({ booking: c.bookings[1] }))).toBe(false); // kanalgjest: via kanalen
    expect(goesByEmail(m({ guest: c.guests[2] }))).toBe(false);
    expect(goesByEmail(m({ draft: true }))).toBe(false);
    expect(goesByEmail(m({ medium: "sms" }), true)).toBe(false);
    expect(goesByEmail(m({ medium: "sms" }), false)).toBe(true);
  });

  it("innsjekkinfo sendes ende til ende: e-post til direktegjest, kanal for kanalgjest, og bare én gang", async () => {
    const { svc, viaChannel, recorded, store } = service([fromPreset("check_in_info", { actions: PRESETS.find((p) => p.preset === "check_in_info")!.actions.map((a) => ({ ...a, aiPersonalize: false })) })], "");
    const first = await runDueForService(svc, new Date("2027-01-10T12:00:00Z"));
    expect(first).toMatchObject({ executed: 2, failed: 0 });

    const mails = demoOutbox().filter((m) => m.tag === "automation");
    expect(mails).toHaveLength(1);
    expect(mails[0].to).toEqual(["ingrid@example.no"]);
    expect(mails[0].subject).toBe("Innsjekkinfo for Fjordhytta");
    expect(mails[0].replyTo).toBe("vert@example.no");
    expect(mails[0].fromName).toBe("Testutleie");
    expect(mails[0].text).toContain("Hei Ingrid");
    expect(mails[0].text).not.toMatch(/Dørkode/);
    expect(recorded).toHaveLength(1);
    expect(recorded[0].medium).toBe("email");
    expect(viaChannel.map((m) => m.guest?.firstName)).toEqual(["Tom"]);

    // Kjøreloggen sier hva som skjedde
    const runs = await store.listRuns();
    expect(runs.map((r) => r.status)).toEqual(["success", "success"]);
    expect(runs.flatMap((r) => r.results.map((x) => x.detail)).some((d) => /E-post/.test(d))).toBe(true);

    // Cron kjører igjen: ingenting sendes på nytt
    const second = await runDueForService(svc, new Date("2027-01-10T12:10:00Z"));
    expect(second.executed).toBe(0);
    expect(demoOutbox().filter((m) => m.tag === "automation")).toHaveLength(1);
  });

  it("hopper over «Bookingbekreftelse» for direktegjester, som får egen bekreftelse ved betaling", async () => {
    const a = fromPreset("booking_confirmation");
    const c = ctx();
    c.bookings.forEach((b) => (b.bookedAt = "2027-01-10T09:50:00Z"));
    const { svc, viaChannel } = service([{ ...a, actions: a.actions.map((x) => ({ ...x, aiPersonalize: false })) }], undefined);
    svc.loadContext = async () => c;
    const res = await runDueForService(svc, NOW);
    expect(res.failed).toBe(0);
    expect(demoOutbox().filter((m) => m.tag === "automation")).toHaveLength(0);
    expect(viaChannel).toHaveLength(1);
  });

  it("kanalgjest der automasjonen ber om e-post: sendes via kanalen, aldri til kanalens maskerte e-postadresse", async () => {
    const c = ctx();
    const viaChannel: SinkMessage[] = [];
    const base: AutomationSink = {
      async sendMessage(m) {
        viaChannel.push(m);
        return { ref: "kanal" };
      },
      async createTask() {
        return { ref: "t" };
      },
      async notify() {
        return { ref: "n" };
      },
      async addTag() {},
    };
    const sink = withGuestEmail(base, { replyTo: async () => undefined, record: async () => ({ ref: "x" }) });
    const m: SinkMessage = { booking: c.bookings[1], guest: c.guests[1], body: "Velkommen", subject: "Info", medium: "email", draft: false, automationId: "a" };
    expect(isChannelEmail(m)).toBe(true);
    expect(isChannelEmail({ ...m, booking: c.bookings[0] })).toBe(false);
    expect(isChannelEmail({ ...m, medium: "channel" })).toBe(false);
    const res = await sink.sendMessage(m);
    expect(viaChannel).toHaveLength(1);
    expect(viaChannel[0].medium).toBe("channel");
    expect(res.note).toMatch(/via kanalen/);
    expect(demoOutbox()).toHaveLength(0);
  });

  it("kan ikke kanalgjesten nås via kanalen, hoppes meldingen over med grunn, uten e-post", async () => {
    const c = ctx();
    const base: AutomationSink = {
      async sendMessage() {
        throw new Error("Sending feilet: Svar gjesten i Airbnb.");
      },
      async createTask() {
        return { ref: "t" };
      },
      async notify() {
        return { ref: "n" };
      },
      async addTag() {},
    };
    const sink = withGuestEmail(base, { replyTo: async () => undefined, record: async () => ({ ref: "x" }) });
    const res = await sink.sendMessage({ booking: c.bookings[1], guest: c.guests[1], body: "Velkommen", medium: "email", draft: false, automationId: "a" });
    expect(res.ref).toBeNull();
    expect(res.note).toMatch(/^Hoppet over: .*Svar gjesten i Airbnb/);
    expect(demoOutbox()).toHaveLength(0);
  });
});
