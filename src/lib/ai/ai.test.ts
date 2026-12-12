import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getOrCreateBrief, briefDay, MemoryBriefStore } from "./brief-cache";
import { AiQuotaError } from "./client";
import { buildHostContext } from "./context";
import { DEFAULT_FAST_MODEL, DEFAULT_SMART_MODEL, estimateCostUsd, modelForTask, supportsServerFallback, tierForTask } from "./models";
import { BRAND_VOICE } from "./prompts";
import { checkDemoLimit, memoryUsage, monthStart, planLimit, quotaMessage, quotaStatus, recordMemoryUsage, resetMemoryUsage } from "./quota";
import { baseParams, generateText } from "./run";

describe("modellvalg per oppgave", () => {
  it("rimelig modell for det som kjøres ofte, sterk modell bare der det trengs", () => {
    for (const t of ["reply", "translate", "summary", "brief", "review"]) {
      expect(tierForTask(t)).toBe("fast");
      expect(modelForTask(t, {})).toBe(DEFAULT_FAST_MODEL);
    }
    for (const t of ["chat", "pricing"]) expect(modelForTask(t, {})).toBe(DEFAULT_SMART_MODEL);
    expect(DEFAULT_FAST_MODEL).not.toBe(DEFAULT_SMART_MODEL);
    // Ukjente oppgaver (f.eks. automasjoner) får den rimelige modellen.
    expect(modelForTask("automation_personalize", {})).toBe(DEFAULT_FAST_MODEL);
  });

  it("kan styres med miljøvariabler", () => {
    expect(modelForTask("reply", { AI_MODEL_FAST: "fast-x" })).toBe("fast-x");
    expect(modelForTask("chat", { AI_MODEL_SMART: "smart-x", AI_MODEL: "gammel" })).toBe("smart-x");
    expect(modelForTask("chat", { AI_MODEL: "gammel" })).toBe("gammel");
    expect(modelForTask("reply", { AI_MODEL: "gammel" })).toBe(DEFAULT_FAST_MODEL);
    expect(modelForTask("brief", { AI_MODEL_BRIEF: "egen", AI_MODEL_FAST: "fast-x" })).toBe("egen");
  });

  it("sender reservemodell bare til modeller som støtter det", () => {
    expect(supportsServerFallback("claude-haiku-5-5")).toBe(false);
    expect(supportsServerFallback("claude-opus-5-5")).toBe(true);
    const fast = baseParams({ task: "reply", caller: null, system: "s", messages: [] });
    expect(fast.model).toBe(modelForTask("reply"));
    expect("fallbacks" in fast).toBe(supportsServerFallback(fast.model));
    // Den faste delen av prompten er merket for caching.
    expect(fast.system[0].cache_control).toEqual({ type: "ephemeral" });
  });

  it("regner kostnad med riktig pris per modell", () => {
    const u = { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheReadTokens: 0 };
    expect(estimateCostUsd({ ...u, model: "claude-haiku-5-5" })).toBeLessThan(estimateCostUsd({ ...u, model: "claude-opus-5-5" })!);
    expect(estimateCostUsd({ ...u, model: "ukjent" })).toBeNull();
  });
});

