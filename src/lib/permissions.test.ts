import { describe, expect, it } from "vitest";
import { allowedAppPath, can, homePath, isRestrictedRole, parseRole, requiredPermission, ROLES, visibleNav } from "./permissions";

const ALL_SECTIONS = [
  "/app", "/app/kalender", "/app/bookinger", "/app/innboks", "/app/oppgaver", "/app/hytte", "/app/smartlas",
  "/app/id-verifisering", "/app/avtaler", "/app/eiendommer", "/app/gjester", "/app/anmeldelser", "/app/prising",
  "/app/okonomi", "/app/eiere", "/app/betalinger", "/app/fakturaer", "/app/innsikt", "/app/rapporter", "/app/regler",
  "/app/kanaler", "/app/nettside", "/app/direktebooking", "/app/automatisering", "/app/guidebok",
  "/app/integrasjoner", "/app/ai", "/app/innstillinger", "/app/abonnement",
];

describe("can", () => {
  it("vasker kan bare se og oppdatere egne oppgaver", () => {
    expect(can("cleaner", "tasks.view")).toBe(true);
    expect(can("cleaner", "tasks.updateOwn")).toBe(true);
    for (const p of ["tasks.manage", "bookings.view", "guests.view", "inbox.view", "payments.view", "finance.view", "settings.manage", "team.manage", "billing.manage", "channels.manage", "properties.view"] as const) {
      expect(can("cleaner", p), p).toBe(false);
    }
  });
  it("personale har drift, men ikke penger eller oppsett", () => {
    expect(can("staff", "bookings.view")).toBe(true);
    expect(can("staff", "guests.view")).toBe(true);
    expect(can("staff", "payments.view")).toBe(false);
    expect(can("staff", "channels.manage")).toBe(false);
    expect(can("staff", "settings.manage")).toBe(false);
  });
  it("leder har økonomi og kanaler, men ikke team, innstillinger eller abonnement", () => {
    expect(can("manager", "payments.manage")).toBe(true);
    expect(can("manager", "channels.manage")).toBe(true);
    expect(can("manager", "team.manage")).toBe(false);
    expect(can("manager", "settings.manage")).toBe(false);
    expect(can("manager", "billing.manage")).toBe(false);
  });
  it("eier og admin har alt", () => {
    for (const role of ["owner", "admin"] as const) {
      expect(can(role, "billing.manage")).toBe(true);
      expect(can(role, "team.manage")).toBe(true);
      expect(ALL_SECTIONS.every((p) => allowedAppPath(role, p))).toBe(true);
    }
  });
  it("hver rolle har minst det rollen under har", () => {
    const order = [...ROLES].reverse(); // cleaner → owner
    for (const path of ALL_SECTIONS) {
      let seen = false;
      for (const role of order) {
        const ok = allowedAppPath(role, path);
        if (seen) expect(ok, `${role} ${path}`).toBe(true);
        seen ||= ok;
      }
    }
  });
  it("ukjent eller manglende rolle behandles som vasker", () => {
    expect(can(null, "bookings.view")).toBe(false);
    expect(can("Eier", "bookings.view")).toBe(false);
    expect(can(undefined, "tasks.view")).toBe(true);
    expect(parseRole("owner")).toBe("owner");
    expect(parseRole("superuser")).toBeNull();
  });
});

describe("allowedAppPath", () => {
  it("vasker når bare oppgaver", () => {
    expect(ALL_SECTIONS.filter((p) => allowedAppPath("cleaner", p))).toEqual(["/app/oppgaver"]);
    expect(allowedAppPath("cleaner", "/app/oppgaver/abc-123")).toBe(true);
    expect(allowedAppPath("cleaner", "/app/oppgaver?dag=i-dag")).toBe(true);
    expect(allowedAppPath("cleaner", "/app/oppgaver/")).toBe(true);
  });
  it("lar seg ikke lure av prefiks eller understier", () => {
    expect(allowedAppPath("cleaner", "/app/oppgaver-eksport")).toBe(false);
    expect(allowedAppPath("cleaner", "/app/bookinger/oppgaver")).toBe(false);
    expect(allowedAppPath("cleaner", "/app/")).toBe(false);
    expect(allowedAppPath("cleaner", "/app?x=/app/oppgaver")).toBe(false);
    expect(allowedAppPath("staff", "/app/innstillinger/team")).toBe(false);
  });
  it("ukjente seksjoner krever leder", () => {
    expect(allowedAppPath("cleaner", "/app/noe-nytt")).toBe(false);
    expect(allowedAppPath("staff", "/app/noe-nytt")).toBe(false);
    expect(allowedAppPath("manager", "/app/noe-nytt")).toBe(true);
  });
  it("styrer ikke ruter utenfor /app", () => {
    expect(requiredPermission("/renhold")).toBeNull();
    expect(allowedAppPath("cleaner", "/renhold/abc")).toBe(true);
    expect(allowedAppPath("cleaner", "/application")).toBe(true);
    expect(allowedAppPath("cleaner", "/")).toBe(true);
  });
  it("personale og leder", () => {
    expect(allowedAppPath("staff", "/app")).toBe(true);
    expect(allowedAppPath("staff", "/app/bookinger/123")).toBe(true);
    expect(allowedAppPath("staff", "/app/betalinger")).toBe(false);
    expect(allowedAppPath("staff", "/app/eiere")).toBe(false);
    expect(allowedAppPath("manager", "/app/betalinger")).toBe(true);
    expect(allowedAppPath("manager", "/app/abonnement")).toBe(false);
    expect(allowedAppPath("manager", "/app/innstillinger")).toBe(false);
  });
});

describe("homePath og isRestrictedRole", () => {
  it("vasker sendes til oppgaver, andre til oversikten", () => {
    expect(homePath("cleaner")).toBe("/app/oppgaver");
    expect(homePath(null)).toBe("/app/oppgaver");
    expect(homePath("staff")).toBe("/app");
    expect(homePath("owner")).toBe("/app");
    expect(isRestrictedRole("cleaner")).toBe(true);
    expect(isRestrictedRole("staff")).toBe(false);
  });
  it("startsiden er alltid lov for rollen", () => {
    for (const role of ROLES) expect(allowedAppPath(role, homePath(role))).toBe(true);
  });
});

describe("visibleNav", () => {
  it("filtrerer lenker og beholder rekkefølgen", () => {
    expect(visibleNav("cleaner", ALL_SECTIONS)).toEqual(["/app/oppgaver"]);
    expect(visibleNav("owner", ALL_SECTIONS)).toEqual(ALL_SECTIONS);
    expect(visibleNav("staff", ["/app/betalinger", "/app/innboks", "/app"])).toEqual(["/app/innboks", "/app"]);
  });
  it("tar også objekter med href", () => {
    const items = [{ href: "/app/gjester", label: "Gjester" }, { href: "/app/oppgaver", label: "Oppgaver" }];
    expect(visibleNav("cleaner", items)).toEqual([items[1]]);
  });
});
