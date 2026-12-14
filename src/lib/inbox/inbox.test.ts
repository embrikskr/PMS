import { describe, expect, it, vi } from "vitest";
import { ChannexClient } from "@/lib/channels/channex/client";
import { MemoryChannelStore } from "@/lib/channels/memory-store";
import { MemoryInboxStore } from "./memory-store";
import { chooseMedium, handleInboundEmail, handleInboundSms, ingest, sendMessage, syncChannexThread, type InboxDeps } from "./service";
import { createChannexTransport } from "./transports/channex";
import { createPostmarkTransport, fromPostmarkInbound, htmlToText, stripQuotedReply } from "./transports/email";
import { createTwilioTransport, normalizePhone, twilioSignature, verifyTwilioSignature } from "./transports/sms";
import type { MessageTransport } from "./transports/transport";
import type { ConversationRecord } from "./types";

const fakeTransport = (medium: MessageTransport["medium"], fail = false) => {
  const sent: string[] = [];
  const t: MessageTransport = {
    medium,
    async send({ text }) {
      if (fail) throw new Error("nede");
      sent.push(text);
      return { externalMessageId: `${medium}-${sent.length}` };
    },
  };
  return { t, sent };
};

function deps(over: Partial<InboxDeps> = {}): InboxDeps & { store: MemoryInboxStore } {
  return { store: new MemoryInboxStore(), transports: {}, ...over } as InboxDeps & { store: MemoryInboxStore };
}

describe("ingest", () => {
  it("lager samtale og gjest, og hopper over duplikater", async () => {
    const d = deps();
    const msg = {
      organizationId: "org", medium: "email" as const, channel: "direct" as const, threadKey: "email:kari@example.com",
      externalMessageId: "<1@x>", direction: "inbound" as const, from: { name: "Kari N", email: "kari@example.com" },
      subject: "Parkering?", body: "Hei!", sentAt: "2027-01-01T10:00:00Z",
    };
    const a = await ingest(d, msg);
    const b = await ingest(d, msg);
    expect(a.status).toBe("stored");
    expect(b.status).toBe("duplicate");
    expect(d.store.messages).toHaveLength(1);
    const conv = d.store.conversations.get(a.conversationId)!;
    expect(conv.guestId).toBeTruthy();
    const second = await ingest(d, { ...msg, externalMessageId: "<2@x>", body: "Hallo igjen" });
    expect(second.conversationId).toBe(a.conversationId);
    expect(d.store.guests.size).toBe(1);
  });
});

describe("sendMessage", () => {
  async function seeded(transports: InboxDeps["transports"], lastMedium: "email" | "sms" | "channel" = "email") {
    const d = deps({ transports });
    const key = lastMedium === "channel" ? "cx:T1" : lastMedium === "sms" ? "sms:+4790000000" : "email:kari@example.com";
    const r = await ingest(d, {
      organizationId: "org", medium: lastMedium, channel: lastMedium === "channel" ? "airbnb" : "direct", threadKey: key,
      externalMessageId: "in-1", direction: "inbound", from: { email: "kari@example.com", phone: "+4790000000" },
      body: "Hei", sentAt: "2027-01-01T10:00:00Z",
    });
    return { d, convId: r.conversationId };
  }

  it("svarer på samme vei som gjesten skrev", async () => {
    const email = fakeTransport("email");
    const sms = fakeTransport("sms");
    const { d, convId } = await seeded({ email: email.t, sms: sms.t }, "sms");
    const res = await sendMessage(d, convId, "  Velkommen!  ", { userId: "u1" });
    expect(res).toMatchObject({ status: "sent", medium: "sms", error: null });
    expect(sms.sent).toEqual(["Velkommen!"]);
    expect(email.sent).toEqual([]);
    const out = d.store.messages.at(-1)!;
    expect(out).toMatchObject({ direction: "outbound", senderType: "user", senderUserId: "u1", externalMessageId: "sms-1" });
  });

  it("automasjon kan be om SMS og merkes som system med mal", async () => {
    const email = fakeTransport("email");
    const sms = fakeTransport("sms");
    const { d, convId } = await seeded({ email: email.t, sms: sms.t }, "email");
    const res = await sendMessage(d, convId, "Koden er 1234", { senderType: "system", preferredMedium: "sms", templateId: "tpl1" });
    expect(res.medium).toBe("sms");
    expect(d.store.messages.at(-1)).toMatchObject({ senderType: "system", templateId: "tpl1" });
    const fallback = await sendMessage(d, convId, "Hei", { preferredMedium: "channel" });
    expect(fallback.medium).toBe("email");
  });

  it("lagrer feilet melding med feiltekst", async () => {
    const { d, convId } = await seeded({ email: fakeTransport("email", true).t });
    const res = await sendMessage(d, convId, "Hei");
    expect(res).toMatchObject({ status: "failed", error: "nede" });
    expect(d.store.messages.at(-1)?.status).toBe("failed");
  });

  it("feiler tydelig når ingen vei er satt opp", async () => {
    const { d, convId } = await seeded({});
    const res = await sendMessage(d, convId, "Hei");
    expect(res.status).toBe("failed");
    expect(res.error).toMatch(/Ingen måte/);
  });

  it("nekter tom melding og samtale i annen organisasjon", async () => {
    const { d, convId } = await seeded({ email: fakeTransport("email").t });
    await expect(sendMessage(d, convId, "   ")).rejects.toMatchObject({ status: 400 });
    await expect(sendMessage(d, convId, "Hei", { organizationId: "annen" })).rejects.toMatchObject({ status: 404 });
  });

  it("velger kanaltråd før e-post når gjesten ikke har skrevet", () => {
    const conv = { threadKey: "cx:1" } as ConversationRecord;
    const all = { channel: fakeTransport("channel").t, email: fakeTransport("email").t };
    expect(chooseMedium(conv, null, { email: "a@b.no", phone: null }, all)).toBe("channel");
    expect(chooseMedium({ threadKey: null } as ConversationRecord, null, { email: "a@b.no", phone: null }, all)).toBe("email");
  });
});

