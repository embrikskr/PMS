import { generateKeyPairSync, sign } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { ageOn, namesMatch } from "./match";
import { authorizeUrl, pkceChallenge, verifyIdToken } from "./oidc";
import { completeDemoVerification, publicVerification, requestVerification, startVerification, updateIdSettings, isBookingVerified } from "./service";
import { getIdentityStore, resetIdentityStore } from "./store";
import { DEMO_ORG_ID, listBookings } from "@/lib/ops/source";

function makeJwt(claims: Record<string, unknown>, kid = "k1") {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const h = Buffer.from(JSON.stringify({ alg: "RS256", kid })).toString("base64url");
  const p = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const s = sign("sha256", Buffer.from(`${h}.${p}`), privateKey).toString("base64url");
  return { jwt: `${h}.${p}.${s}`, jwk: { ...publicKey.export({ format: "jwk" }), kid } };
}

describe("ID-token", () => {
  const base = { iss: "https://x.idura.broker", aud: "client", sub: "abc", exp: 2_000_000_000, nonce: "n1", name: "Kari Nordmann", birthdate: "1990-05-01" };
  it("godtar gyldig signatur og claims", () => {
    const { jwt, jwk } = makeJwt(base);
    const c = verifyIdToken(jwt, [jwk], { issuer: base.iss, clientId: "client", nonce: "n1", now: 1_900_000_000 });
    expect(c.name).toBe("Kari Nordmann");
  });
  it("avviser feil nonce, mottaker og manipulert innhold", () => {
    const { jwt, jwk } = makeJwt(base);
    expect(() => verifyIdToken(jwt, [jwk], { issuer: base.iss, clientId: "client", nonce: "x", now: 1_900_000_000 })).toThrow(/Nonce/);
    expect(() => verifyIdToken(jwt, [jwk], { issuer: base.iss, clientId: "other", nonce: "n1", now: 1_900_000_000 })).toThrow(/mottaker/);
    const [h, , s] = jwt.split(".");
    const forged = `${h}.${Buffer.from(JSON.stringify({ ...base, name: "Ola" })).toString("base64url")}.${s}`;
    expect(() => verifyIdToken(forged, [jwk], { issuer: base.iss, clientId: "client", nonce: "n1", now: 1_900_000_000 })).toThrow(/Signaturen/);
  });
  it("lager authorize-URL med PKCE og acr", () => {
    const url = new URL(authorizeUrl({ authorization_endpoint: "https://x.idura.broker/oauth2/authorize" }, { clientId: "c", redirectUri: "https://app/cb", state: "s", nonce: "n", verifier: "v".repeat(43), acr: "urn:grn:authn:no:bankid:substantial" }));
    expect(url.searchParams.get("acr_values")).toBe("urn:grn:authn:no:bankid:substantial");
    expect(url.searchParams.get("code_challenge")).toBe(pkceChallenge("v".repeat(43)));
    expect(url.searchParams.get("scope")).toBe("openid");
  });
});

describe("navn og alder", () => {
  it("matcher mellomnavn og norske bokstaver", () => {
    expect(namesMatch("Kari Nordmann", "Kari Elise Nordmann")).toBe(true);
    expect(namesMatch("Ståle Ødegård", "STALE ODEGARD")).toBe(true);
    expect(namesMatch("Kari Nordmann", "Ola Nordmann")).toBe(false);
    expect(namesMatch("Kari Nordmann", "Kari Hansen")).toBe(false);
  });
  it("regner alder ved innsjekk", () => {
    expect(ageOn("2002-03-10", new Date(2027, 2, 9))).toBe(24);
    expect(ageOn("2002-03-10", new Date(2027, 2, 10))).toBe(25);
  });
});

describe("flyt (demo)", () => {
  beforeEach(() => resetIdentityStore());
  it("gjesten verifiserer seg, og bookingen blir godkjent", async () => {
    const b = (await listBookings(DEMO_ORG_ID)).find((x) => x.status === "bekreftet")!;
    const v = await requestVerification(DEMO_ORG_ID, b.id);
    expect((await requestVerification(DEMO_ORG_ID, b.id)).id).toBe(v.id);
    const { redirectUrl } = await startVerification(v.token, "no_bankid");
    const state = new URL(redirectUrl).searchParams.get("state")!;
    const done = await completeDemoVerification(v.token, state, true);
    expect(done.status).toBe("verified");
    expect(done.pending).toBeNull();
    expect(await isBookingVerified(DEMO_ORG_ID, b.id)).toBe(true);
    expect((await publicVerification(v.token)).status).toBe("verified");
  });
  it("flagger gjest under minstealder", async () => {
    await updateIdSettings(DEMO_ORG_ID, { minAge: 60 });
    const b = (await listBookings(DEMO_ORG_ID)).find((x) => x.status === "bekreftet")!;
    const v = await requestVerification(DEMO_ORG_ID, b.id);
    const { redirectUrl } = await startVerification(v.token, "se_bankid");
    const done = await completeDemoVerification(v.token, new URL(redirectUrl).searchParams.get("state")!, true);
    expect(done.status).toBe("mismatch");
    expect(done.error).toMatch(/under 60/);
    expect((await getIdentityStore().get(v.id))?.subjectHash).toHaveLength(64);
  });
});