describe("månedlig tak per plan", () => {
  beforeEach(() => resetMemoryUsage());

  it("har ulike tak per plan, og kan settes med miljøvariabler", () => {
    expect(planLimit("starter", {})).toBe(300);
    expect(planLimit("trial", {})).toBe(300);
    expect(planLimit("pro", {})).toBe(3000);
    expect(planLimit("business", {})).toBeGreaterThan(3000);
    expect(planLimit(undefined, {})).toBe(300);
    expect(planLimit("pro", { AI_MONTHLY_LIMIT_PROFF: "5000" })).toBe(5000);
    expect(planLimit("starter", { AI_MONTHLY_LIMIT_START: "tull" })).toBe(300);
  });

  it("stopper når taket er nådd og gir en vennlig melding", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    expect(quotaStatus(299, 300, now)).toMatchObject({ ok: true, remaining: 1 });
    const full = quotaStatus(300, 300, now);
    expect(full).toMatchObject({ ok: false, remaining: 0, resetsAt: "2027-01-01T00:00:00.000Z" });
    expect(quotaMessage(full, "starter")).toMatch(/300 AI-kall på Start-planen.*1\. januar/);
  });

  it("teller bare denne månedens kall, per organisasjon", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    expect(monthStart(now)).toBe("2026-12-01T00:00:00.000Z");
    const row = { task: "reply", model: "m", inputTokens: 10, outputTokens: 5 };
    recordMemoryUsage({ ...row, orgKey: "a", at: Date.parse("2026-11-30T23:00:00Z") });
    recordMemoryUsage({ ...row, orgKey: "a", at: Date.parse("2026-12-02T08:00:00Z") });
    recordMemoryUsage({ ...row, orgKey: "a", task: "brief", at: Date.parse("2026-12-03T08:00:00Z") });
    recordMemoryUsage({ ...row, orgKey: "b", at: Date.parse("2026-12-03T08:00:00Z") });
    expect(memoryUsage("a", now)).toEqual({ calls: 2, inputTokens: 20, outputTokens: 10, byTask: { reply: 1, brief: 1 } });
  });

  it("åpen demo har lav grense per IP per døgn", () => {
    const t0 = Date.parse("2026-12-12T10:00:00Z");
    for (let i = 0; i < 3; i++) expect(checkDemoLimit("1.2.3.4", t0 + i, 3).ok).toBe(true);
    expect(checkDemoLimit("1.2.3.4", t0 + 10, 3).ok).toBe(false);
    expect(checkDemoLimit("5.6.7.8", t0 + 10, 3).ok).toBe(true);
    expect(checkDemoLimit("1.2.3.4", t0 + 86_400_001, 3).ok).toBe(true);
    expect(checkDemoLimit("9.9.9.9", t0, 0).ok).toBe(false);
  });

  describe("håndheves før hvert kall", () => {
    const key = process.env.ANTHROPIC_API_KEY;
    beforeEach(() => {
      process.env.ANTHROPIC_API_KEY = "test-ikke-ekte";
    });
    afterEach(() => {
      if (key === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = key;
    });

    it("kaster AiQuotaError uten å kalle Claude når taket er nådd", async () => {
      const caller = {
        userId: "u",
        orgId: "org",
        plan: "starter",
        recordUsage: vi.fn(),
        checkQuota: async () => quotaStatus(300, 300, new Date("2026-12-12T10:00:00Z")),
      };
      const err = await generateText({ task: "reply", caller, system: "s", messages: [{ role: "user", content: "hei" }] }).catch((e) => e);
      expect(err).toBeInstanceOf(AiQuotaError);
      expect((err as AiQuotaError).message).toMatch(/Start-planen/);
      expect(caller.recordUsage).not.toHaveBeenCalled();
    });

    it("demo-grensen gir egen melding", async () => {
      const caller = { userId: "demo:1", orgId: null, demo: true, checkQuota: async () => ({ ok: false, used: 20, limit: 20, remaining: 0, resetsAt: "2026-12-13T00:00:00.000Z" }) };
      const err = await generateText({ task: "chat", caller, system: "s", messages: [{ role: "user", content: "hei" }] }).catch((e) => e);
      expect(err).toBeInstanceOf(AiQuotaError);
      expect((err as AiQuotaError).demo).toBe(true);
    });
  });
});