describe("e-post (Postmark)", () => {
  it("fjerner sitert tekst og HTML", () => {
    expect(stripQuotedReply("Takk!\n\nDen 1. jan. 2027 kl. 10:00 skrev Vert <x@y>:\n> gammel")).toBe("Takk!");
    expect(stripQuotedReply("Hei\nOn Mon, Jan 1, 2027 at 10:00 Host wrote:\n> old")).toBe("Hei");
    expect(htmlToText("<p>Hei&nbsp;der</p><p>Linje 2<br>3</p>")).toBe("Hei der\nLinje 2\n3");
  });

  it("ruter svar til samtalen via c_<id> og ny e-post via rute", async () => {
    const d = deps();
    const conv = await d.store.createConversation({ organizationId: "org", channel: "direct", threadKey: "email:kari@example.com", subject: "Hei", guestId: null, bookingId: null, propertyId: "p1" });
    const reply = await handleInboundEmail(d, {
      FromFull: { Email: "Kari@Example.com", Name: "Kari" }, MailboxHash: `c_${conv.id}`, Subject: "Re: Hei",
      TextBody: "Ja takk\n\n> sitat", MessageID: "abc", Headers: [{ Name: "Message-ID", Value: "<m1@mail>" }],
    });
    expect(reply).toMatchObject({ status: "stored", conversationId: conv.id });
    expect(d.store.messages[0]).toMatchObject({ body: "Ja takk", externalMessageId: "<m1@mail>", medium: "email" });

    d.store.routes.push({ medium: "email", address: "post@hytta.no", organizationId: "org2", propertyId: null });
    const fresh = await handleInboundEmail(d, { From: "ny@gjest.no", ToFull: [{ Email: "Post@Hytta.no" }], TextBody: "Ledig i påsken?", MessageID: "x2" });
    expect(fresh?.status).toBe("stored");
    expect(d.store.conversations.get(fresh!.conversationId)?.organizationId).toBe("org2");

    expect(await handleInboundEmail(d, { From: "spam@x.no", ToFull: [{ Email: "ukjent@x.no" }], TextBody: "hei" })).toBeNull();
  });

  it("sender med Reply-To til samtalen og tråder svaret", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ MessageID: "pm-1", ErrorCode: 0 }));
    const t = createPostmarkTransport({ serverToken: "tok", from: "Northyhost <post@northyhost.com>", inboundAddress: "abc@inbound.postmarkapp.com", fetchImpl: fetchImpl as unknown as typeof fetch });
    const res = await t.send({
      conversation: { id: "C1", subject: "Parkering" } as ConversationRecord,
      guest: { id: "g", email: "kari@example.com", phone: null, firstName: "Kari" },
      text: "Hei Kari",
      replyToExternalId: "<m1@mail>",
    });
    expect(res.externalMessageId).toBe("pm:pm-1");
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ To: "kari@example.com", ReplyTo: "abc+c_C1@inbound.postmarkapp.com", Subject: "Re: Parkering" });
    expect(body.Headers).toContainEqual({ Name: "In-Reply-To", Value: "<m1@mail>" });
    expect((init.headers as Record<string, string>)["x-postmark-server-token"]).toBe("tok");
  });

  it("leser HTML-only e-post", () => {
    const m = fromPostmarkInbound({ From: "a@b.no", HtmlBody: "<div>Hei</div>" }, { organizationId: "o" });
    expect(m.body).toBe("Hei");
  });
});

