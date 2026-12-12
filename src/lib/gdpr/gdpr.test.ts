import { describe, expect, it } from "vitest";
import type { Booking, Conversation, Guest, Review } from "@/lib/app/types";
import type { Payment } from "@/lib/payments/types";
import { activeStays, ANON_NAME, buildGuestExport, exportFilename, isAnonymized, paymentsForGuest } from "./export";
import { demoState, listGdprRequests, logGdprRequest } from "./store";

const guest: Guest = { id: "g1", name: "Kari Nordmann", email: "Kari@Example.com", phone: "+47 900 00 000", country: "Norge", flag: "", language: "nb", avatar: "#000", stays: 1, totalSpent: 5000, tags: ["VIP"] };
const other: Guest = { ...guest, id: "g2", name: "Ola", email: "ola@example.com" };

function booking(id: string, guestId: string, checkOut: string, status: Booking["status"] = "bekreftet"): Booking {
  return { id, code: `FJ${id}`, propertyId: "p1", guestId, channel: "direct", checkIn: new Date("2026-06-01T00:00:00"), checkOut: new Date(`${checkOut}T00:00:00`), nights: 3, adults: 2, children: 0, status, accommodation: 4000, cleaningFee: 500, channelFee: 0, taxes: 500, total: 5000, paid: 5000, createdAt: new Date("2026-05-01T10:00:00Z"), notes: "sen innsjekk" };
}
const pay = (id: string, bookingId: string | null, email?: string) => ({ id, organizationId: "o1", bookingId, status: "paid", provider: "stripe", currency: "NOK", amount: 500000, capturedAmount: 500000, refundedAmount: 0, description: "Opphold", guest: { name: "Kari", email }, paidAt: "2026-05-01", createdAt: "2026-05-01" }) as unknown as Payment;

const bookings = [booking("b1", "g1", "2026-06-04"), booking("b2", "g2", "2026-06-04")];
const conversations: Conversation[] = [
  { id: "c1", bookingId: "b1", guestId: "g1", channel: "direct", unread: false, priority: "normal", topic: "Ankomst", messages: [{ id: "m1", from: "guest", text: "Hei", at: new Date("2026-05-02T08:00:00Z") }] },
  { id: "c2", bookingId: "b2", guestId: "g2", channel: "airbnb", unread: false, priority: "normal", topic: "Annet", messages: [{ id: "m2", from: "guest", text: "Hemmelig", at: new Date() }] },
];
const reviews: Review[] = [{ id: "r1", bookingId: "b1", propertyId: "p1", guestId: "g1", channel: "direct", rating: 5, text: "Fint", at: new Date("2026-06-10"), categories: [] }];

describe("buildGuestExport", () => {
  const out = buildGuestExport({
    guest,
    extra: { notes: "Har hund", city: "Bergen" },
    bookings,
    conversations,
    payments: [pay("pay1", "b1"), pay("pay2", "b2", "ola@example.com"), pay("pay3", null, "kari@example.com")],
    reviews,
    properties: [{ id: "p1", name: "Fjordhytta" }],
    organization: { id: "o1", name: "Nordic Hosts" },
    exportedAt: new Date("2026-12-12T12:00:00Z"),
  });

  it("tar med profil, bookinger, meldinger, betalinger og anmeldelser for gjesten", () => {
    expect(out.guest).toMatchObject({ id: "g1", name: "Kari Nordmann", email: "Kari@Example.com", notes: "Har hund", city: "Bergen", tags: ["VIP"] });
    expect(out.bookings).toHaveLength(1);
    expect(out.bookings[0]).toMatchObject({ code: "FJb1", property: "Fjordhytta", checkOut: "2026-06-04", total: 5000, notes: "sen innsjekk" });
    expect(out.conversations.map((c) => c.id)).toEqual(["c1"]);
    expect(out.conversations[0].messages[0]).toMatchObject({ from: "guest", text: "Hei" });
    expect(out.payments.map((p) => p.id)).toEqual(["pay1", "pay3"]);
    expect(out.payments[0].amount).toBe(5000);
    expect(out.reviews).toHaveLength(1);
  });

  it("lekker ikke andre gjesters data", () => {
    const json = JSON.stringify(out);
    expect(json).not.toContain("Hemmelig");
    expect(json).not.toContain("ola@example.com");
    expect(json).not.toContain("FJb2");
  });

  it("er ren JSON med ISO-datoer", () => {
    const parsed = JSON.parse(JSON.stringify(out));
    expect(parsed.exportedAt).toBe("2026-12-12T12:00:00.000Z");
    expect(parsed.conversations[0].messages[0].at).toBe("2026-05-02T08:00:00.000Z");
  });
});

