import { describe, expect, it } from "vitest";
import { decide, inQuietHours, mayShareAccessInfo } from "./policy";
import { levelsFor, loadLevels, resetDemoLevels, saveLevels } from "./levels";
import { AutopilotSettingsInput, DEFAULT_AUTOPILOT, rowToSettings } from "./settings";
import { fromLevels, isSensitive, matchPreset, presetLevels, PRESETS, SIMPLE_TOPICS, topicLevel, TOPICS } from "./topics";

const presetToSettings = (p: (typeof PRESETS)[number]) => fromLevels(presetLevels(p));

const now = new Date("2026-06-10T12:00:00Z"); // 14:00 i Oslo

describe("autopilot-regler", () => {
  const auto = { ...DEFAULT_AUTOPILOT, mode: "auto" as const, replyDelayMinutes: 0 };
  const base = { settings: auto, conversationAutopilot: false, bookingStatus: "confirmed", autoRepliesToday: 0, now, timeZone: "Europe/Oslo" };

  it("sender når sikkerheten er høy", () => {
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high", topic: "wifi" } }).action).toBe("send");
  });
  it("lager utkast når verten må se på det", () => {
    expect(decide({ ...base, ai: { needsHost: true, confidence: "high" } }).action).toBe("draft");
    expect(decide({ ...base, ai: { needsHost: false, confidence: "medium" } }).action).toBe("draft");
  });
  it("utkast-modus sender aldri", () => {
    expect(decide({ ...base, settings: { ...auto, mode: "draft" }, ai: { needsHost: false, confidence: "high", topic: "parking" } }).action).toBe("draft");
  });
  it("bryter per samtale kan ikke overstyre Forslag", () => {
    const d = decide({ ...base, settings: { ...auto, mode: "draft" }, conversationAutopilot: true, ai: { needsHost: false, confidence: "high", topic: "parking" } });
    expect(d.action).toBe("draft");
    expect(decide({ ...base, settings: { ...auto, mode: "off" }, conversationAutopilot: true, ai: { needsHost: false, confidence: "high", topic: "parking" } }).action).toBe("skip");
  });
  it("sender ikke automatisk uten bekreftet booking", () => {
    expect(decide({ ...base, bookingStatus: null, ai: { needsHost: false, confidence: "high", topic: "wifi" } }).action).toBe("draft");
    expect(decide({ ...base, bookingStatus: "inquiry", ai: { needsHost: false, confidence: "high", topic: "wifi" } }).action).toBe("draft");
  });
  it("halvautomatisk svarer bare på enkle spørsmål", () => {
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high", topic: "other" } }).action).toBe("draft");
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high" } }).action).toBe("draft");
    expect(decide({ ...base, ai: { needsHost: false, confidence: "high", topic: "checkin" } }).action).toBe("send");
  });
  it("respekterer daglig grense", () => {
    expect(decide({ ...base, autoRepliesToday: 6, ai: { needsHost: false, confidence: "high", topic: "parking" } }).action).toBe("draft");
  });
  it("utsetter i stille timer", () => {
    const night = new Date("2026-06-10T22:30:00Z"); // 00:30 i Oslo
    expect(inQuietHours(night, "Europe/Oslo", "23:00", "07:00")).toBe(true);
    const d = decide({
      ...base,
      now: night,
      settings: { ...auto, quietHoursStart: "23:00", quietHoursEnd: "07:00" },
      ai: { needsHost: false, confidence: "high", topic: "parking" },
    });
    expect(d.action).toBe("send");
    if (d.action === "send") expect(d.scheduledFor.toISOString()).toBe("2026-06-11T05:00:00.000Z");
  });
  it("deler adkomst bare nær innsjekk for bekreftet booking", () => {
    const b = { bookingStatus: "confirmed", checkIn: "2026-06-12", checkOut: "2026-06-15", daysBefore: 2 };
    expect(mayShareAccessInfo({ ...b, today: "2026-06-10" })).toBe(true);
    expect(mayShareAccessInfo({ ...b, today: "2026-06-05" })).toBe(false);
    expect(mayShareAccessInfo({ ...b, bookingStatus: "inquiry", today: "2026-06-11" })).toBe(false);
  });
});