describe("SMS (Twilio)", () => {
  it("normaliserer norske nummer", () => {
    expect(normalizePhone("900 00 000")).toBe("+4790000000");
    expect(normalizePhone("004790000000")).toBe("+4790000000");
    expect(normalizePhone("+46 70 123 45 67")).toBe("+46701234567");
    expect(normalizePhone("abc")).toBeNull();
  });

  it("sjekker signatur", () => {
    const params = { From: "+4790000000", Body: "Hei", To: "+4741000000" };
    const sig = twilioSignature("tok", "https://app.northyhost.com/api/inbox/sms/inbound", params);
    expect(verifyTwilioSignature("tok", "https://app.northyhost.com/api/inbox/sms/inbound", params, sig)).toBe(true);
    expect(verifyTwilioSignature("tok", "https://app.northyhost.com/api/inbox/sms/inbound", { ...params, Body: "Hack" }, sig)).toBe(false);
    expect(verifyTwilioSignature("tok", "https://x", params, null)).toBe(false);
  });

  it("ruter innkommende SMS på mottakernummer", async () => {
    const d = deps();
    d.store.routes.push({ medium: "sms", address: "+4741000000", organizationId: "org", propertyId: null });
    const r = await handleInboundSms(d, { From: "+4790000000", To: "+4741000000", Body: "Kommer 22", MessageSid: "SM1" });
    expect(r?.status).toBe("stored");
    expect(d.store.messages[0]).toMatchObject({ body: "Kommer 22", medium: "sms", externalMessageId: "tw:SM1" });
    expect(await handleInboundSms(d, { From: "+4790000000", To: "+4799999999", Body: "x" })).toBeNull();
  });

  it("sender via Twilio med Basic auth", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ sid: "SM9" }, { status: 201 }));
    const t = createTwilioTransport({ accountSid: "AC1", authToken: "tok", from: "+4741000000", fetchImpl: fetchImpl as unknown as typeof fetch });
    const res = await t.send({ conversation: { threadKey: "sms:+4790000000" } as ConversationRecord, guest: null, text: "Hei", replyToExternalId: null });
    expect(res.externalMessageId).toBe("tw:SM9");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/Accounts/AC1/Messages.json");
    expect(String(init.body)).toBe("To=%2B4790000000&From=%2B4741000000&Body=Hei");
  });
});

describe("Channex-meldinger", () => {
  function channexFetch() {
    const calls: { url: string; body?: string }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: init.body as string | undefined });
      if (url.endsWith("/message_threads/T1")) {
        return Response.json({ data: { id: "T1", type: "message_thread", attributes: { title: "Ola Nordmann", provider: "Airbnb" }, relationships: { property: { data: { id: "P1" } }, booking: { data: { id: "CXB1" } } } } });
      }
      if (url.endsWith("/message_threads/T1/messages") && init.method === "GET") {
        return Response.json({ data: [
          { id: "M2", type: "message", attributes: { message: "Svar fra vert i Airbnb-appen", sender: "property", inserted_at: "2027-01-01T11:00:00Z" } },
          { id: "M1", type: "message", attributes: { message: "Hvor er nøkkelen?", sender: "guest", inserted_at: "2027-01-01T10:00:00Z" } },
        ] });
      }
      if (url.endsWith("/message_threads/T1/messages")) {
        return Response.json({ data: { id: "M3", type: "message", attributes: {} } });
      }
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;
    return { client: new ChannexClient({ apiKey: "k", fetchImpl, sleep: async () => {} }), calls };
  }

  it("henter tråden, kobler booking og lagrer begge retninger i rekkefølge", async () => {
    const { client } = channexFetch();
    const channels = new MemoryChannelStore();
    channels.addConnection({ id: "c", organizationId: "org", propertyId: "prop", unitId: "u", provider: "channex", channel: "airbnb", enabled: true, channexPropertyId: "P1" });
    const d = deps({ channex: { client, channels } });
    d.store.channexBookings.push({ organizationId: "org", channexBookingId: "CXB1", id: "B1", guestId: "G1", propertyId: "prop" });

    expect(await syncChannexThread(d, "T1")).toEqual({ stored: 2 });
    expect(await syncChannexThread(d, "T1")).toEqual({ stored: 0 });
    const conv = [...d.store.conversations.values()][0];
    expect(conv).toMatchObject({ channel: "airbnb", threadKey: "cx:T1", bookingId: "B1", propertyId: "prop", guestId: null });
    expect(d.store.messages.map((m) => [m.direction, m.body])).toEqual([
      ["inbound", "Hvor er nøkkelen?"],
      ["outbound", "Svar fra vert i Airbnb-appen"],
    ]);
  });

  it("svarer i Channex-tråden", async () => {
    const { client, calls } = channexFetch();
    const t = createChannexTransport(client);
    const res = await t.send({ conversation: { threadKey: "cx:T1" } as ConversationRecord, guest: null, text: "Under matta", replyToExternalId: null });
    expect(res.externalMessageId).toBe("cx:M3");
    expect(JSON.parse(calls.at(-1)!.body!)).toEqual({ message: { message: "Under matta" } });
  });
});