describe("hjelpere", () => {
  it("activeStays: pågående og kommende opphold stopper anonymisering, avbestilte og avsluttede gjør ikke", () => {
    const today = new Date("2026-06-04T15:00:00");
    expect(activeStays([booking("a", "g1", "2026-06-04")], "g1", today)).toHaveLength(1);
    expect(activeStays([booking("a", "g1", "2026-06-03")], "g1", today)).toHaveLength(0);
    expect(activeStays([booking("a", "g1", "2026-07-01", "avbestilt")], "g1", today)).toHaveLength(0);
    expect(activeStays([booking("a", "g2", "2026-07-01")], "g1", today)).toHaveLength(0);
  });

  it("isAnonymized", () => {
    expect(isAnonymized({ name: ANON_NAME, email: "" })).toBe(true);
    expect(isAnonymized(guest)).toBe(false);
  });

  it("paymentsForGuest matcher på booking eller e-post, ikke på tom e-post", () => {
    expect(paymentsForGuest([pay("x", null, undefined)], { email: "" }, [])).toHaveLength(0);
    expect(paymentsForGuest([pay("x", "b9")], other, ["b9"])).toHaveLength(1);
  });

  it("filnavn inneholder ikke persondata eller farlige tegn", () => {
    expect(exportFilename("gjest", "../../etc/passwd", new Date("2026-12-12T12:00:00"))).toBe("gjest-etcpasswd-2026-12-12.json");
  });
});

describe("logg i demomodus", () => {
  it("lagrer og lister forespørsler per organisasjon", async () => {
    demoState().log.length = 0;
    await logGdprRequest(null, { organizationId: "o1", kind: "guest_export", guestId: null, requestedBy: null, requestedByEmail: null, details: { bookings: 1 } });
    await logGdprRequest(null, { organizationId: "o2", kind: "org_export", guestId: null, requestedBy: null, requestedByEmail: null });
    const list = await listGdprRequests(null, "o1");
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: "guest_export", details: { bookings: 1 } });
  });
});

describe("demomodus: eksport og anonymisering mot demodata", () => {
  it("eksporterer, nekter ved kommende opphold, og anonymiserer ellers", async () => {
    const { anonymizeGuest, exportGuest, exportOrganization, requireGdprContext, GdprError } = await import("./index");
    const { getRepo } = await import("@/lib/data");
    const ctx = await requireGdprContext();
    expect(ctx.mode).toBe("demo");
    const repo = await getRepo();
    const [guests, all] = await Promise.all([repo.listGuests(), repo.listBookings()]);
    const today = new Date();
    // Alle demogjester har kommende opphold: avbestill dem for én gjest, så den kan anonymiseres.
    const past = guests.find((x) => all.some((b) => b.guestId === x.id))!;
    for (const b of activeStays(all, past.id, today)) await repo.cancelBooking(b.id);
    const active = guests.find((x) => x.id !== past.id && activeStays(all, x.id, today).length > 0);

    const before = await exportGuest(ctx, past!.id);
    expect(before.guest.name).toBe(past!.name);
    expect(before.bookings.length).toBeGreaterThan(0);

    if (active) await expect(anonymizeGuest(ctx, active.id)).rejects.toMatchObject({ status: 409, code: "active_booking" });
    await expect(anonymizeGuest(ctx, "finnes-ikke")).rejects.toBeInstanceOf(GdprError);

    const res = await anonymizeGuest(ctx, past!.id);
    expect(res.bookings).toBe(before.bookings.length);

    const after = await exportGuest(ctx, past!.id);
    expect(after.guest).toMatchObject({ name: ANON_NAME, email: null, phone: null, tags: [] });
    expect(after.bookings.length).toBe(before.bookings.length);
    expect(after.bookings[0].total).toBe(before.bookings[0].total);
    expect(after.bookings.every((b) => b.notes === null)).toBe(true);
    expect(after.conversations.flatMap((c) => c.messages).every((m) => m.text === "[Slettet]")).toBe(true);
    expect(JSON.stringify(after)).not.toContain(past!.name);

    const org = await exportOrganization(ctx);
    expect(org.guests.length).toBe(guests.length);
    expect(org.gdprRequests.some((r) => r.kind === "guest_erase")).toBe(true);
  });
});