describe("nivå per tema", () => {
  const settings = (v: object) => AutopilotSettingsInput.parse({ mode: "auto", replyDelayMinutes: 0, ...v });
  const ask = (s: ReturnType<typeof settings>, topic: string, text = "") =>
    decide({ settings: s, ai: { needsHost: false, confidence: "high", topic }, sensitive: isSensitive(text), bookingStatus: "confirmed", autoRepliesToday: 0, now, timeZone: "Europe/Oslo" }).action;

  it("eksisterende kunder beholder dagens oppførsel når ingenting er valgt", () => {
    const s = rowToSettings({ mode: "auto", min_confidence: "high", reply_delay_minutes: 0, max_auto_replies_per_day: 6, share_access_info_days_before: 2 });
    expect(TOPICS.filter((t) => topicLevel(s, t) === "auto")).toEqual([...SIMPLE_TOPICS]);
    expect(s.cleaning).toMatchObject({ remind: "off", questions: "off", delay: "off" });
  });
  it("kunden kan skru på flere temaer og skru av enkelte", () => {
    const s = settings({ topics: { equipment: "auto", wifi: "draft", parking: "off" } });
    expect([ask(s, "equipment"), ask(s, "wifi"), ask(s, "parking"), ask(s, "checkin")]).toEqual(["send", "draft", "skip", "send"]);
  });
  it("alt annet kan aldri sendes selv, uansett hva som er lagret", () => {
    expect(AutopilotSettingsInput.safeParse({ topics: { other: "auto" } }).success).toBe(false);
    for (const topic of ["other", "refund", undefined]) {
      expect(topicLevel({ mode: "auto", topics: { other: "auto" } as never }, topic)).toBe("draft");
    }
    expect(fromLevels({ ...presetLevels("most"), other: "auto" }).topics.other).toBe("draft");
  });
  it("klage, skade, refusjon og datoendring går til verten selv om AI-en mener det er et enkelt tema", () => {
    const s = settings(presetToSettings("most"));
    for (const text of ["Wifi virker ikke, vi vil ha refusjon", "Can we change the dates?", "Badstua er ødelagt", "Die Heizung ist kaputt", "The house is dirty", "Kan vi avbestille?", "Saunan kiuas on rikki", "Jag vill klaga, det är smutsigt", "It smells of gas"]) {
      expect(ask(s, "equipment", text), text).toBe("draft");
    }
    for (const text of ["Hva er wifi-passordet?", "Where can we park?", "Hvordan tenner vi opp i badstua?", "Missä voimme pysäköidä?", "Kan vi røyke på terrassen?"]) {
      expect(ask(s, "equipment", text), text).toBe("send");
    }
  });
  it("Forslag i innboksen stopper all sending, og valgene kommer tilbake etterpå", () => {
    const chosen = presetToSettings("most");
    expect(ask(settings({ ...chosen, mode: "draft" }), "wifi")).toBe("draft");
    expect(ask(settings({ ...chosen, mode: "auto" }), "area")).toBe("send");
  });
  it("ferdigvalgene kjennes igjen", () => {
    for (const p of PRESETS) expect(matchPreset(fromLevels(presetLevels(p)))).toBe(p);
    expect(matchPreset(settings({ topics: { wifi: "off" } }))).toBeNull();
  });
  it("lagring per eiendom, for flere om gangen, og tilbake til standarden (demo)", async () => {
    resetDemoLevels();
    await saveLevels("demo", { propertyIds: ["a", "b"], input: { topics: { wifi: "off" }, mode: "auto" } });
    // En enkel nivåbryter nullstiller ikke temaene.
    await saveLevels("demo", { propertyIds: ["a"], input: { mode: "draft" } });
    let l = await loadLevels("demo");
    expect(levelsFor(l, "a")).toMatchObject({ mode: "draft", topics: { wifi: "off" } });
    expect(levelsFor(l, "b").mode).toBe("auto");
    expect(levelsFor(l, "c")).toEqual(l.org);
    await saveLevels("demo", { propertyIds: ["a"], inherit: true, input: {} });
    l = await loadLevels("demo");
    expect(levelsFor(l, "a")).toEqual(l.org);
    await expect(saveLevels("demo", { propertyIds: [], input: { topics: { other: "auto" } } })).rejects.toThrow(/Ugyldige/);
    resetDemoLevels();
  });
});

