import { describe, expect, it } from "vitest";
import type { TeamMember } from "@/lib/app/types";
import { assertCanChangeRole, assertCanInvite, assertCanRemove, canEditProperties, canManageTeam, isValidEmail } from "./team";
import { cleanOrgPatch, cleanPropertyInput, isImageRef } from "./validate";

const m = (id: string, roleId: TeamMember["roleId"], email?: string): TeamMember => ({ id, name: id, role: "", avatar: "", phone: "", roleId, email });
const team = [m("o1", "owner", "eier@test.no"), m("a1", "admin"), m("s1", "staff"), m("c1", "cleaner")];

describe("teamregler", () => {
  it("bare eier og admin styrer teamet, leder kan endre eiendommer", () => {
    expect(["owner", "admin", "manager", "staff", "cleaner", ""].map(canManageTeam)).toEqual([true, true, false, false, false, false]);
    expect(["owner", "admin", "manager", "staff", "cleaner"].map(canEditProperties)).toEqual([true, true, true, false, false]);
  });

  it("invitasjon krever rettighet, gyldig e-post, lov rolle og ingen duplikat", () => {
    expect(() => assertCanInvite({ id: "s1", role: "staff" }, "ny@test.no", "staff", team, [])).toThrow(/Bare eier/);
    expect(() => assertCanInvite({ id: "a1", role: "admin" }, "ny@", "staff", team, [])).toThrow(/gyldig/);
    expect(() => assertCanInvite({ id: "a1", role: "admin" }, "ny@test.no", "owner", team, [])).toThrow(/rolle/);
    expect(() => assertCanInvite({ id: "a1", role: "admin" }, "EIER@test.no", "staff", team, [])).toThrow(/allerede med/);
    expect(() => assertCanInvite({ id: "a1", role: "admin" }, "ny@test.no", "staff", team, [{ email: "Ny@test.no", expired: true }])).toThrow(/allerede en invitasjon/);
    expect(() => assertCanInvite({ id: "a1", role: "admin" }, "ny@test.no", "cleaner", team, [])).not.toThrow();
    expect(isValidEmail("a b@test.no")).toBe(false);
  });

  it("eierrollen kan bare gis og tas av eier, og siste eier er låst", () => {
    expect(() => assertCanChangeRole({ id: "a1", role: "admin" }, "s1", "owner", team)).toThrow(/Bare en eier/);
    expect(() => assertCanChangeRole({ id: "a1", role: "admin" }, "o1", "admin", team)).toThrow(/Bare en eier/);
    expect(() => assertCanChangeRole({ id: "o1", role: "owner" }, "o1", "admin", team)).toThrow(/minst én eier/);
    expect(() => assertCanChangeRole({ id: "s1", role: "staff" }, "c1", "staff", team)).toThrow(/Bare eier/);
    expect(() => assertCanChangeRole({ id: "a1", role: "admin" }, "s1", "manager", team)).not.toThrow();
    const two = [...team, m("o2", "owner")];
    expect(() => assertCanChangeRole({ id: "o1", role: "owner" }, "o1", "admin", two)).not.toThrow();
  });

  it("fjerning: ikke siste eier, admin kan ikke fjerne eier", () => {
    expect(() => assertCanRemove({ id: "o1", role: "owner" }, "o1", team)).toThrow(/eneste eieren/);
    expect(() => assertCanRemove({ id: "a1", role: "admin" }, "o1", [...team, m("o2", "owner")])).toThrow(/Bare en eier/);
    expect(() => assertCanRemove({ id: "c1", role: "cleaner" }, "s1", team)).toThrow(/Bare eier/);
    expect(() => assertCanRemove({ id: "a1", role: "admin" }, "s1", team)).not.toThrow();
    expect(() => assertCanRemove({ id: "o1", role: "owner" }, "o1", [...team, m("o2", "owner")])).not.toThrow();
  });
});

