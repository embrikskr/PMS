/** Hele API-et mot en ekte database. Kjøres med supabase/tests/api-e2e.sh; hoppes ellers over. */
import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apiDb, type LooseDb } from "./db";
import { generateKey, SCOPES } from "./keys";
import { handleApi } from "./router";
import * as S from "./schemas";
import { dispatchWebhooks } from "./webhooks/dispatch";
import { verify } from "./webhooks/sign";

const POSTGREST = process.env.API_E2E_POSTGREST;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

describe.skipIf(!POSTGREST)("åpent API mot ekte database", () => {
  let proxy: Server;
  let db: LooseDb;
  const A = { org: "", key: "", property: "", booking: "", guest: "", task: "" };
  const B = { org: "", key: "", property: "", booking: "", guest: "", task: "" };

  async function call(key: string, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const url = new URL(`http://x/api/v1${path}`);
    const req = new Request(url, { method, headers: { authorization: `Bearer ${key}`, ...headers }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    const res = await handleApi(req, url.pathname.replace("/api/v1/", "").split("/"));
    return { status: res.status, body: (await res.json()) as Json, headers: res.headers };
  }
  async function makeKey(org: string, scopes: string[], limit = 5000) {
    const k = generateKey();
    const { error } = await db.from("api_keys").insert({ organization_id: org, name: "Test", prefix: k.prefix, key_hash: k.hash, scopes, rate_limit: limit });
    if (error) throw new Error(error.message);
    return k.key;
  }

  beforeAll(async () => {
    // supabase-js kaller /rest/v1/...; PostgREST svarer på roten.
    proxy = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const r = await fetch(POSTGREST + req.url!.replace("/rest/v1", ""), {
        method: req.method, headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => !["host", "connection", "content-length", "transfer-encoding"].includes(k))) as Record<string, string>,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      const h = Object.fromEntries([...r.headers].filter(([k]) => !["content-encoding", "transfer-encoding", "content-length"].includes(k)));
      res.writeHead(r.status, h).end(Buffer.from(await r.arrayBuffer()));
    }).listen(54398);
    db = apiDb();
    for (const [o, slug] of [[A, "e2e-a"], [B, "e2e-b"]] as const) {
      const { data, error } = await db.from("organizations").insert({ name: slug, slug }).select("id").single();
      if (error) throw new Error(error.message);
      o.org = data.id;
      o.key = await makeKey(o.org, SCOPES);
      o.property = (await call(o.key, "POST", "/properties", { name: `Hytte ${slug}`, status: "active", base_price: 1000, max_guests: 4, min_nights: 2, cleaning_fee: 500 })).body.id;
      const b = await call(o.key, "POST", "/bookings", { property_id: o.property, check_in: "2027-06-01", check_out: "2027-06-04", adults: 2, guest: { first_name: "Kari", last_name: "van der Berg", email: `kari@${slug}.no` } });
      o.booking = b.body.id;
      o.guest = b.body.guest_id;
      o.task = (await call(o.key, "POST", "/tasks", { property_id: o.property, title: "Sjekk pipe", due_at: "2027-06-04T12:00:00+02:00" })).body.id;
    }
  });
  afterAll(() => void proxy?.close());

  it("svarer i formen dokumentasjonen lover", async () => {
    expect(S.MeOut.parse((await call(A.key, "GET", "/me")).body).organization.id).toBe(A.org);
    S.PropertyOut.parse((await call(A.key, "GET", `/properties/${A.property}`)).body);
    const b = S.BookingOut.parse((await call(A.key, "GET", `/bookings/${A.booking}`)).body);
    expect(b).toMatchObject({ nights: 3, accommodation_amount: 3000, cleaning_fee: 500, total_amount: 3500, status: "confirmed", editable: true, guest: { first_name: "Kari", last_name: "van der Berg" } });
    S.GuestOut.parse((await call(A.key, "GET", `/guests/${A.guest}`)).body);
    S.TaskOut.parse((await call(A.key, "GET", `/tasks/${A.task}`)).body);
    S.CalendarOut.parse((await call(A.key, "GET", `/properties/${A.property}/calendar?from=2027-06-01&to=2027-06-30`)).body);
    S.QuoteOut.parse((await call(A.key, "GET", `/properties/${A.property}/quote?check_in=2027-07-01&check_out=2027-07-05&guests=2`)).body);
  });

  it("slipper aldri en kunde inn til en annen kundes data", async () => {
    // Alle kall med ID, med As nøkkel og Bs ID-er: alltid 404, og ingenting endret.
    const before = await Promise.all(["properties", "bookings", "guests", "tasks"].map(async (t) => (await db.from(t).select("*").eq("organization_id", B.org).order("id")).data));
    const attempts: [string, string, unknown?][] = [
      ["GET", `/properties/${B.property}`], ["PATCH", `/properties/${B.property}`, { name: "Tatt" }],
      ["GET", `/properties/${B.property}/calendar?from=2027-06-01&to=2027-06-02`], ["PATCH", `/properties/${B.property}/calendar`, { changes: [{ from: "2027-06-10", to: "2027-06-10", price: 1 }] }],
      ["GET", `/properties/${B.property}/quote?check_in=2027-07-01&check_out=2027-07-05`],
      ["GET", `/bookings/${B.booking}`], ["PATCH", `/bookings/${B.booking}`, { internal_note: "x" }], ["POST", `/bookings/${B.booking}/cancel`, {}],
      ["GET", `/guests/${B.guest}`], ["PATCH", `/guests/${B.guest}`, { first_name: "x" }],
      ["GET", `/tasks/${B.task}`], ["PATCH", `/tasks/${B.task}`, { status: "done" }],
      ["POST", "/bookings", { property_id: B.property, check_in: "2027-08-01", check_out: "2027-08-05", guest_id: A.guest }],
      ["POST", "/bookings", { property_id: A.property, check_in: "2027-08-01", check_out: "2027-08-05", guest_id: B.guest }],
      ["POST", "/tasks", { property_id: B.property, title: "x", due_at: "2027-06-04T12:00:00Z" }],
      ["POST", "/tasks", { property_id: A.property, booking_id: B.booking, title: "x", due_at: "2027-06-04T12:00:00Z" }],
    ];
    for (const [m, p, b] of attempts) expect([m, p, (await call(A.key, m, p, b)).status]).toEqual([m, p, 404]);
    const after = await Promise.all(["properties", "bookings", "guests", "tasks"].map(async (t) => (await db.from(t).select("*").eq("organization_id", B.org).order("id")).data));
    expect(after).toEqual(before);
    // Listene har bare egne rader, også når man filtrerer på den andres eiendom.
    for (const p of ["/properties", "/bookings", "/guests", "/tasks"]) {
      const ids = (await call(A.key, "GET", p)).body.data.map((x: Json) => x.id);
      expect(ids.length).toBeGreaterThan(0);
      expect(ids.some((id: string) => [B.property, B.booking, B.guest, B.task].includes(id))).toBe(false);
    }
    expect((await call(A.key, "GET", `/bookings?property_id=${B.property}`)).body.data).toEqual([]);
  });

  it("krever gyldig nøkkel og riktig tilgang", async () => {
    expect((await call("ng_live_feil", "GET", "/me")).status).toBe(401);
    expect((await call(generateKey().key, "GET", "/me")).status).toBe(401);
    const readOnly = await makeKey(A.org, ["bookings:read"]);
    expect((await call(readOnly, "GET", "/guests")).body.error.code).toBe("missing_permission");
    expect((await call(readOnly, "POST", `/bookings/${A.booking}/cancel`)).status).toBe(403);
    expect((await call(readOnly, "GET", `/bookings/${A.booking}`)).body.guest).toBeUndefined();
    const noGuests = await makeKey(A.org, ["bookings:write"]);
    expect((await call(noGuests, "POST", "/bookings", { property_id: A.property, check_in: "2027-09-01", check_out: "2027-09-05", guest: { first_name: "X" } })).status).toBe(403);
    const slow = await makeKey(A.org, SCOPES, 1);
    const two = [await call(slow, "GET", "/me"), await call(slow, "GET", "/me"), await call(slow, "GET", "/me")];
    expect(two.map((r) => r.status)).toContain(429);
  });

  it("stopper dobbeltbooking, og respekterer minimum netter og antall gjester", async () => {
    const guest = { first_name: "Ola" };
    const base = { property_id: A.property, guest };
    expect((await call(A.key, "POST", "/bookings", { ...base, check_in: "2027-06-03", check_out: "2027-06-06" })).body.error.code).toBe("dates_unavailable");
    expect((await call(A.key, "POST", "/bookings", { ...base, check_in: "2027-06-04", check_out: "2027-06-05" })).body.error.code).toBe("min_stay");
    expect((await call(A.key, "POST", "/bookings", { ...base, check_in: "2027-06-04", check_out: "2027-06-06", adults: 9 })).body.error.code).toBe("too_many_guests");
    const ok = await call(A.key, "POST", "/bookings", { ...base, check_in: "2027-06-04", check_out: "2027-06-05", ignore_restrictions: true, total_amount: 2000 });
    expect([ok.status, ok.body.total_amount, ok.body.accommodation_amount, ok.body.cleaning_fee]).toEqual([201, 2000, 1500, 500]);
    const race = await Promise.all([1, 2, 3].map(() => call(A.key, "POST", "/bookings", { ...base, check_in: "2027-10-01", check_out: "2027-10-05" })));
    expect(race.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  });

  it("gjør samme kall bare én gang med Idempotency-Key", async () => {
    const body = { property_id: A.property, check_in: "2027-11-01", check_out: "2027-11-05", guest: { first_name: "Per" }, external_id: "R-1" };
    const first = await call(A.key, "POST", "/bookings", body, { "idempotency-key": "k1" });
    const again = await call(A.key, "POST", "/bookings", body, { "idempotency-key": "k1" });
    expect([first.status, again.status, again.body.id, again.headers.get("idempotent-replayed")]).toEqual([201, 201, first.body.id, "true"]);
    expect((await call(A.key, "POST", "/bookings", { ...body, adults: 2 }, { "idempotency-key": "k1" })).body.error.code).toBe("idempotency_key_reused");
    expect((await call(A.key, "POST", "/bookings", { ...body, check_in: "2027-12-01", check_out: "2027-12-05" })).body.error.code).toBe("external_id_taken");
    expect((await call(A.key, "GET", "/bookings?external_id=R-1")).body.data).toHaveLength(1);
  });

  it("endrer og avbestiller egne bookinger, men ikke kanalbookinger", async () => {
    const moved = await call(A.key, "PATCH", `/bookings/${A.booking}`, { check_in: "2027-05-30", internal_note: "Sen ankomst" });
    expect(moved.body).toMatchObject({ check_in: "2027-05-30", nights: 5, accommodation_amount: 5000, internal_note: "Sen ankomst" });
    const { data: unit } = await db.from("units").select("id").eq("property_id", A.property).single();
    const { data: airbnb } = await db.from("bookings").insert({ organization_id: A.org, property_id: A.property, unit_id: unit!.id, channel: "airbnb", source: "ical", external_ref: "HM1", check_in: "2028-01-01", check_out: "2028-01-05" }).select("id").single();
    expect((await call(A.key, "PATCH", `/bookings/${airbnb!.id}`, { check_out: "2028-01-06" })).body.error.code).toBe("managed_by_channel");
    expect((await call(A.key, "POST", `/bookings/${airbnb!.id}/cancel`)).body.error.code).toBe("managed_by_channel");
    expect((await call(A.key, "PATCH", `/bookings/${airbnb!.id}`, { external_id: "min-7" })).body).toMatchObject({ external_id: "min-7", editable: false });
    const cancelled = await call(A.key, "POST", `/bookings/${A.booking}/cancel`, { reason: "Syk" });
    expect(cancelled.body).toMatchObject({ status: "cancelled", cancellation_reason: "Syk" });
    expect((await call(A.key, "PATCH", `/bookings/${A.booking}`, { adults: 1 })).body.error.code).toBe("booking_cancelled");
  });

  it("setter pris og stenger dager, og tilbake til standard med null", async () => {
    const url = `/properties/${A.property}/calendar`;
    expect((await call(A.key, "PATCH", url, { changes: [{ from: "2028-02-01", to: "2028-02-03", price: 1800, min_stay: 3 }, { from: "2028-02-05", to: "2028-02-05", closed: true }] })).body.nights_updated).toBe(4);
    const days = (await call(A.key, "GET", `${url}?from=2028-02-01&to=2028-02-05`)).body.days;
    expect(days[0]).toMatchObject({ price: 1800, min_stay: 3, available: true });
    expect(days[4]).toMatchObject({ price: 1000, available: false, closed: true });
    await call(A.key, "PATCH", url, { changes: [{ from: "2028-02-01", to: "2028-02-01", price: null }] });
    expect((await call(A.key, "GET", `${url}?from=2028-02-01&to=2028-02-01`)).body.days[0]).toMatchObject({ price: 1000, min_stay: 3 });
    expect((await call(A.key, "PATCH", url, { changes: [{ from: "2028-01-01", to: "2029-12-31", price: 1 }] })).status).toBe(422);
  });

  it("blar gjennom alle rader uten hull", async () => {
    await db.from("guests").insert(Array.from({ length: 23 }, (_, i) => ({ organization_id: B.org, first_name: `G${i}` })));
    const seen: string[] = [];
    let cursor = "";
    do {
      const r = await call(B.key, "GET", `/guests?limit=5${cursor && `&cursor=${cursor}`}`);
      seen.push(...r.body.data.map((g: Json) => g.id));
      cursor = r.body.next_cursor ?? "";
    } while (cursor);
    expect([seen.length, new Set(seen).size]).toEqual([24, 24]);
    expect((await call(B.key, "GET", `/guests?cursor=${Buffer.from('["2027-01-01T00:00:00Z\\",id.gt.0","x"]').toString("base64url")}`)).status).toBe(422);
  });

  it("sender signerte webhooks uten persondata, og prøver igjen ved feil", async () => {
    await db.from("webhook_endpoints").insert({ organization_id: B.org, url: "https://b.example/hook", secret: "s3cret", events: ["*"] });
    await call(B.key, "POST", `/bookings/${B.booking}/cancel`);
    await call(B.key, "PATCH", `/guests/${B.guest}`, { phone: "+4799999999" });
    const got: { type: string; body: string; ok: boolean }[] = [];
    const r = await dispatchWebhooks({ send: async (_, body, h) => (got.push({ type: h["northguest-event"], body, ok: verify("s3cret", body, h["northguest-signature"]) }), { ok: got.length > 1, status: got.length > 1 ? 200 : 500, error: null }) });
    expect(got.map((g) => g.type)).toEqual(expect.arrayContaining(["booking.cancelled", "guest.updated"]));
    expect(got.every((g) => g.ok)).toBe(true);
    expect(got.map((g) => g.body).join()).not.toMatch(/Kari|kari@|99999999/);
    expect(r.failed).toBe(1);
    S.BookingOut.parse(JSON.parse(got.find((g) => g.type === "booking.cancelled")!.body).object);
    const { data } = await db.from("webhook_deliveries").select("status").eq("organization_id", B.org).eq("status", "pending");
    expect(data).toHaveLength(1);
    expect(await dispatchWebhooks({ send: async () => ({ ok: true, status: 200, error: null }) })).toEqual({ delivered: 0, failed: 0 });
  });

  it("viser hendelser bare for det nøkkelen kan lese", async () => {
    await db.from("api_events").insert([{ organization_id: B.org, type: "task.created", entity_type: "task", entity_id: B.task, created_at: "2027-01-01T00:00:00Z" }].map((e) => ({ ...e, created_at: new Date(Date.now() - 60_000).toISOString() })));
    await new Promise((ok) => setTimeout(ok, 5200));
    const all = (await call(B.key, "GET", "/events?limit=100")).body;
    all.data.forEach((e: Json) => S.EventOut.parse(e));
    const tasks = await makeKey(B.org, ["tasks:read"]);
    const some = (await call(tasks, "GET", "/events?limit=100")).body.data;
    expect(new Set(some.map((e: Json) => e.entity.type))).toEqual(new Set(["task"]));
    expect(all.data.length).toBeGreaterThan(some.length);
    expect((await call(B.key, "GET", `/events?after=${all.next_after}`)).body.data).toEqual([]);
  }, 15_000);
});