describe("svar i databasen følger nivået", () => {
  type Row = Record<string, unknown>;
  /** Liten falsk databaseklient: nok til deliverDueReplies. */
  function fakeDb(topic: string | null, topics: object, mode = "auto") {
    const updates: Row[] = [];
    const deletes: string[] = [];
    const rows: Record<string, unknown> = {
      messages: [{ id: "m1", organization_id: "o", conversation_id: "c", body: "Hei", ai_topic: topic, created_at: "2026-06-10T11:00:00Z", scheduled_for: null }],
      conversations: { property_id: null, status: "open" },
      autopilot_settings: [{ property_id: null, mode, min_confidence: "high", reply_delay_minutes: 0, max_auto_replies_per_day: 6, share_access_info_days_before: 2, topics }],
    };
    const from = (table: string) => {
      const res = { data: rows[table], error: null, count: 0 };
      const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(res).then(ok) };
      for (const m of ["select", "eq", "neq", "in", "or", "is", "gt", "order", "limit"]) q[m] = () => q;
      q.maybeSingle = async () => res;
      q.update = (v: Row) => (updates.push(v), q);
      q.delete = () => (deletes.push(table), q);
      return q;
    };
    return { db: { from } as never, updates, deletes };
  }
  const run = async (f: ReturnType<typeof fakeDb>) => {
    const { deliverDueReplies } = await import("./service");
    const sent: string[] = [];
    const out = await deliverDueReplies(f.db, async (_id, text) => (sent.push(text), { status: "sent", error: null }), { now });
    return { out, sent };
  };

  it("sender når temaet fortsatt står på «sender selv»", async () => {
    expect((await run(fakeDb("area", { area: "auto" }))).sent).toEqual(["Hei"]);
  });
  it("holder igjen når kunden har skrudd ned temaet eller hovedbryteren i mellomtiden", async () => {
    for (const f of [fakeDb("wifi", { wifi: "draft" }), fakeDb("wifi", {}, "draft"), fakeDb(null, {})]) {
      const { out, sent } = await run(f);
      expect(sent).toEqual([]);
      expect(out.heldBack).toBe(1);
      expect(f.updates[0]).toMatchObject({ status: "draft" });
    }
  });
});

describe("rydding av morgenbriefer", () => {
  it("beholder 14 dager og sletter det som er eldre", async () => {
    const { briefCutoffDay, purgeOldBriefs } = await import("./service");
    expect(briefCutoffDay(new Date("2026-12-20T08:00:00Z"))).toBe("2026-12-06");
    const calls: { table: string; column: string; value: string }[] = [];
    const db = {
      from: (table: string) => ({
        delete: () => ({ lt: async (column: string, value: string) => (calls.push({ table, column, value }), { error: null, count: 3 }) }),
      }),
    };
    type Db = Parameters<typeof purgeOldBriefs>[0];
    const at = new Date("2026-12-20T08:00:00Z");
    expect(await purgeOldBriefs(db as unknown as Db, { now: at, force: true })).toBe(3);
    expect(calls).toEqual([{ table: "ai_briefs", column: "day", value: "2026-12-06" }]);
    // Samme time: hopper over. Etter en time: kjører igjen.
    expect(await purgeOldBriefs(db as unknown as Db, { now: new Date(at.getTime() + 10 * 60_000) })).toBeNull();
    expect(await purgeOldBriefs(db as unknown as Db, { now: new Date(at.getTime() + 61 * 60_000) })).toBe(3);
    expect(calls).toHaveLength(2);
  });

  it("kaster ikke når databasen feiler", async () => {
    const { purgeOldBriefs } = await import("./service");
    const db = { from: () => ({ delete: () => ({ lt: async () => ({ error: { message: "nede" }, count: null }) }) }) };
    type Db = Parameters<typeof purgeOldBriefs>[0];
    expect(await purgeOldBriefs(db as unknown as Db, { force: true })).toBeNull();
  });
});