describe("morgenbrief lages én gang per dag", () => {
  it("gjenbruker dagens brief, og lager ny bare ved «Oppdater» eller ny dag", async () => {
    const store = new MemoryBriefStore();
    const generate = vi.fn(async () => `brief ${generate.mock.calls.length}`);
    const base = { store, orgKey: "org-1", generate };

    const first = await getOrCreateBrief({ ...base, day: "2026-12-12" });
    const again = await getOrCreateBrief({ ...base, day: "2026-12-12" });
    const third = await getOrCreateBrief({ ...base, day: "2026-12-12" });
    expect(generate).toHaveBeenCalledTimes(1);
    expect(first).toMatchObject({ text: "brief 1", cached: false });
    expect(again).toMatchObject({ text: "brief 1", cached: true });
    expect(third.generatedAt).toBe(first.generatedAt);

    const refreshed = await getOrCreateBrief({ ...base, day: "2026-12-12", refresh: true });
    expect(generate).toHaveBeenCalledTimes(2);
    expect(refreshed).toMatchObject({ text: "brief 2", cached: false });
    expect((await getOrCreateBrief({ ...base, day: "2026-12-12" })).text).toBe("brief 2");

    await getOrCreateBrief({ ...base, day: "2026-12-13" });
    expect(generate).toHaveBeenCalledTimes(3);

    // Andre organisasjoner deler ikke brief.
    await getOrCreateBrief({ ...base, orgKey: "org-2", day: "2026-12-13" });
    expect(generate).toHaveBeenCalledTimes(4);
  });

  it("samtidige sidelastinger gir ett kall", async () => {
    const store = new MemoryBriefStore();
    let resolve!: (v: string) => void;
    const generate = vi.fn(() => new Promise<string>((r) => (resolve = r)));
    const a = getOrCreateBrief({ store, orgKey: "samtidig", day: "2026-12-12", generate });
    const b = getOrCreateBrief({ store, orgKey: "samtidig", day: "2026-12-12", generate });
    await new Promise((r) => setTimeout(r, 0));
    resolve("én brief");
    expect((await a).text).toBe("én brief");
    expect((await b).text).toBe("én brief");
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("lages ikke på nytt selv om lageret feiler", async () => {
    const broken = { get: async () => Promise.reject(new Error("tabell mangler")), put: async () => Promise.reject(new Error("tabell mangler")) };
    const generate = vi.fn(async () => "brief");
    const onStoreError = vi.fn();
    await getOrCreateBrief({ store: broken, orgKey: "org-feil", day: "2026-12-12", generate, onStoreError });
    const second = await getOrCreateBrief({ store: broken, orgKey: "org-feil", day: "2026-12-12", generate, onStoreError });
    expect(generate).toHaveBeenCalledTimes(1);
    expect(second.cached).toBe(true);
    expect(onStoreError).toHaveBeenCalled();
  });

  it("dagen følger organisasjonens tidssone", () => {
    const lateEvening = new Date("2026-12-12T23:30:00Z");
    expect(briefDay(lateEvening, "Europe/Oslo")).toBe("2026-12-13");
    expect(briefDay(lateEvening, "UTC")).toBe("2026-12-12");
  });
});

describe("faste regler og kontekst", () => {
  it("systemprompten forbyr å finne på fakta", () => {
    expect(BRAND_VOICE).toMatch(/Finn aldri på fakta/);
    expect(BRAND_VOICE).toMatch(/dørkoder/);
    expect(BRAND_VOICE).toMatch(/verten bekrefter/);
    expect(BRAND_VOICE).not.toMatch(/autopilot/i);
  });

  it("«spør om egne tall» bygger bare på ekte bookinger", () => {
    const now = new Date(2026, 11, 12);
    const ctx = buildHostContext(
      {
        currency: "NOK",
        properties: [
          { id: "p1", name: "Fjordhytta", city: "Balestrand", baseRate: 2000, status: "aktiv" },
          { id: "p2", name: "Bryggeloftet", city: "Bergen", baseRate: 1500, status: "aktiv" },
        ],
        bookings: [
          { propertyId: "p1", channel: "airbnb", checkIn: new Date(2026, 11, 1), checkOut: new Date(2026, 11, 11), status: "bekreftet", accommodation: 20000, total: 22000 },
          { propertyId: "p1", channel: "direct", checkIn: new Date(2026, 10, 28), checkOut: new Date(2026, 11, 2), status: "avbestilt", accommodation: 8000, total: 8000 },
          { propertyId: "p2", channel: "direct", checkIn: new Date(2027, 0, 30), checkOut: new Date(2027, 1, 2), status: "bekreftet", accommodation: 4500, total: 5000 },
          { propertyId: "p2", channel: "direct", checkIn: new Date(2027, 2, 1), checkOut: new Date(2027, 2, 5), status: "bekreftet", accommodation: 0, total: 0, kind: "block" },
        ],
        unreadConversations: 2,
        openTasks: 3,
      },
      now,
    );
    const dec = ctx.portefølje.find((m) => m.måned === "2026-12")!;
    expect(dec).toMatchObject({ bookedeNetter: 10, inntektOvernatting: 20000, beleggProsent: Math.round((10 / 62) * 100), snittprisPerNatt: 2000 });
    // Opphold over månedsskifte fordeles på nettene.
    expect(ctx.portefølje.find((m) => m.måned === "2027-01")).toMatchObject({ bookedeNetter: 2, inntektOvernatting: 3000 });
    expect(ctx.portefølje.find((m) => m.måned === "2027-02")).toMatchObject({ bookedeNetter: 1, inntektOvernatting: 1500 });
    // Tom måned er tom, ikke gjettet. Sperrede netter vises som sperret, ikke som belegg.
    const mars = ctx.eiendommer[1].måneder.find((m) => m.måned === "2027-03")!;
    expect(mars).toMatchObject({ beleggProsent: 0, inntekt: 0, snittpris: null, sperretAvVert: 4 });
    expect(ctx.netterPerKanal).toEqual({ airbnb: 10, direct: 3 });
    expect(ctx).toMatchObject({ ulesteSamtaler: 2, åpneOppgaver: 3, antallEiendommer: 2 });
    // Ingen gjestenavn eller kontaktinfo i konteksten.
    expect(JSON.stringify(ctx)).not.toMatch(/@|gjestenavn/);
  });
});
