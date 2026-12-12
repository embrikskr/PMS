import { addDays, format } from "date-fns";
import { describe, expect, it } from "vitest";
import { DemoRepo } from "./demo";
import { buildQuote, NOT_AVAILABLE } from "./pricing";
import type { Booking, Property } from "./types";

const day = (n: number) => format(addDays(new Date(), n), "yyyy-MM-dd");

const prop = {
  id: "x",
  name: "Testhytta",
  baseRate: 1000,
  weekendRate: 1500,
  cleaningFee: 500,
  maxGuests: 4,
  minNights: 2,
} as Property;

describe("buildQuote", () => {
  it("summerer netter, helgepris, kalenderoverstyring og vask", () => {
    const fri = (() => {
      let d = addDays(new Date(), 30);
      while (d.getDay() !== 5) d = addDays(d, 1);
      return d;
    })();
    const sun = format(addDays(fri, 2), "yyyy-MM-dd");
    const q = buildQuote({ property: prop, checkIn: fri, checkOut: sun, bookings: [], calendar: {} });
    expect(q.nights).toBe(2);
    expect(q.accommodation).toBe(3000);
    expect(q.total).toBe(3500);
    expect(q.available).toBe(true);

    const q2 = buildQuote({ property: prop, checkIn: fri, checkOut: sun, bookings: [], calendar: { x: { [format(fri, "yyyy-MM-dd")]: { price: 2000 } } } });
    expect(q2.accommodation).toBe(3500);
  });

  it("stopper overlappende bookinger og stengte dager, og sjekker minimum netter", () => {
    const b = { id: "b1", propertyId: "x", checkIn: addDays(new Date(new Date().setHours(0, 0, 0, 0)), 10), checkOut: addDays(new Date(new Date().setHours(0, 0, 0, 0)), 13), status: "bekreftet" } as Booking;
    expect(buildQuote({ property: prop, checkIn: day(12), checkOut: day(15), bookings: [b], calendar: {} }).reason).toBe(NOT_AVAILABLE);
    expect(buildQuote({ property: prop, checkIn: day(13), checkOut: day(15), bookings: [b], calendar: {} }).available).toBe(true);
    expect(buildQuote({ property: prop, checkIn: day(20), checkOut: day(22), bookings: [], calendar: { x: { [day(21)]: { closed: true } } } }).reason).toBe(NOT_AVAILABLE);
    expect(buildQuote({ property: prop, checkIn: day(20), checkOut: day(21), bookings: [], calendar: {} }).reason).toMatch(/Minimum 2/);
    expect(buildQuote({ property: prop, checkIn: day(20), checkOut: day(22), guests: 6, bookings: [], calendar: {} }).reason).toMatch(/Maks 4/);
  });
});

describe("DemoRepo", () => {
  it("lager booking, vask og samtale, og stopper dobbeltbooking", async () => {
    const repo = new DemoRepo();
    const [p] = await repo.listProperties();
    // Finn første ledige uke
    let start = 200;
    while (!(await repo.quote(p.id, day(start), day(start + 4), 2)).available) start += 5;
    const { id, booking } = await repo.createBooking({ propertyId: p.id, checkIn: day(start), checkOut: day(start + 4), adults: 2, guest: { name: "Kari Test", email: "kari@test.no" } });
    expect(booking.nights).toBe(4);
    expect(booking.total).toBeGreaterThan(0);
    expect((await repo.listTasks()).some((t) => t.bookingId === id && t.type === "Vask")).toBe(true);
    expect((await repo.listConversations()).some((c) => c.bookingId === id)).toBe(true);
    await expect(repo.createBooking({ propertyId: p.id, checkIn: day(start + 1), checkOut: day(start + 3), adults: 2, guest: { name: "Ola" } })).rejects.toThrow(NOT_AVAILABLE);

    await repo.cancelBooking(id);
    expect((await repo.quote(p.id, day(start), day(start + 4), 2)).available).toBe(true);
    expect((await repo.listTasks()).some((t) => t.bookingId === id)).toBe(false);
  });

  it("lagrer kalenderpriser og stengte dager", async () => {
    const repo = new DemoRepo();
    const [p] = await repo.listProperties();
    await repo.setCalendar(p.id, [day(300)], { price: 4321, closed: true });
    const cal = await repo.getCalendar(addDays(new Date(), 299), addDays(new Date(), 302), p.id);
    expect(cal[p.id][day(300)]).toMatchObject({ price: 4321, closed: true });
    expect(await repo.busyNights(p.id, addDays(new Date(), 299), addDays(new Date(), 302))).toContain(day(300));
    await repo.setCalendar(p.id, [day(300)], null);
    expect(await repo.busyNights(p.id, addDays(new Date(), 299), addDays(new Date(), 302))).not.toContain(day(300));
  });
});

