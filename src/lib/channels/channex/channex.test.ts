import { describe, it, expect, vi } from "vitest";
import { ChannexApiError, ChannexClient } from "./client";
import { fromChannexRevision, toChannexRestrictions, MissingChannexMappingError } from "./mapping";
import { createChannexProvider } from "./provider";
import { parseChannexWebhook, verifyWebhookSecret } from "./webhook";
import type { ChannelConnection } from "../types";

const conn: ChannelConnection = {
  id: "c1",
  organizationId: "o1",
  propertyId: "p1",
  unitId: "u1",
  provider: "channex",
  channel: "airbnb",
  enabled: true,
  channexPropertyId: "cx-prop",
  channexRoomTypeId: "cx-room",
  channexRatePlanId: "cx-rate",
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}

function setup(responses: Response[]) {
  const fetchImpl = vi.fn(async () => responses.shift() ?? json({}));
  const sleep = vi.fn(async () => {});
  const client = new ChannexClient({ apiKey: "KEY", fetchImpl: fetchImpl as unknown as typeof fetch, sleep });
  return { client, fetchImpl, sleep };
}

const rawRevision = {
  type: "booking_revision",
  id: "rev-1",
  attributes: {
    id: "rev-1",
    booking_id: "bk-1",
    property_id: "cx-prop",
    ota_reservation_code: "HMABC123",
    ota_name: "Airbnb",
    status: "new",
    arrival_date: "2027-01-10",
    departure_date: "2027-01-14",
    rooms: [{ room_type_id: "cx-room" }],
    customer: { name: "Kari", surname: "Nordmann", mail: "kari@example.com", phone: "+4799999999" },
    occupancy: { adults: 2, children: 1 },
    amount: "5600.00",
    currency: "NOK",
    notes: "Sen ankomst",
  },
};

