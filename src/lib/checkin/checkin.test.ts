import { beforeEach, describe, expect, it } from "vitest";
import { doorCodeText } from "@/lib/locks/message";
import { DEMO_ORG_ID, listBookings } from "@/lib/ops/source";
import {
  acceptContract,
  acceptedContractText,
  CheckinError,
  checkinLinkIfRequired,
  checkinState,
  completeDemoId,
  effectiveRequirements,
  ensureCheckin,
  getRequirements,
  markIdManual,
  publicCheckin,
  setRequirements,
  startIdCheck,
} from "./service";
import { getCheckinStore, resetCheckinStore } from "./store";

async function aBooking() {
  const b = (await listBookings(DEMO_ORG_ID)).find((x) => x.status === "bekreftet" && (x.kind ?? "reservation") === "reservation");
  if (!b) throw new Error("demo mangler booking");
  return b;
}

beforeEach(() => {
  resetCheckinStore();
  delete process.env.STRIPE_SECRET_KEY;
});

describe("krav per eiendom", () => {
  it("eiendommen følger standard, og egen innstilling overstyrer", () => {
    const base = { organizationId: "o", updatedAt: "" };
    const rows = [
      { ...base, propertyId: null, requireId: true, requireContract: true, contractText: "Standard", contractVersion: 2 },
      { ...base, propertyId: "p2", requireId: false, requireContract: true, contractText: "", contractVersion: 0 },
    ];
    expect(effectiveRequirements(rows, "p1")).toMatchObject({ requireId: true, requireContract: true, own: false, contract: { text: "Standard", version: 2, scopePropertyId: null } });
    // Egen innstilling uten egen tekst bruker standardteksten.
    expect(effectiveRequirements(rows, "p2")).toMatchObject({ requireId: false, requireContract: true, own: true, contract: { text: "Standard", scopePropertyId: null } });
    expect(effectiveRequirements([], "p1")).toMatchObject({ requireId: false, requireContract: false });
  });

  it("ny tekst gir ny versjon, lik tekst gjør det ikke", async () => {
    await setRequirements(DEMO_ORG_ID, null, { requireId: false, requireContract: true, contractText: "Regel 1" });
    await setRequirements(DEMO_ORG_ID, null, { requireId: true, requireContract: true, contractText: "Regel 1" });
    expect((await getRequirements(DEMO_ORG_ID, "x")).contract?.version).toBe(1);
    await setRequirements(DEMO_ORG_ID, null, { requireId: true, requireContract: true, contractText: "Regel 1\nRegel 2" });
    expect((await getRequirements(DEMO_ORG_ID, "x")).contract?.version).toBe(2);
  });

  it("kan ikke kreve kontrakt uten tekst", async () => {
    await expect(setRequirements(DEMO_ORG_ID, null, { requireId: false, requireContract: true, contractText: " " })).rejects.toBeInstanceOf(CheckinError);
  });
});

describe("gjestens innsjekk", () => {
  it("ingen krav: ferdig med en gang og ingen lenke", async () => {
    const b = await aBooking();
    expect((await checkinState(DEMO_ORG_ID, b.id)).complete).toBe(true);
    expect(await checkinLinkIfRequired(DEMO_ORG_ID, b.id)).toBeNull();
  });

  it("ID + kontrakt må gjøres før dørkoden sendes", async () => {
    const b = await aBooking();
    await setRequirements(DEMO_ORG_ID, null, { requireId: true, requireContract: true, contractText: "Ingen fest." });
    const c = await ensureCheckin(DEMO_ORG_ID, b.id);
    expect(await checkinLinkIfRequired(DEMO_ORG_ID, b.id)).toContain(`/innsjekk/${c.token}`);

    const code = await doorCodeText(DEMO_ORG_ID, b.id);
    expect(code.withheld).toBe(true);
    expect(code.text).toContain(`/innsjekk/${c.token}`);
    expect(code.text).toContain("ID og leiekontrakt");

    // ID-sjekk i demo: startes, godkjennes på demo-siden.
    const { redirectUrl } = await startIdCheck(c.token, "en");
    expect(redirectUrl).toContain(`/innsjekk/${c.token}/demo-id`);
    await completeDemoId(c.token, true);
    let s = await checkinState(DEMO_ORG_ID, b.id);
    expect(s).toMatchObject({ idDone: true, contractDone: false, complete: false });

    // Kontrakt: feil versjon og manglende navn avvises.
    await expect(acceptContract(c.token, { accepted: true, name: "Kari Nordmann", version: 99 })).rejects.toMatchObject({ code: "changed" });
    await expect(acceptContract(c.token, { accepted: true, name: "Kari", version: 1 })).rejects.toMatchObject({ code: "name" });
    await expect(acceptContract(c.token, { accepted: false, name: "Kari Nordmann", version: 1 })).rejects.toMatchObject({ code: "accept" });
    await acceptContract(c.token, { accepted: true, name: "Kari  Nordmann", version: 1 });
    s = await checkinState(DEMO_ORG_ID, b.id);
    expect(s.complete).toBe(true);

    const saved = await getCheckinStore().byToken(c.token);
    expect(saved?.contractSignedName).toBe("Kari Nordmann");
    expect(saved?.contractSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(await acceptedContractText(DEMO_ORG_ID, b.id)).toMatchObject({ body: "Ingen fest.", version: 1 });
    expect((await doorCodeText(DEMO_ORG_ID, b.id)).text).not.toContain("/innsjekk/");
  });

  it("lagrer ingen persondata fra ID-sjekken", async () => {
    const b = await aBooking();
    await setRequirements(DEMO_ORG_ID, null, { requireId: true, requireContract: false, contractText: "" });
    const c = await ensureCheckin(DEMO_ORG_ID, b.id);
    await startIdCheck(c.token);
    await completeDemoId(c.token, true);
    const row = (await getCheckinStore().byToken(c.token))!;
    expect(Object.keys(row).sort()).not.toContain("birthdate");
    expect(row.idStatus).toBe("verified");
    expect(row.idVerifiedAt).toBeTruthy();
  });

  it("verten kan godkjenne ID manuelt", async () => {
    const b = await aBooking();
    await setRequirements(DEMO_ORG_ID, null, { requireId: true, requireContract: false, contractText: "" });
    await markIdManual(DEMO_ORG_ID, b.id, "Pass ved ankomst");
    expect((await checkinState(DEMO_ORG_ID, b.id)).complete).toBe(true);
  });

  it("gjestesiden viser kravene og kontrakten", async () => {
    const b = await aBooking();
    await setRequirements(DEMO_ORG_ID, null, { requireId: true, requireContract: true, contractText: "Husregler" });
    const c = await ensureCheckin(DEMO_ORG_ID, b.id);
    const p = await publicCheckin(c.token);
    expect(p).toMatchObject({ requireId: true, requireContract: true, contract: { text: "Husregler", version: 1 }, state: { complete: false } });
    await expect(publicCheckin("finnes-ikke-token-123")).rejects.toMatchObject({ code: "invalid" });
  });
});
