import { beforeEach, describe, expect, it } from "vitest";
import { generateCode, isValidCode, isWeakCode, RULES_BY_BRAND } from "./codes";
import { planCodes, codeName } from "./plan";
import { nukiAuthBody } from "./providers/nuki";
import { brandFromSeam } from "./providers/seam";
import { guestWindow, cleanerWindow } from "./window";
import { zonedTime } from "@/lib/ops/time";
import { DEFAULT_LOCK_SETTINGS, type AccessCode, type SmartLock } from "./types";
import { createManualCode, revokeCode, syncLockCodes, doorCodeForBooking } from "./service";
import { getLockStore, resetLockStore } from "./store";
import { DEMO_ORG_ID, listBookings } from "@/lib/ops/source";

const day = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

describe("koder", () => {
  it("følger Nuki-reglene", () => {
    const r = RULES_BY_BRAND.nuki;
    for (let i = 0; i < 200; i++) {
      const c = generateCode(r);
      expect(c).toMatch(/^[1-9]{6}$/);
      expect(c.startsWith("12")).toBe(false);
    }
    expect(isValidCode("123456", r)).toBe(false);
    expect(isValidCode("103456", r)).toBe(false);
    expect(isValidCode("349876", r)).toBe(true);
  });
  it("avviser svake koder", () => {
    expect(isWeakCode("111111")).toBe(true);
    expect(isWeakCode("456789")).toBe(true);
    expect(isWeakCode("987654")).toBe(true);
    expect(isWeakCode("454545")).toBe(true);
    expect(isWeakCode("493817")).toBe(false);
  });
  it("gjenbruker ikke en kode som er i bruk", () => {
    let i = 0;
    // først "345678" (svak), så "345679" (opptatt), så "829174"
    const seq = [3, 4, 5, 6, 7, 8, 3, 4, 5, 6, 7, 9, 8, 2, 9, 1, 7, 4];
    const rand = (n: number) => seq[i++ % seq.length] % n;
    const c = generateCode({ length: 6, allowZero: true, forbiddenPrefixes: [] }, ["345679"], rand);
    expect(c).toBe("829174");
  });
});

describe("tidsvindu", () => {
  const p = { checkInTime: "15:00", checkOutTime: "11:00", timezone: "Europe/Oslo" };
  it("bruker norsk tid, også om sommeren", () => {
    expect(zonedTime("2027-01-10", "15:00").toISOString()).toBe("2027-01-10T14:00:00.000Z");
    expect(zonedTime("2027-07-10", "15:00").toISOString()).toBe("2027-07-10T13:00:00.000Z");
  });
  it("gjestekode fra innsjekk til utsjekk + slakk", () => {
    const w = guestWindow({ checkIn: day("2027-02-05"), checkOut: day("2027-02-08") }, p, { earlyMinutes: 60, lateMinutes: 30 });
    expect(w.startsAt.toISOString()).toBe("2027-02-05T13:00:00.000Z");
    expect(w.endsAt.toISOString()).toBe("2027-02-08T10:30:00.000Z");
  });
  it("renholderkode slutter ved neste innsjekk samme dag", () => {
    const w = cleanerWindow(day("2027-02-08"), day("2027-02-08"), p);
    expect(w.startsAt.toISOString()).toBe("2027-02-08T10:00:00.000Z");
    expect(w.endsAt.toISOString()).toBe("2027-02-08T14:00:00.000Z");
    const free = cleanerWindow(day("2027-02-08"), null, p);
    expect(free.endsAt.toISOString()).toBe("2027-02-08T19:00:00.000Z");
  });
});