describe("ChannexClient", () => {
  it("sender user-api-key og riktig body til /availability", async () => {
    const { fetchImpl } = setup([json({ data: [], meta: {} })]);
    const provider = createChannexProvider({
      client: new ChannexClient({ apiKey: "KEY", fetchImpl: fetchImpl as unknown as typeof fetch }),
    });
    const r = await provider.pushAvailability(conn, [
      { unitId: "u1", dateFrom: "2027-01-01", dateTo: "2027-01-05", availability: 0 },
      { unitId: "u1", dateFrom: "2027-02-01", dateTo: "2027-02-01", availability: 1 },
    ]);
    expect(r).toEqual({ ok: true, accepted: 2, warnings: [] });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://staging.channex.io/api/v1/availability");
    expect((init.headers as Record<string, string>)["user-api-key"]).toBe("KEY");
    expect(JSON.parse(init.body as string)).toEqual({
      values: [
        { property_id: "cx-prop", room_type_id: "cx-room", date_from: "2027-01-01", date_to: "2027-01-05", availability: 0 },
        { property_id: "cx-prop", room_type_id: "cx-room", date: "2027-02-01", availability: 1 },
      ],
    });
  });

  it("deler opp i bolker på 1000 og samler advarsler", async () => {
    const { client, fetchImpl } = setup([
      json({ meta: { warnings: ["dato i fortiden"] } }),
      json({ meta: { warnings: [{ code: "x" }] } }),
      json({ meta: {} }),
    ]);
    const values = Array.from({ length: 2500 }, () => ({ a: 1 }));
    const r = await client.updateRestrictions(values);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(r.accepted).toBe(2498);
    expect(r.warnings).toEqual(["dato i fortiden", '{"code":"x"}']);
  });

  it("prøver igjen på 429 og 5xx", async () => {
    const { client, fetchImpl, sleep } = setup([
      json({}, 429, { "retry-after": "2" }),
      json({}, 503),
      json({ meta: {} }),
    ]);
    await client.updateAvailability([{ a: 1 }]);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenNthCalledWith(1, 2000);
    expect(sleep).toHaveBeenNthCalledWith(2, 1000);
  });

  it("gir opp etter maks forsøk og kaster ChannexApiError ved 4xx", async () => {
    const a = setup([json({}, 500), json({}, 500), json({}, 500), json({ errors: "x" }, 500)]);
    await expect(a.client.ackBookingRevision("r")).rejects.toBeInstanceOf(ChannexApiError);
    expect(a.fetchImpl).toHaveBeenCalledTimes(4);
    const b = setup([json({ errors: { title: "Unauthorized" } }, 401)]);
    await expect(b.client.getBookingRevision("r")).rejects.toMatchObject({ status: 401 });
    expect(b.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("filtrerer revisjonsfeed på property og bruker ack", async () => {
    const other = { ...rawRevision, id: "rev-2", attributes: { ...rawRevision.attributes, id: "rev-2", rooms: [{ room_type_id: "annet" }] } };
    const { client, fetchImpl } = setup([json({ data: [rawRevision, other] }), json({})]);
    const provider = createChannexProvider({ client });
    const res = await provider.pullBookings(conn);
    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toBe(
      "https://staging.channex.io/api/v1/booking_revisions/feed?filter%5Bproperty_id%5D=cx-prop",
    );
    expect(res.mode).toBe("revisions");
    if (res.mode === "revisions") expect(res.revisions.map((r) => r.revisionId)).toEqual(["rev-1"]);
    await provider.acknowledge!(conn, "rev-1");
    const [url, init] = fetchImpl.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toBe("https://staging.channex.io/api/v1/booking_revisions/rev-1/ack");
    expect(init.method).toBe("POST");
  });
});

describe("mapping", () => {
  it("mapper revisjon til BookingRevision", () => {
    const r = fromChannexRevision(rawRevision);
    expect(r).toMatchObject({
      provider: "channex",
      revisionId: "rev-1",
      externalRef: "HMABC123",
      channel: "airbnb",
      status: "new",
      kind: "reservation",
      checkIn: "2027-01-10",
      checkOut: "2027-01-14",
      externalUnitRef: "cx-room",
      guestName: "Kari Nordmann",
      guestEmail: "kari@example.com",
      guestPhone: "+4799999999",
      adults: 2,
      children: 1,
      amount: "5600.00",
      currency: "NOK",
      notes: "Sen ankomst",
    });
  });

  it("mapper OTA-navn og faller tilbake til booking_id", () => {
    const r = fromChannexRevision({
      id: "x",
      attributes: { ...rawRevision.attributes, ota_name: "BookingCom", ota_reservation_code: null, status: "cancelled" },
    });
    expect(r.channel).toBe("booking");
    expect(r.externalRef).toBe("bk-1");
    expect(r.status).toBe("cancelled");
  });

  it("utelater udefinerte restriksjoner", () => {
    const v = toChannexRestrictions(conn, [
      { unitId: "u1", ratePlanId: "rp", dateFrom: "2027-01-01", dateTo: "2027-01-31", rate: "1450.00", minStay: 2 },
    ]);
    expect(v).toEqual([
      { property_id: "cx-prop", rate_plan_id: "cx-rate", date_from: "2027-01-01", date_to: "2027-01-31", rate: "1450.00", min_stay_arrival: 2 },
    ]);
  });

  it("kaster tydelig feil når Channex-IDer mangler", () => {
    expect(() =>
      toChannexRestrictions({ ...conn, channexRatePlanId: null }, [
        { unitId: "u1", ratePlanId: "rp", dateFrom: "2027-01-01", dateTo: "2027-01-01", stopSell: true },
      ]),
    ).toThrow(MissingChannexMappingError);
  });
});

describe("webhook", () => {
  it("tolker booking-hendelse", () => {
    const w = parseChannexWebhook({
      event: "booking_new",
      property_id: "cx-prop",
      payload: { booking_id: "bk-1", revision_id: "rev-1", property_id: "cx-prop" },
    });
    expect(w).toMatchObject({ event: "booking_new", propertyId: "cx-prop", revisionId: "rev-1", isBookingEvent: true });
  });

  it("sjekker hemmelighet", () => {
    expect(verifyWebhookSecret("hemmelig", "hemmelig")).toBe(true);
    expect(verifyWebhookSecret("feil", "hemmelig")).toBe(false);
    expect(verifyWebhookSecret(null, "hemmelig")).toBe(false);
    expect(verifyWebhookSecret("", "")).toBe(false);
  });
});