describe("validering", () => {
  it("rydder og avviser eiendomsfelt", () => {
    expect(cleanPropertyInput({ name: "  Hytta  ", municipalityCode: "5501", amenities: ["Wifi", " Wifi ", ""], checkInTime: "15:00:00" })).toEqual({ name: "Hytta", municipalityCode: "5501", amenities: ["Wifi"], checkInTime: "15:00" });
    expect(cleanPropertyInput({ weekendRate: null as unknown as number })).toEqual({ weekendRate: null });
    expect(() => cleanPropertyInput({}, { requireName: true })).toThrow(/navn/);
    expect(() => cleanPropertyInput({ name: "x" })).toThrow(/navn/);
    expect(() => cleanPropertyInput({ municipalityCode: "55" })).toThrow(/fire siffer/);
    expect(() => cleanPropertyInput({ baseRate: 0 })).toThrow(/grunnpris/);
    expect(() => cleanPropertyInput({ cleaningFee: -1 })).toThrow(/0 eller mer/);
    expect(() => cleanPropertyInput({ maxGuests: 0 })).toThrow(/mellom/);
    expect(() => cleanPropertyInput({ minNights: 1.5 })).toThrow(/helt tall/);
    expect(() => cleanPropertyInput({ checkInTime: "25:00" })).toThrow(/Klokkeslett/);
    expect(() => cleanPropertyInput({ images: ["javascript:alert(1)"] })).toThrow(/https/);
    expect(() => cleanPropertyInput({ images: ["http://usikker.no/a.jpg"] })).toThrow(/https/);
    expect(() => cleanPropertyInput({ status: "slettet" as never })).toThrow(/status/);
    expect(isImageRef("1449158743715-0a90ebb6d2d8")).toBe(true);
    expect(isImageRef("https://example.com/a b.jpg")).toBe(false);
  });

  it("rydder og avviser organisasjonsfelt", () => {
    expect(cleanOrgPatch({ name: " Test AS ", currency: "EUR", country: "FI", timezone: "Europe/Helsinki", locale: "fi", defaultCheckInTime: "16:00" })).toEqual({ name: "Test AS", currency: "EUR", country: "FI", timezone: "Europe/Helsinki", locale: "fi", defaultCheckInTime: "16:00" });
    expect(() => cleanOrgPatch({ name: " " })).toThrow(/navn/);
    expect(() => cleanOrgPatch({ currency: "USD" })).toThrow(/NOK/);
    expect(() => cleanOrgPatch({ email: "ikke-epost" })).toThrow(/e-post/);
    expect(() => cleanOrgPatch({ timezone: "Mars/Olympus" })).toThrow(/tidssone/);
    expect(() => cleanOrgPatch({ defaultCheckOutTime: "kl 11" })).toThrow(/Klokkeslett/);
  });
});

// Rolletekstene i teamsiden skal si det samme som tilgangsreglene.
describe("ROLE_TEXT stemmer med permissions.ts", () => {
  it("eier og administrator styrer innstillinger, team og abonnement", async () => {
    const { can } = await import("@/lib/permissions");
    const { ROLE_TEXT } = await import("./team");
    for (const r of ["owner", "admin"] as const) {
      expect(can(r, "settings.manage") && can(r, "team.manage") && can(r, "billing.manage")).toBe(true);
      expect(ROLE_TEXT[r]).toMatch(/innstillinger, team og abonnement/);
    }
  });
  it("driftsleder: eiendommer, priser og økonomi, men ikke innstillinger, team eller abonnement", async () => {
    const { can } = await import("@/lib/permissions");
    const { ROLE_TEXT } = await import("./team");
    expect(can("manager", "properties.manage") && can("manager", "pricing.manage") && can("manager", "channels.manage") && can("manager", "automations.manage") && can("manager", "payments.view") && can("manager", "finance.view")).toBe(true);
    expect(can("manager", "settings.manage") || can("manager", "team.manage") || can("manager", "billing.manage")).toBe(false);
    expect(ROLE_TEXT.manager).toMatch(/Ikke innstillinger, team eller abonnement/);
  });
  it("medarbeider: drift, men ikke betalinger, økonomi, priser eller eiendomsendringer", async () => {
    const { can } = await import("@/lib/permissions");
    const { ROLE_TEXT } = await import("./team");
    expect(can("staff", "calendar.view") && can("staff", "bookings.write") && can("staff", "guests.view") && can("staff", "inbox.view") && can("staff", "tasks.manage")).toBe(true);
    expect(can("staff", "payments.view") || can("staff", "finance.view") || can("staff", "pricing.manage") || can("staff", "properties.manage")).toBe(false);
    expect(ROLE_TEXT.staff).toMatch(/Ser ikke betalinger, økonomi eller priser/);
  });
  it("vasker: bare egne oppgaver", async () => {
    const { can } = await import("@/lib/permissions");
    const { ROLE_TEXT } = await import("./team");
    expect(can("cleaner", "tasks.view") && can("cleaner", "tasks.updateOwn")).toBe(true);
    expect(can("cleaner", "tasks.manage") || can("cleaner", "bookings.view") || can("cleaner", "guests.view") || can("cleaner", "finance.view") || can("cleaner", "dashboard.view")).toBe(false);
    expect(ROLE_TEXT.cleaner).toMatch(/bare oppgavene sine/);
  });
});
