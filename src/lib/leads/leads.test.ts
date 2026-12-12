import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { HONEYPOT_FIELD, parseLead } from "./validate";
import { allowLead, clientIp, resetLeadLimits } from "./rate-limit";
import { clearMemoryLeads, listLeads } from "./store";
import { leadLines, submitLead } from "./service";
import { clearDemoOutbox, demoOutbox } from "@/lib/email";

const base = { kind: "kontakt", navn: "Kari Nordmann", epost: "Kari@Example.com", melding: "Hei!\nJeg lurer på noe." };

describe("parseLead", () => {
  it("godtar et gyldig kontaktskjema og rydder feltene", () => {
    const r = parseLead({ ...base, emne: " Support ", land: "Norge", ukjent: "x" });
    expect(r.ok).toBe(true);
    if (!r.ok || !r.lead) throw new Error("forventet lead");
    expect(r.lead).toMatchObject({ kind: "kontakt", name: "Kari Nordmann", email: "kari@example.com", topic: "Support", units: null, meta: { land: "Norge" } });
    expect(r.lead.message).toContain("\n");
  });

  it("avviser ugyldig type, manglende navn og ugyldig e-post", () => {
    expect(parseLead({ ...base, kind: "annet" }).ok).toBe(false);
    expect(parseLead({ ...base, navn: " " })).toMatchObject({ ok: false, field: "navn" });
    expect(parseLead({ ...base, epost: "kari@" })).toMatchObject({ ok: false, field: "epost" });
    expect(parseLead({ ...base, epost: "a@b.no\nBcc: x@y.no" })).toMatchObject({ ok: false, field: "epost" });
    expect(parseLead(null).ok).toBe(false);
    expect(parseLead([]).ok).toBe(false);
  });

  it("håndhever maks lengder", () => {
    expect(parseLead({ ...base, navn: "a".repeat(121) })).toMatchObject({ ok: false, field: "navn" });
    expect(parseLead({ ...base, melding: "a".repeat(4001) })).toMatchObject({ ok: false, field: "melding" });
  });

  it("fjerner linjeskift fra enkeltlinjefelt", () => {
    const r = parseLead({ ...base, navn: "Kari\r\nBcc: x@y.no" });
    if (!r.ok || !r.lead) throw new Error("forventet lead");
    expect(r.lead.name).toBe("Kari Bcc: x@y.no");
  });

  it("krever melding for kontakt, enheter for demo/tilbud og firma for partner", () => {
    expect(parseLead({ ...base, melding: "" })).toMatchObject({ ok: false, field: "melding" });
    expect(parseLead({ ...base, kind: "demo", melding: "" })).toMatchObject({ ok: false, field: "enheter" });
    expect(parseLead({ ...base, kind: "tilbud", enheter: "0" })).toMatchObject({ ok: false, field: "enheter" });
    expect(parseLead({ ...base, kind: "tilbud", enheter: "2,5" })).toMatchObject({ ok: false, field: "enheter" });
    expect(parseLead({ ...base, kind: "partner" })).toMatchObject({ ok: false, field: "firma" });
    const ok = parseLead({ ...base, kind: "tilbud", enheter: "12", pakke: "proff" });
    expect(ok).toMatchObject({ ok: true, lead: { units: 12, meta: { pakke: "proff" } } });
  });

  it("stopper roboter som fyller ut det skjulte feltet", () => {
    const r = parseLead({ ...base, [HONEYPOT_FIELD]: "https://spam.example" });
    expect(r).toMatchObject({ ok: true, lead: null, spam: true });
  });
});

describe("allowLead", () => {
  beforeEach(() => resetLeadLimits());

  it("slipper gjennom fem per IP i vinduet og åpner igjen etterpå", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) expect(allowLead("1.1.1.1", t0 + i)).toBe(true);
    expect(allowLead("1.1.1.1", t0 + 10)).toBe(false);
    expect(allowLead("2.2.2.2", t0 + 10)).toBe(true);
    expect(allowLead("1.1.1.1", t0 + 10 * 60 * 1000 + 5)).toBe(true);
  });

  it("leser IP fra x-forwarded-for", () => {
    expect(clientIp(new Request("http://x", { headers: { "x-forwarded-for": "9.9.9.9, 10.0.0.1" } }))).toBe("9.9.9.9");
    expect(clientIp(new Request("http://x"))).toBe("ukjent");
  });
});

describe("submitLead (demomodus, uten Supabase)", () => {
  beforeEach(() => {
    clearMemoryLeads();
    clearDemoOutbox();
    delete process.env.LEADS_EMAIL;
    delete process.env.ALERT_EMAIL;
  });

  const lead = () => {
    const r = parseLead({ ...base, kind: "demo", enheter: "4", telefon: "+47 900 00 000" });
    if (!r.ok || !r.lead) throw new Error("forventet lead");
    return r.lead;
  };

  it("lagrer i minnet og sender kvittering til innsenderen", async () => {
    const res = await submitLead(lead(), { locale: "nb" });
    expect(res).toMatchObject({ ok: true, stored: true, receipt: true });
    const saved = await listLeads({ kind: "demo" });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ email: "kari@example.com", units: 4, locale: "nb", status: "new" });
    const receipt = demoOutbox().find((m) => m.tag === "lead-receipt");
    expect([receipt?.to].flat()).toEqual(["kari@example.com"]);
    // Kvitteringen skal ikke gjenta innsenderens tekst.
    expect(receipt?.text).not.toContain("Jeg lurer på noe");
  });

  it("sender varsel til intern innboks med replyTo satt til innsenderen", async () => {
    process.env.LEADS_EMAIL = "salg@example.com";
    await submitLead(lead());
    const mail = demoOutbox().find((m) => m.tag === "lead-demo");
    expect([mail?.to].flat()).toEqual(["salg@example.com"]);
    expect(mail?.replyTo).toBe("kari@example.com");
    expect(mail?.text).toContain("Antall enheter: 4");
    expect(mail?.html).not.toContain("<script");
  });

  it("escaper HTML i varselet", async () => {
    process.env.LEADS_EMAIL = "salg@example.com";
    const r = parseLead({ ...base, melding: "<script>alert(1)</script>" });
    if (!r.ok || !r.lead) throw new Error("forventet lead");
    await submitLead(r.lead);
    const mail = demoOutbox().find((m) => m.tag === "lead-kontakt");
    expect(mail?.html).toContain("&lt;script&gt;");
    expect(mail?.html).not.toContain("<script>");
  });

  it("leadLines tar med ekstra felt med norske ledetekster", () => {
    const r = parseLead({ ...base, kind: "partner", firma: "Vask AS", type: "Renhold" });
    if (!r.ok || !r.lead) throw new Error("forventet lead");
    expect(leadLines(r.lead)).toContainEqual(["Type partner", "Renhold"]);
    expect(leadLines(r.lead)).toContainEqual(["Firma", "Vask AS"]);
  });
});