describe("forespørsel med hold", () => {
  it("holder datoene mens gjesten betaler, og slipper dem ved avbestilling", async () => {
    const repo = new DemoRepo();
    const [, p] = await repo.listProperties();
    let start = 260;
    while (!(await repo.quote(p.id, day(start), day(start + 4), 2)).available) start += 5;
    const { id } = await repo.createBooking({ propertyId: p.id, checkIn: day(start), checkOut: day(start + 4), adults: 2, status: "forespørsel", source: "website", guest: { name: "Betaler" } });
    expect((await repo.quote(p.id, day(start), day(start + 4), 2)).reason).toBe(NOT_AVAILABLE);
    await repo.cancelBooking(id);
    expect((await repo.quote(p.id, day(start), day(start + 4), 2)).available).toBe(true);
  });

  it("en ren forespørsel uten hold blokkerer ikke", () => {
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    const b = { id: "i", propertyId: "x", checkIn: addDays(today, 40), checkOut: addDays(today, 43), status: "forespørsel" } as Booking;
    expect(buildQuote({ property: prop, checkIn: day(40), checkOut: day(43), bookings: [b], calendar: {} }).available).toBe(true);
    expect(buildQuote({ property: prop, checkIn: day(40), checkOut: day(43), bookings: [{ ...b, hold: true }], calendar: {} }).reason).toBe(NOT_AVAILABLE);
  });
});

describe("DemoRepo: eiendommer, organisasjon og team", () => {
  it("lagrer eiendomsfelt, bilderekkefølge og status, og arkiverer bare uten kommende opphold", async () => {
    const repo = new DemoRepo();
    const created = await repo.createProperty({ name: "Testhytta ved vannet", baseRate: 1200, status: "utkast" });
    expect(created.status).toBe("utkast");
    expect(created.images).toEqual([]);

    const patch = { address: "Fjellveien 1", postalCode: "2420", municipality: "Trysil", municipalityCode: "3421", registrationNumber: "REG-123", houseRules: "Ingen fest", amenities: ["Wifi", "Badstue"], images: ["https://example.com/b.jpg", "https://example.com/a.jpg"], status: "aktiv" as const, extraGuestFee: 150, minNights: 3 };
    await repo.updateProperty(created.id, patch);
    const saved = await repo.getProperty(created.id);
    expect(saved).toMatchObject(patch);
    expect((await repo.snapshot()).properties.find((p) => p.id === created.id)?.images[0]).toBe("https://example.com/b.jpg");

    const { id: bookingId } = await repo.createBooking({ propertyId: created.id, checkIn: day(40), checkOut: day(44), adults: 2, guest: { name: "Kari Test" } });
    await expect(repo.archiveProperty(created.id)).rejects.toThrow(/kommende opphold/);
    await repo.cancelBooking(bookingId);
    await repo.archiveProperty(created.id);
    expect(await repo.getProperty(created.id)).toBeNull();
    expect((await repo.listProperties()).some((p) => p.id === created.id)).toBe(false);
  });

  it("lagrer organisasjonsinnstillinger og profil", async () => {
    const repo = new DemoRepo();
    const before = (await repo.snapshot()).org;
    const org = await repo.updateOrg({ name: "Testutleie AS", email: "post@test.no", currency: "SEK", timezone: "Europe/Stockholm", locale: "sv", defaultCheckInTime: "16:00", defaultCheckOutTime: "10:00" });
    expect(org).toMatchObject({ name: "Testutleie AS", email: "post@test.no", currency: "SEK", timezone: "Europe/Stockholm", locale: "sv" });
    const snap = await repo.snapshot();
    expect(snap.org.name).toBe("Testutleie AS");
    expect(snap.org.settings.default_check_in_time).toBe("16:00");
    // Nye eiendommer arver standard inn-/utsjekk og valuta.
    const p = await repo.createProperty({ name: "Arver standard" });
    expect(p).toMatchObject({ checkInTime: "16:00", checkOutTime: "10:00", currency: "SEK" });
    await repo.archiveProperty(p.id);

    await repo.updateProfile({ name: "Nytt Navn", phone: "+47 400 00 000" });
    expect((await repo.snapshot()).user.name).toBe("Nytt Navn");
    // Rydd opp (demo-tilstanden deles i prosessen).
    await repo.updateProfile({ name: "Embrik" });
    await repo.updateOrg({ name: before.name, email: null, currency: "NOK", timezone: "Europe/Oslo", locale: "nb", defaultCheckInTime: "15:00", defaultCheckOutTime: "11:00" });
  });

  it("inviterer, fornyer og trekker tilbake invitasjoner", async () => {
    const repo = new DemoRepo();
    const inv = await repo.createInvitation("  Ny.Vasker@Test.no ", "cleaner");
    expect(inv.email).toBe("ny.vasker@test.no");
    expect(inv.token.length).toBeGreaterThan(10);
    expect((await repo.listInvitations()).map((i) => i.id)).toContain(inv.id);
    await expect(repo.createInvitation("ny.vasker@test.no", "staff")).rejects.toThrow(/allerede en invitasjon/);
    await expect(repo.createInvitation("ikke-epost", "staff")).rejects.toThrow(/gyldig e-post/);
    await expect(repo.createInvitation("sjef@test.no", "owner")).rejects.toThrow(/rolle/);
    const renewed = await repo.renewInvitation(inv.id);
    expect(+renewed.expiresAt).toBeGreaterThanOrEqual(+inv.expiresAt);
    await repo.revokeInvitation(inv.id);
    expect((await repo.listInvitations()).some((i) => i.id === inv.id)).toBe(false);
  });

  it("endrer rolle og fjerner medlem, men aldri siste eier", async () => {
    const repo = new DemoRepo();
    const team = await repo.listTeam();
    const owner = team.find((m) => m.roleId === "owner")!;
    const other = team.find((m) => m.roleId !== "owner")!;
    await expect(repo.updateMemberRole(owner.id, "admin")).rejects.toThrow(/minst én eier/);
    await expect(repo.removeMember(owner.id)).rejects.toThrow(/eneste eieren/);

    await repo.updateMemberRole(other.id, "admin");
    expect((await repo.snapshot()).team.find((m) => m.id === other.id)).toMatchObject({ roleId: "admin", role: "Administrator" });
    await repo.updateMemberRole(other.id, other.roleId!);

    await repo.removeMember(other.id);
    expect((await repo.listTeam()).some((m) => m.id === other.id)).toBe(false);
    await expect(repo.removeMember(other.id)).rejects.toThrow(/Fant ikke/);
  });
});