const lock: SmartLock = {
  id: "L1",
  organizationId: "o",
  propertyId: "p1",
  provider: "demo",
  brand: "nuki",
  name: "Dør",
  externalId: "x",
  online: true,
  battery: 1,
  offlineCodes: false,
  rules: RULES_BY_BRAND.nuki,
  createdAt: "",
};
const prop = { id: "p1", checkInTime: "15:00", checkOutTime: "11:00", timezone: "Europe/Oslo" };
const settings = { organizationId: "o", ...DEFAULT_LOCK_SETTINGS };
const booking = (id: string, inDay: string, outDay: string, status: "bekreftet" | "avbestilt" = "bekreftet") => ({
  id,
  code: `FJ-${id}`,
  propertyId: "p1",
  checkIn: day(inDay),
  checkOut: day(outDay),
  status,
  guestName: "Ingrid Hansen",
});
const code = (over: Partial<AccessCode>): AccessCode => ({
  id: "c1",
  organizationId: "o",
  lockId: "L1",
  bookingId: "b1",
  taskId: null,
  kind: "guest",
  name: "x",
  code: "349876",
  startsAt: "2027-02-05T14:00:00.000Z",
  endsAt: "2027-02-08T10:30:00.000Z",
  status: "active",
  externalId: "e",
  error: null,
  sentAt: null,
  createdAt: "",
  updatedAt: "",
  ...over,
});

describe("planCodes", () => {
  const now = new Date("2027-02-01T12:00:00Z");
  it("lager gjeste- og renholderkode innenfor horisonten", () => {
    const a = planCodes({ now, settings, locks: [lock], codes: [], properties: [prop], bookings: [booking("b1", "2027-02-05", "2027-02-08"), booking("b2", "2027-03-20", "2027-03-22")] });
    expect(a.filter((x) => x.type === "create").map((x) => x.type === "create" && `${x.kind}:${x.bookingId}`)).toEqual(["guest:b1", "cleaner:b1"]);
  });
  it("fjerner kode ved avbestilling og flytter ved endrede datoer", () => {
    const cancelled = planCodes({ now, settings, locks: [lock], codes: [code({})], properties: [prop], bookings: [booking("b1", "2027-02-05", "2027-02-08", "avbestilt")] });
    expect(cancelled[0]).toMatchObject({ type: "remove" });
    const moved = planCodes({ now, settings: { ...settings, cleanerCodes: false }, locks: [lock], codes: [code({})], properties: [prop], bookings: [booking("b1", "2027-02-06", "2027-02-08")] });
    expect(moved).toHaveLength(1);
    expect(moved[0]).toMatchObject({ type: "reschedule" });
  });
  it("lar riktige koder stå, og markerer gamle som utløpt", () => {
    const ok = planCodes({ now, settings: { ...settings, cleanerCodes: false }, locks: [lock], codes: [code({})], properties: [prop], bookings: [booking("b1", "2027-02-05", "2027-02-08")] });
    expect(ok).toEqual([]);
    const later = planCodes({ now: new Date("2027-02-09T00:00:00Z"), settings: { ...settings, cleanerCodes: false }, locks: [lock], codes: [code({})], properties: [prop], bookings: [booking("b1", "2027-02-05", "2027-02-08")] });
    expect(later[0]).toMatchObject({ type: "expire" });
  });
  it("korte navn for låsens app", () => {
    expect(codeName("Gjest", { code: "FJ-1042", guestName: "Ingrid Hansen" })).toBe("Ingrid FJ-1042");
    expect(codeName("Renhold", { code: "FJ-1042" }).length).toBeLessThanOrEqual(20);
  });
});

describe("leverandører", () => {
  it("Nuki-kroppen har type 13 og tidsvindu", () => {
    const b = nukiAuthBody({ code: "349876", name: "Ingrid FJ-1042 ekstra lang", startsAt: new Date("2027-02-05T14:00:00Z"), endsAt: new Date("2027-02-08T10:30:00Z") });
    expect(b).toMatchObject({ type: 13, code: 349876, allowedFromDate: "2027-02-05T14:00:00.000Z", allowedUntilDate: "2027-02-08T10:30:00.000Z" });
    expect(b.name.length).toBeLessThanOrEqual(20);
  });
  it("kjenner igjen merke fra Seam", () => {
    expect(brandFromSeam("igloohome_lock")).toBe("igloohome");
    expect(brandFromSeam("yale_lock")).toBe("yale");
    expect(brandFromSeam("august_lock", "Yale")).toBe("yale");
  });
});

