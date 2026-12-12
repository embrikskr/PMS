import type {
  AvailabilityUpdate,
  BookingRevision,
  ChannelConnection,
  ChannelId,
  RestrictionUpdate,
  RevisionStatus,
} from "../types";

export class MissingChannexMappingError extends Error {
  constructor(connectionId: string, field: string) {
    super(`Kobling ${connectionId} mangler ${field} for Channex`);
    this.name = "MissingChannexMappingError";
  }
}

function req(conn: ChannelConnection, field: keyof ChannelConnection): string {
  const v = conn[field];
  if (typeof v !== "string" || !v) throw new MissingChannexMappingError(conn.id, String(field));
  return v;
}

function range(dateFrom: string, dateTo: string) {
  return dateFrom === dateTo ? { date: dateFrom } : { date_from: dateFrom, date_to: dateTo };
}

export function toChannexAvailability(conn: ChannelConnection, updates: AvailabilityUpdate[]) {
  const property_id = req(conn, "channexPropertyId");
  const room_type_id = req(conn, "channexRoomTypeId");
  return updates.map((u) => ({
    property_id,
    room_type_id,
    ...range(u.dateFrom, u.dateTo),
    availability: Math.max(0, Math.floor(u.availability)),
  }));
}

export function toChannexRestrictions(conn: ChannelConnection, updates: RestrictionUpdate[]) {
  const property_id = req(conn, "channexPropertyId");
  const rate_plan_id = req(conn, "channexRatePlanId");
  return updates.map((u) => {
    const v: Record<string, unknown> = { property_id, rate_plan_id, ...range(u.dateFrom, u.dateTo) };
    if (u.rate !== undefined) v.rate = u.rate;
    if (u.minStay !== undefined) v.min_stay_arrival = u.minStay;
    if (u.maxStay !== undefined) v.max_stay = u.maxStay;
    if (u.closedToArrival !== undefined) v.closed_to_arrival = u.closedToArrival;
    if (u.closedToDeparture !== undefined) v.closed_to_departure = u.closedToDeparture;
    if (u.stopSell !== undefined) v.stop_sell = u.stopSell;
    return v;
  });
}

export function otaNameToChannel(otaName: unknown): ChannelId {
  const n = String(otaName ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (n.includes("airbnb")) return "airbnb";
  if (n.includes("booking")) return "booking";
  if (n.includes("vrbo") || n.includes("homeaway")) return "vrbo";
  if (n.includes("expedia")) return "expedia";
  if (n.includes("google")) return "google";
  return "other";
}

type Raw = Record<string, unknown>;
const str = (v: unknown) => (v === undefined || v === null || v === "" ? null : String(v));
const num = (v: unknown) => (typeof v === "number" ? v : v == null || v === "" ? null : Number(v));

/** Tar imot enten en JSON:API-ressurs ({id, attributes}) eller attributtene direkte. */
export function fromChannexRevision(raw: unknown): BookingRevision {
  const r = raw as Raw;
  const a = (r && typeof r.attributes === "object" ? r.attributes : r) as Raw;
  const id = str(r.id ?? a.id);
  if (!id) throw new Error("Channex-revisjon mangler id");
  const status = String(a.status) as RevisionStatus;
  if (!["new", "modified", "cancelled"].includes(status)) {
    throw new Error(`Ukjent Channex-status: ${a.status}`);
  }
  const customer = (a.customer ?? {}) as Raw;
  const occupancy = (a.occupancy ?? {}) as Raw;
  const rooms = Array.isArray(a.rooms) ? (a.rooms as Raw[]) : [];
  const name = [str(customer.name), str(customer.surname)].filter(Boolean).join(" ");
  return {
    provider: "channex",
    revisionId: id,
    externalRef: str(a.ota_reservation_code) ?? str(a.booking_id) ?? id,
    channel: otaNameToChannel(a.ota_name),
    status,
    kind: "reservation",
    checkIn: String(a.arrival_date),
    checkOut: String(a.departure_date),
    externalUnitRef: str(rooms[0]?.room_type_id) ?? undefined,
    guestName: name || null,
    guestEmail: str(customer.mail),
    guestPhone: str(customer.phone),
    adults: num(occupancy.adults),
    children: num(occupancy.children),
    amount: str(a.amount),
    currency: str(a.currency),
    notes: str(a.notes),
    raw,
  };
}