describe("DemoRepo: GDPR, oppgaver og avbestilling", () => {
  it("har en tidligere gjest uten kommende opphold som kan anonymiseres", async () => {
    const { DEMO_PAST_GUEST_ID, ANON_GUEST_NAME, ERASED_MESSAGE_TEXT } = await import("./demo");
    const repo = new DemoRepo();
    const stays = (await repo.listBookings()).filter((b) => b.guestId === DEMO_PAST_GUEST_ID);
    expect(stays.length).toBeGreaterThan(0);
    expect(stays.every((b) => b.checkOut < new Date())).toBe(true);

    const counts = await repo.anonymizeGuest(DEMO_PAST_GUEST_ID);
    expect(counts).toMatchObject({ bookings: 1, conversations: 1, messages: 2 });
    const guest = (await repo.listGuests()).find((g) => g.id === DEMO_PAST_GUEST_ID)!;
    expect(guest).toMatchObject({ name: ANON_GUEST_NAME, email: "", phone: "", tags: [] });
    expect(guest.anonymizedAt).toBeInstanceOf(Date);
    // Beløp og datoer beholdes, notat og meldingsinnhold fjernes.
    const after = (await repo.listBookings()).find((b) => b.guestId === DEMO_PAST_GUEST_ID)!;
    expect(after.total).toBe(stays[0].total);
    expect(after.notes).toBeUndefined();
    const convo = (await repo.listConversations()).find((c) => c.guestId === DEMO_PAST_GUEST_ID)!;
    expect(convo.messages.every((m) => m.text === ERASED_MESSAGE_TEXT)).toBe(true);
    await expect(repo.anonymizeGuest("finnes-ikke")).rejects.toThrow(/Fant ikke/);
  });

  it("createTask respekterer autoCreated", async () => {
    const repo = new DemoRepo();
    const p = (await repo.listProperties())[0];
    const auto = await repo.createTask({ title: "Automatisk", type: "Vask", propertyId: p.id, due: day(3), autoCreated: true });
    const manual = await repo.createTask({ title: "Manuell", type: "Vask", propertyId: p.id, due: day(3) });
    expect(auto.autoCreated).toBe(true);
    expect(manual.autoCreated).toBeUndefined();
  });

  it("avbestilling lagrer grunnen for seg og lar notatet stå", async () => {
    const repo = new DemoRepo();
    const b = (await repo.listBookings()).find((x) => x.status === "bekreftet" && x.notes) ?? (await repo.listBookings()).find((x) => x.status === "bekreftet")!;
    const cancelled = await repo.cancelBooking(b.id, "Betalingen ble ikke fullført i tide");
    expect(cancelled.status).toBe("avbestilt");
    expect(cancelled.cancelReason).toBe("Betalingen ble ikke fullført i tide");
    expect(cancelled.notes).toBe(b.notes);
  });
});
