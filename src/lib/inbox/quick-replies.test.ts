import { describe, expect, it } from "vitest";
import { summaryIsStale } from "./ai-cache";
import { DEFAULT_QUICK_REPLIES, fillQuickReply, hasUnfilled, missingMarker, validateQuickReply } from "./quick-replies";
import { MemoryQuickReplyStore } from "./quick-reply-store";
import { chooseMedium } from "./service";
import { describeSend } from "./send-mode";
import type { ConversationRecord } from "./types";

const ctx = {
  guestFirstName: "Ingrid",
  checkIn: "2026-12-18",
  checkOut: "2026-12-20",
  checkInTime: "16:00",
  checkOutTime: "11:00",
  propertyName: "Fjordhytta",
  address: "Fjordvegen 12, 6899 Balestrand",
};

describe("hurtigsvar: variabler", () => {
  it("fyller ut det vi vet", () => {
    const r = fillQuickReply("Hei {{gjest.fornavn}}! Innsjekk {{innsjekk}} fra kl. {{ innsjekktid }} i {{eiendom.navn}}, {{adresse}}.", ctx);
    expect(r.text).toBe("Hei Ingrid! Innsjekk fredag 18. desember fra kl. 16:00 i Fjordhytta, Fjordvegen 12, 6899 Balestrand.");
    expect(r.missing).toEqual([]);
    expect(hasUnfilled(r.text)).toBe(false);
  });

  it("finner aldri på en dørkode: uten ekte kode blir feltet en tydelig markør", () => {
    const r = fillQuickReply("Dørkoden er {{dørkode}}.", ctx);
    expect(r.text).toBe("Dørkoden er [FYLL INN: dørkode].");
    expect(r.missing).toEqual(["dørkode"]);
    expect(r.text).not.toMatch(/\d/);
    expect(r.text).not.toContain("4821");
    expect(hasUnfilled(r.text)).toBe(true);
    // Tom streng og mellomrom er heller ikke en kode.
    expect(fillQuickReply("{{dørkode}}", { ...ctx, doorCode: "  " }).text).toBe(missingMarker("dørkode"));
  });

  it("bruker koden fra smartlåsen når den finnes", () => {
    const r = fillQuickReply("Dørkoden er {{dørkode}}.", { ...ctx, doorCode: "739104" });
    expect(r.text).toBe("Dørkoden er 739104.");
    expect(hasUnfilled(r.text)).toBe(false);
  });

  it("wifi krever både navn og passord", () => {
    expect(fillQuickReply("{{wifi}}", { wifiName: "Hytta" }).missing).toEqual(["wifi"]);
    expect(fillQuickReply("{{wifi}}", { wifiName: "Hytta", wifiPassword: "sogn2026" }).text).toBe("Hytta, passord: sogn2026");
  });

  it("ukjente variabler sendes aldri som {{...}}", () => {
    const r = fillQuickReply("Hei {{gjest.etternavn}} og {{guide_lenke}}", {});
    expect(r.unknown).toEqual(["gjest.etternavn"]);
    expect(r.text).not.toContain("{{");
    expect(hasUnfilled(r.text)).toBe(true);
    expect(hasUnfilled("Koden er {{dørkode}}")).toBe(true);
  });

  it("standardsettet har ingen koder eller tall, bare variabler", () => {
    expect(DEFAULT_QUICK_REPLIES.length).toBeGreaterThan(2);
    for (const r of DEFAULT_QUICK_REPLIES) {
      expect(r.body.replace(/\{\{[^}]*\}\}/g, "")).not.toMatch(/\d/);
      expect(validateQuickReply(r).ok).toBe(true);
    }
  });

  it("validerer tittel, tekst og variabler", () => {
    expect(validateQuickReply({ title: "", body: "x" }).ok).toBe(false);
    expect(validateQuickReply({ title: "x", body: "" }).ok).toBe(false);
    expect(validateQuickReply({ title: "x", body: "{{finnes.ikke}}" })).toMatchObject({ ok: false });
    expect(validateQuickReply({ title: " Wifi ", body: "{{wifi}}", language: "nb" })).toEqual({ ok: true, value: { title: "Wifi", body: "{{wifi}}", language: "nb" } });
  });
});

