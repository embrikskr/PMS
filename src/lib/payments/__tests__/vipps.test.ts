import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { normalizePhone, verifyVippsWebhook, vippsReference, VippsClient } from "../vipps";
import { snapshotFromVipps } from "../providers";

function sign(secret: string, path: string, host: string, body: string, date = new Date().toUTCString()) {
  const hash = createHash("sha256").update(body).digest("base64");
  const sig = createHmac("sha256", secret).update(`POST\n${path}\n${date};${host};${hash}`).digest("base64");
  return { date, contentSha256: hash, authorization: `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${sig}` };
}

describe("verifyVippsWebhook", () => {
  const body = JSON.stringify({ reference: "fj-abc-1", name: "AUTHORIZED" });
  const base = { secret: "hemmelig", method: "POST", pathAndQuery: "/api/webhooks/vipps", host: "northguest.com", body };

  it("godtar gyldig signatur", () => {
    expect(verifyVippsWebhook({ ...base, headers: sign("hemmelig", base.pathAndQuery, base.host, body) })).toEqual({ ok: true });
  });
  it("avviser feil hemmelighet", () => {
    expect(verifyVippsWebhook({ ...base, headers: sign("feil", base.pathAndQuery, base.host, body) }).ok).toBe(false);
  });
  it("avviser endret innhold", () => {
    expect(verifyVippsWebhook({ ...base, body: body + " ", headers: sign("hemmelig", base.pathAndQuery, base.host, body) }).ok).toBe(false);
  });
  it("avviser gamle meldinger", () => {
    const old = new Date(Date.now() - 60 * 60_000).toUTCString();
    expect(verifyVippsWebhook({ ...base, headers: sign("hemmelig", base.pathAndQuery, base.host, body, old) }).ok).toBe(false);
  });
});

describe("hjelpere", () => {
  it("normaliserer telefonnummer", () => {
    expect(normalizePhone("+47 912 34 567")).toBe("4791234567");
    expect(normalizePhone("91234567")).toBe("4791234567");
    expect(normalizePhone("0045 12345678")).toBe("4512345678");
  });
  it("lager gyldig referanse", () => {
    const ref = vippsReference("b7c1e0a2-1f1d-4c55-9a1e-6f0c2d9e1a01", 2);
    expect(ref).toMatch(/^[a-zA-Z0-9-]{8,50}$/);
  });
});

describe("snapshotFromVipps", () => {
  const agg = (a: number, c: number, r: number, x = 0) => ({
    authorizedAmount: { currency: "NOK", value: a },
    capturedAmount: { currency: "NOK", value: c },
    refundedAmount: { currency: "NOK", value: r },
    cancelledAmount: { currency: "NOK", value: x },
  });
  const v = (state: "CREATED" | "AUTHORIZED" | "ABORTED" | "EXPIRED" | "TERMINATED", a: ReturnType<typeof agg>) => ({
    reference: "r",
    state,
    amount: { currency: "NOK", value: 1000 },
    aggregate: a,
  });
  it("mapper tilstander", () => {
    expect(snapshotFromVipps(v("CREATED", agg(0, 0, 0)), 1000).status).toBe("pending");
    expect(snapshotFromVipps(v("AUTHORIZED", agg(1000, 0, 0)), 1000).status).toBe("authorized");
    expect(snapshotFromVipps(v("AUTHORIZED", agg(1000, 1000, 0)), 1000).status).toBe("paid");
    expect(snapshotFromVipps(v("AUTHORIZED", agg(1000, 1000, 400)), 1000).status).toBe("partially_refunded");
    expect(snapshotFromVipps(v("AUTHORIZED", agg(1000, 1000, 1000)), 1000).status).toBe("refunded");
    expect(snapshotFromVipps(v("ABORTED", agg(0, 0, 0)), 1000).status).toBe("cancelled");
    expect(snapshotFromVipps(v("EXPIRED", agg(0, 0, 0)), 1000).status).toBe("expired");
  });
});

describe("VippsClient", () => {
  it("henter token og sender riktige hoder ved opprettelse", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (url.endsWith("/accesstoken/get")) return new Response(JSON.stringify({ access_token: "tok", expires_in: "3600" }));
      return new Response(JSON.stringify({ redirectUrl: "https://apitest.vipps.no/x", reference: "fj-1-1" }));
    }) as unknown as typeof fetch;
    const cfg = {
      enabled: true,
      env: "test",
      baseUrl: "https://apitest.vipps.no",
      clientId: "cid",
      clientSecret: "sec",
      subscriptionKey: "sub",
      defaultMsn: "123456",
      webhookSecret: "",
      systemName: "northguest",
      systemVersion: "0.1.0",
    };
    const res = await new VippsClient(cfg, fakeFetch).createPayment("123456", {
      reference: "fj-1-1",
      amount: 49900,
      currency: "NOK",
      returnUrl: "https://northguest.com/betal/1/kvittering",
      description: "Hytte",
      phoneNumber: "91234567",
    });
    expect(res.redirectUrl).toContain("vipps");
    const create = calls[1];
    expect(create.url).toBe("https://apitest.vipps.no/epayment/v1/payments");
    const h = create.init.headers as Record<string, string>;
    expect(h.Authorization).toBe("Bearer tok");
    expect(h["Merchant-Serial-Number"]).toBe("123456");
    expect(h["Idempotency-Key"]).toBe("create-fj-1-1");
    const body = JSON.parse(create.init.body as string);
    expect(body).toMatchObject({ amount: { value: 49900, currency: "NOK" }, userFlow: "WEB_REDIRECT", customer: { phoneNumber: "4791234567" } });
  });
});
