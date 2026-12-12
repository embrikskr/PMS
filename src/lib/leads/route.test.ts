import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/leads/route";
import { resetLeadLimits } from "./rate-limit";
import { clearMemoryLeads, listLeads } from "./store";
import { clearDemoOutbox } from "@/lib/email";

const post = (body: unknown, ip = "5.5.5.5") =>
  POST(new Request("http://localhost/api/leads", { method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }));

const valid = { kind: "kontakt", navn: "Ola", epost: "ola@example.com", emne: "Support", melding: "Hei" };

describe("POST /api/leads", () => {
  beforeEach(() => {
    resetLeadLimits();
    clearMemoryLeads();
    clearDemoOutbox();
  });

  it("tar imot et gyldig skjema og lagrer det", async () => {
    const res = await post(valid);
    expect(res.status).toBe(201);
    expect(await listLeads()).toHaveLength(1);
  });

  it("svarer 400 med feltnavn ved ugyldig skjema og lagrer ingenting", async () => {
    const res = await post({ ...valid, epost: "ikke-epost" });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ field: "epost" });
    expect((await post("{ikke json")).status).toBe(400);
    expect(await listLeads()).toHaveLength(0);
  });

  it("later som det gikk bra for roboter, men lagrer ikke", async () => {
    const res = await post({ ...valid, nettside: "http://spam" });
    expect(res.status).toBe(200);
    expect(await listLeads()).toHaveLength(0);
  });

  it("stopper etter fem innsendinger fra samme IP", async () => {
    for (let i = 0; i < 5; i++) expect((await post(valid, "7.7.7.7")).status).toBe(201);
    expect((await post(valid, "7.7.7.7")).status).toBe(429);
    expect((await post(valid, "8.8.8.8")).status).toBe(201);
  });

  it("avviser for store skjema", async () => {
    expect((await post({ ...valid, melding: "a".repeat(30_000) })).status).toBe(413);
  });
});