describe("tjenesten (demo)", () => {
  beforeEach(() => resetLockStore());
  it("lager koder for kommende bookinger og gir dørkoden til meldingen", async () => {
    const res = await syncLockCodes(DEMO_ORG_ID);
    expect(res.created).toBeGreaterThan(0);
    expect(res.failed).toEqual([]);
    const lockProps = new Set((await getLockStore().listLocks(DEMO_ORG_ID)).map((l) => l.propertyId));
    const upcoming = (await listBookings(DEMO_ORG_ID)).find((b) => b.status === "bekreftet" && lockProps.has(b.propertyId) && b.checkIn > new Date());
    if (upcoming) {
      const codes = await doorCodeForBooking(DEMO_ORG_ID, upcoming.id, { markSent: true });
      expect(codes.length).toBeGreaterThan(0);
    }
    const again = await syncLockCodes(DEMO_ORG_ID);
    expect(again.created).toBe(0);
  });
  it("manuell kode kan lages og trekkes tilbake", async () => {
    const [l] = (await getLockStore().listLocks(DEMO_ORG_ID)).filter((x) => x.brand === "nuki");
    await expect(createManualCode(DEMO_ORG_ID, { lockId: l.id, name: "Snekker", startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 3600e3).toISOString(), code: "120000" })).rejects.toThrow(/6 sifre/);
    const c = await createManualCode(DEMO_ORG_ID, { lockId: l.id, name: "Snekker", startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 3600e3).toISOString() });
    expect(c.status).toBe("active");
    expect((await revokeCode(DEMO_ORG_ID, c.id)).status).toBe("removed");
  });
});

describe("melding med dørkode", () => {
  it("sender koden rett ut når ID-sjekk er slått av", async () => {
    const { features } = await import("@/lib/features");
    features.idCheck = false;
    const { doorCodeText } = await import("./message");
    const { updateIdSettings } = await import("@/lib/identity/service");
    resetLockStore();
    const lockProps = new Set((await getLockStore().listLocks(DEMO_ORG_ID)).map((l) => l.propertyId));
    const b = (await listBookings(DEMO_ORG_ID)).find((x) => x.status === "bekreftet" && lockProps.has(x.propertyId) && x.checkIn > new Date())!;
    await updateIdSettings(DEMO_ORG_ID, { requireBeforeCode: true });
    const r = await doorCodeText(DEMO_ORG_ID, b.id);
    await updateIdSettings(DEMO_ORG_ID, { requireBeforeCode: false });
    expect(r.withheld).toBe(false);
    expect(r.text).toMatch(/\d{6}/);
  });

  it("holder igjen koden til gjesten har bekreftet ID når det kreves", async () => {
    const { features } = await import("@/lib/features");
    features.idCheck = true; // ID-sjekk er av som standard (Embrik 12.12), men logikken skal fortsatt virke.
    const { doorCodeText } = await import("./message");
    const { updateIdSettings } = await import("@/lib/identity/service");
    resetLockStore();
    const lockProps = new Set((await getLockStore().listLocks(DEMO_ORG_ID)).map((l) => l.propertyId));
    const b = (await listBookings(DEMO_ORG_ID)).find((x) => x.status === "bekreftet" && lockProps.has(x.propertyId) && x.checkIn > new Date())!;
    expect((await doorCodeText(DEMO_ORG_ID, b.id)).text).toMatch(/\d{6}/);
    await updateIdSettings(DEMO_ORG_ID, { requireBeforeCode: true });
    const held = await doorCodeText(DEMO_ORG_ID, b.id);
    expect(held.withheld).toBe(true);
    expect(held.text).toContain("/verifiser/");
    await updateIdSettings(DEMO_ORG_ID, { requireBeforeCode: false });
  });
});
