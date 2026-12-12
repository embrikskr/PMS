import { describe, expect, it } from "vitest";
import { decodeRoleCookie, encodeRoleCookie, pickActiveRole, ROLE_COOKIE_TTL_SECONDS } from "./role-cache";

const U = "00000000-0000-0000-0000-00000000000c";
const ORG_A = "11111111-1111-1111-1111-111111111111";
const ORG_B = "22222222-2222-2222-2222-222222222222";
const SECRET = "test-hemmelighet";
const NOW = 1_800_000_000_000;

describe("pickActiveRole", () => {
  const rows = [
    { organization_id: ORG_A, role: "cleaner" },
    { organization_id: ORG_B, role: "owner" },
  ];
  it("velger fj_org, så profilens standard, så første", () => {
    expect(pickActiveRole(rows, ORG_B, ORG_A)).toEqual({ orgId: ORG_B, role: "owner" });
    expect(pickActiveRole(rows, null, ORG_B)).toEqual({ orgId: ORG_B, role: "owner" });
    expect(pickActiveRole(rows)).toEqual({ orgId: ORG_A, role: "cleaner" });
  });
  it("ugyldig fj_org faller tilbake til første medlemskap", () => {
    expect(pickActiveRole(rows, "finnes-ikke", ORG_B)).toEqual({ orgId: ORG_A, role: "cleaner" });
  });
  it("ingen medlemskap gir null, ukjent rolle blir vasker", () => {
    expect(pickActiveRole([])).toBeNull();
    expect(pickActiveRole([{ organization_id: ORG_A, role: "ny-rolle" }])).toEqual({ orgId: ORG_A, role: "cleaner" });
  });
});

describe("rollecookie", () => {
  it("rundtur", async () => {
    const c = await encodeRoleCookie(U, { orgId: ORG_A, role: "cleaner" }, SECRET, NOW);
    expect(await decodeRoleCookie(c, SECRET, { userId: U }, NOW + 1000)).toEqual({ orgId: ORG_A, role: "cleaner" });
    expect(await decodeRoleCookie(c, SECRET, { userId: U, preferredOrg: ORG_A }, NOW + 1000)).toEqual({ orgId: ORG_A, role: "cleaner" });
  });
  it("avviser endret rolle", async () => {
    const c = await encodeRoleCookie(U, { orgId: ORG_A, role: "cleaner" }, SECRET, NOW);
    expect(await decodeRoleCookie(c.replace(".cleaner.", ".owner."), SECRET, { userId: U }, NOW)).toBeNull();
  });
  it("avviser feil nøkkel, annen bruker, byttet organisasjon og utløpt", async () => {
    const c = await encodeRoleCookie(U, { orgId: ORG_A, role: "staff" }, SECRET, NOW);
    expect(await decodeRoleCookie(c, "annen", { userId: U }, NOW)).toBeNull();
    expect(await decodeRoleCookie(c, SECRET, { userId: "annen-bruker" }, NOW)).toBeNull();
    expect(await decodeRoleCookie(c, SECRET, { userId: U, preferredOrg: ORG_B }, NOW)).toBeNull();
    expect(await decodeRoleCookie(c, SECRET, { userId: U }, NOW + ROLE_COOKIE_TTL_SECONDS * 1000)).toBeNull();
  });
  it("tåler søppel", async () => {
    for (const v of [undefined, "", "a.b.c", "a.b.owner.x.y", `${U}.${ORG_A}.owner.9999999999.`]) {
      expect(await decodeRoleCookie(v, SECRET, { userId: U }, NOW)).toBeNull();
    }
  });
});
