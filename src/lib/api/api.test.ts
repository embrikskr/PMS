import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "./cursor";
import { cleanScopes, generateKey, hashKey, hasScope, keyFromHeader } from "./keys";
import { openApiDocument } from "./openapi";
import { handleApi } from "./router";
import { routes } from "./routes";
import { BookingCreate, CalendarUpdate } from "./schemas";
import { toBooking } from "./serialize";
import { checkWebhookUrl, isPublicIp } from "./webhooks/send";
import { sign, verify } from "./webhooks/sign";

const ID = "7f1c0000-0000-4000-8000-000000000001";

describe("nøkler", () => {
  it("lager nøkler vi kjenner igjen, og lagrer bare hashen", () => {
    const k = generateKey();
    expect(keyFromHeader(`Bearer ${k.key}`)).toBe(k.key);
    expect(k.hash).toBe(hashKey(k.key));
    expect(k.prefix.length).toBeLessThan(15);
    for (const bad of [null, k.key, "Bearer ", "Bearer sk_live_x", `Bearer ${k.key}x`]) expect(keyFromHeader(bad)).toBeNull();
  });
  it("skriv gir les, men aldri omvendt eller på tvers", () => {
    expect(hasScope(["bookings:write"], "bookings:read")).toBe(true);
    expect(hasScope(["bookings:read"], "bookings:write")).toBe(false);
    expect(hasScope(["bookings:write"], "guests:read")).toBe(false);
    expect(cleanScopes(["tasks:read", "admin", "*"])).toEqual(["tasks:read"]);
  });
});

describe("sidemerker", () => {
  it("tåler rundtur og avviser alt annet", () => {
    const row = { updated_at: "2027-01-01T10:00:00.123456+00:00", id: ID };
    expect(decodeCursor(encodeCursor(row))).toEqual({ updatedAt: row.updated_at, id: ID });
    const raw = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
    for (const bad of ["x", raw([`${row.updated_at}",id.gt.0`, ID]), raw([row.updated_at, "1),or(id.gt.0"]), raw({})]) expect(() => decodeCursor(bad)).toThrow();
  });
});

describe("webhooks", () => {
  it("signaturen avslører endret innhold, feil hemmelighet og gammel melding", () => {
    const h = sign("s", "{}", 1_000_000);
    expect(verify("s", "{}", h, 1_000_000)).toBe(true);
    expect(verify("s", "{ }", h, 1_000_000)).toBe(false);
    expect(verify("x", "{}", h, 1_000_000)).toBe(false);
    expect(verify("s", "{}", h, 1_000_000 + 301_000)).toBe(false);
  });
  it("slipper bare gjennom offentlige https-adresser", () => {
    expect(checkWebhookUrl("https://admin.cabin.no/hook?x=1")).toBeNull();
    expect(checkWebhookUrl("http://admin.cabin.no")).toBe("https");
    for (const u of ["https://localhost/x", "https://127.0.0.1", "https://2130706433/", "https://0x7f.1/", "https://169.254.169.254/latest", "https://[::1]/", "https://[::ffff:10.0.0.1]/", "https://db.internal/", "https://intranet/"]) {
      expect([u, checkWebhookUrl(u)]).toEqual([u, "private"]);
    }
    expect(checkWebhookUrl("https://user:pass@a.no/")).toBe("invalid");
    expect(["8.8.8.8", "2a00:1450:4001::1"].every(isPublicIp)).toBe(true);
    expect(["10.1.2.3", "100.64.0.1", "192.168.1.1", "fd00::1", "fe80::1", "64:ff9b::a00:1", "2002:a00:1::"].some(isPublicIp)).toBe(false);
  });
  it("bookingen i en webhook har ingen persondata", () => {
    const row = { source: "api", channel: "direct", guest: { first_name: "Kari" }, guest_note: "Allergi", internal_note: "Ring Kari", cancellation_reason: "Kari er syk" };
    expect(JSON.stringify(toBooking(row, { guest: true, personal: false }))).not.toMatch(/Kari|Allergi/);
  });
});

describe("innhold", () => {
  const ok = { property_id: ID, check_in: "2027-02-01", check_out: "2027-02-03", guest: { first_name: "Kari" } };
  it("avviser ugyldige bookinger", () => {
    expect(BookingCreate.safeParse(ok).success).toBe(true);
    for (const bad of [{ check_out: "2027-02-01" }, { check_in: "2027-02-30" }, { guest: undefined }, { guest_id: ID }, { adults: 0 }, { organization_id: ID }, { total_amount: -1 }]) {
      expect([bad, BookingCreate.safeParse({ ...ok, ...bad }).success]).toEqual([bad, false]);
    }
  });
  it("krever at en kalenderendring faktisk endrer noe", () => {
    const c = { from: "2027-02-01", to: "2027-02-01" };
    expect(CalendarUpdate.safeParse({ changes: [c] }).success).toBe(false);
    expect(CalendarUpdate.safeParse({ changes: [{ ...c, price: null }] }).success).toBe(true);
  });
});

describe("dokumentasjonen", () => {
  it("dekker alle kall, og hvert kall med skriving krever skrivetilgang", () => {
    const paths = openApiDocument().paths as Record<string, Record<string, { operationId: string }>>;
    const ids = routes.map((r) => paths[r.path][r.method.toLowerCase()].operationId);
    expect(new Set(ids).size).toBe(routes.length);
    for (const r of routes) if (r.method !== "GET") expect(r.scope).toMatch(/:write$/);
    expect(JSON.stringify(paths)).not.toMatch(/organization_id|wifi|access_instructions/);
  });
  it("kan leses uten nøkkel, men ingenting annet", async () => {
    expect((await handleApi(new Request("http://x/api/v1/openapi.json"), ["openapi.json"])).status).toBe(200);
    expect((await handleApi(new Request("http://x/api/v1/me"), ["me"])).status).toBe(503); // demomodus
  });
});
