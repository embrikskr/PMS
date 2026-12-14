import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AiCaller } from "@/lib/ai/auth";

// Hvem som kaller styres per test. Resten av ruten kjører som normalt.
const state: { caller: AiCaller | null } = { caller: null };
const generated: { system: string; messages: { content: unknown }[]; task: string }[] = [];

vi.mock("@/lib/ai/auth", () => ({
  getAiCaller: async () => state.caller,
  usageOverview: async () => ({ usage: { calls: 0, inputTokens: 0, outputTokens: 0, byTask: {} }, quota: { ok: true, used: 0, limit: 300, remaining: 300, resetsAt: "2027-01-01T00:00:00.000Z" } }),
}));
vi.mock("@/lib/ai/run", () => ({
  generateText: async (o: { system: string; messages: { content: unknown }[]; task: string }) => {
    generated.push(o);
    return `tekst ${generated.length}`;
  },
  generateStructured: async (o: { system: string; messages: { content: unknown }[]; task: string }) => {
    generated.push(o);
    return { reply: "Hei! Verten sender koden.", language: "nb", needsHost: true, confidence: "low", topic: "checkin", reason: "Kode mangler" };
  },
  streamText: async () => new ReadableStream(),
}));
vi.mock("@/lib/data", () => ({
  getRepo: async () => ({
    snapshot: async () => ({ org: { currency: "NOK" }, properties: [], bookings: [], conversations: [], tasks: [] }),
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));

import { memoryBriefStore } from "@/lib/ai/brief-cache";
import { GET, POST } from "./route";

const post = (body: unknown) => POST(new Request("http://localhost/api/ai", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }));
let n = 0;
const demo = (): AiCaller => ({ userId: `demo:test-${++n}`, orgId: null, demo: true, plan: "starter" });

describe("/api/ai tilgang", () => {
  beforeEach(() => {
    generated.length = 0;
    state.caller = null;
    process.env.ANTHROPIC_API_KEY = "test-ikke-ekte";
  });

  it("krever innlogget bruker i en organisasjon", async () => {
    const res = await post({ task: "chat", input: { question: "Hei" } });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ code: "unauthorized" });
    expect((await GET(new Request("http://localhost/api/ai"))).status).toBe(401);
    expect(generated).toHaveLength(0);
  });

  it("sier tydelig fra når AI ikke er satt opp, og lager ikke noe svar", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_AUTH_TOKEN;
    state.caller = { userId: "u1", orgId: "org-1", plan: "pro" };
    const res = await post({ task: "reply", input: { message: "Hei" } });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "ai_not_configured", demo: false });
    state.caller = demo();
    expect(await (await post({ task: "reply", input: { message: "Hei" } })).json()).toMatchObject({ code: "ai_not_configured", demo: true });
    expect(generated).toHaveLength(0);
  });

  it("slettede meldinger gir ikke AI-forslag og sendes aldri til AI-en", async () => {
    state.caller = demo();
    const res = await post({ task: "reply", input: { message: " [Slettet] " } });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ code: "message_erased" });
    expect(generated).toHaveLength(0);
    // Slettede meldinger i historikken tas ut før AI-en får samtalen.
    state.caller = demo();
    const ok = await post({ task: "reply", input: { message: "Når er innsjekk?", history: [{ body: "[Slettet]" }, "[Slettet]", { body: "Vi kommer fredag" }] } });
    expect(ok.status).toBe(200);
    const sent = JSON.stringify(generated[0].messages);
    expect(sent).not.toContain("[Slettet]");
    expect(sent).toContain("Vi kommer fredag");
    // Sammendrag av en samtale der alt er slettet: ingenting å oppsummere.
    state.caller = demo();
    const sum = await post({ task: "summary", input: { messages: [{ body: "[Slettet]" }, { text: "[Slettet]" }] } });
    expect(sum.status).toBe(422);
    expect(generated).toHaveLength(1);
  });

  it("prisoppgaven får bare egne data: ingen markedstall eller arrangementer", async () => {
    state.caller = demo();
    const res = await post({ task: "pricing", input: { currentRate: 1500, compsAvg: 1800, events: ["Festival"], occupancyNext30: 0.6 } });
    expect(res.status).toBe(200);
    const call = generated[0];
    expect(call.system).not.toMatch(/compsAvg|sammenlignbare|festival/i);
    expect(call.system).toMatch(/Du har ikke markedsdata/);
    const sent = JSON.stringify(call.messages);
    expect(sent).not.toMatch(/compsAvg|Festival/);
  });

  it("avviser ukjent oppgave og ugyldig input", async () => {
    state.caller = demo();
    expect((await post({ task: "finnes-ikke", input: {} })).status).toBe(400);
    state.caller = demo();
    expect((await post({ task: "reply", input: {} })).status).toBe(400);
  });

  it("morgenbriefen lages én gang per dag, «Oppdater» lager en ny", async () => {
    // Uten database: demo-organisasjonen bruker minnelageret.
    const caller = demo;
    // Tøm dagens demo-brief fra andre tester.
    (memoryBriefStore() as unknown as { map: Map<string, unknown> }).map.clear();
    state.caller = caller();
    const a = await (await post({ task: "brief", input: { arrivals: 1, departures: 0, unread: 2 } })).json();
    state.caller = caller();
    const b = await (await post({ task: "brief", input: { arrivals: 1, departures: 0, unread: 2 } })).json();
    expect(generated.filter((g) => g.task === "brief")).toHaveLength(1);
    expect(b.text).toBe(a.text);
    expect(b.data.cached).toBe(true);
    state.caller = caller();
    const c = await (await post({ task: "brief", input: { arrivals: 1 }, refresh: true })).json();
    expect(generated.filter((g) => g.task === "brief")).toHaveLength(2);
    expect(c.data.cached).toBe(false);
  });

  it("svarforslag: ukjent dørkode sendes som «ukjent», aldri en oppdiktet kode", async () => {
    state.caller = demo();
    const res = await post({ task: "reply", input: { message: "Hva er dørkoden?", guestName: "Ingrid", access: { doorCode: null, wifiName: "Hytta", wifiPassword: "" } } });
    expect(res.status).toBe(200);
    const sent = generated.at(-1)!;
    const user = String(sent.messages[0].content);
    expect(user).toMatch(/"dørkode": "ukjent"/);
    expect(user).toMatch(/"wifiPassord": "ukjent"/);
    expect(user).not.toMatch(/4821/);
    expect(sent.system).toMatch(/skriv da aldri en kode/);
    expect((await res.json()).data.needsHost).toBe(true);

    state.caller = demo();
    await post({ task: "reply", input: { message: "Hva er dørkoden?", access: { doorCode: "739104" } } });
    expect(String(generated.at(-1)!.messages[0].content)).toMatch(/"dørkode": "739104"/);
  });

  it("«spør Polaris AI» får tall fra datalaget, ikke fra klienten", async () => {
    state.caller = demo();
    await post({ task: "chat", input: { question: "Hvorfor er mars tom?", context: { page: "/app/ai", inntekt: 999999 } } });
    const user = String(generated.at(-1)!.messages.at(-1)!.content);
    expect(user).toContain("portefølje");
    expect(user).not.toContain("999999");
  });
});