describe("hurtigsvar: lager i minnet", () => {
  it("nye organisasjoner får standardsettet, og kan endre, sortere og slette", async () => {
    const store = new MemoryQuickReplyStore("org-a", new Map());
    const initial = await store.list();
    expect(initial.map((r) => r.title)).toEqual(DEFAULT_QUICK_REPLIES.map((r) => r.title));

    const created = await store.create({ title: "Parkering", body: "Parkering ved {{adresse}}." });
    expect((await store.list()).at(-1)?.id).toBe(created.id);

    await store.update(created.id, { title: "Parkering 2", body: "Ny tekst" });
    await store.reorder([created.id, ...initial.map((r) => r.id)]);
    const sorted = await store.list();
    expect(sorted[0]).toMatchObject({ title: "Parkering 2", body: "Ny tekst" });

    for (const r of sorted) await store.remove(r.id);
    // Sletter verten alt, kommer ikke standardsettet tilbake.
    expect(await store.list()).toEqual([]);
  });

  it("holder organisasjoner adskilt", async () => {
    const state = new Map();
    const a = new MemoryQuickReplyStore("a", state);
    const b = new MemoryQuickReplyStore("b", state);
    await a.create({ title: "Bare A", body: "x" });
    expect((await b.list()).some((r) => r.title === "Bare A")).toBe(false);
  });
});

describe("hvordan et svar sendes", () => {
  it("direktebooking: e-post med vertens adresse som svaradresse", () => {
    const s = describeSend({ channel: "direct", hasChannelThread: false, channelSendingAvailable: false, guestEmail: "gjest@example.com", hostEmail: "vert@example.com" });
    expect(s).toMatchObject({ mode: "email", to: "gjest@example.com", replyTo: "vert@example.com" });
    if (s.mode === "email") expect(s.note).toContain("vert@example.com");
  });
  it("direktebooking uten e-post kan ikke sendes", () => {
    expect(describeSend({ channel: "direct", hasChannelThread: false, channelSendingAvailable: true, guestEmail: null }).mode).toBe("none");
  });
  it("kanalgjest med Channex sendes via kanalen", () => {
    expect(describeSend({ channel: "airbnb", hasChannelThread: true, channelSendingAvailable: true, guestEmail: "x@guest.airbnb.com" })).toMatchObject({ mode: "channel", label: "Airbnb" });
  });
  it("kanalgjest uten Channex (iCal): ærlig beskjed og lenke, aldri e-post", () => {
    const s = describeSend({ channel: "airbnb", hasChannelThread: false, channelSendingAvailable: false, guestEmail: "x@guest.airbnb.com" });
    expect(s).toMatchObject({ mode: "none", externalLabel: "Svar i Airbnb" });
    if (s.mode === "none") expect(s.externalUrl).toContain("airbnb.com");
  });
  it("sendingen velger aldri e-post eller SMS for kanalgjester", () => {
    const t = { medium: "email" as const, send: async () => ({ externalMessageId: null }) };
    const conv = { channel: "booking", threadKey: null } as ConversationRecord;
    expect(chooseMedium(conv, "email", { email: "a@b.no", phone: "+4790000000" }, { email: t, sms: { ...t, medium: "sms" } })).toBeNull();
    expect(chooseMedium({ channel: "direct", threadKey: null } as ConversationRecord, null, { email: "a@b.no", phone: null }, { email: t })).toBe("email");
  });
});

describe("samtale-sammendrag", () => {
  it("er utdatert når det har kommet nye meldinger", () => {
    expect(summaryIsStale(null, 3)).toBe(true);
    expect(summaryIsStale({ messageCount: 8 }, 8)).toBe(false);
    expect(summaryIsStale({ messageCount: 8 }, 9)).toBe(true);
  });
});
