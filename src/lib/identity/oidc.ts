/**
 * Minimal OpenID Connect-klient (authorization code + PKCE) uten eksterne pakker.
 * Brukes mot Idura Verify (tidligere Criipto) eller Signicat, som begge gir BankID, MitID og FTN
 * gjennom samme OIDC-grensesnitt.
 *
 * Miljø: IDV_OIDC_ISSUER (f.eks. https://fjordly.idura.broker), IDV_OIDC_CLIENT_ID,
 * IDV_OIDC_CLIENT_SECRET. Uten disse kjøres demo.
 */
import { createHash, createPublicKey, randomBytes, verify as cryptoVerify, type JsonWebKey } from "node:crypto";

export function oidcConfig() {
  const issuer = process.env.IDV_OIDC_ISSUER?.replace(/\/$/, "") ?? "";
  const clientId = process.env.IDV_OIDC_CLIENT_ID ?? "";
  const clientSecret = process.env.IDV_OIDC_CLIENT_SECRET ?? "";
  return { issuer, clientId, clientSecret, enabled: Boolean(issuer && clientId && clientSecret) };
}

export const b64url = (buf: Buffer) => buf.toString("base64url");
export const randomToken = (bytes = 32) => b64url(randomBytes(bytes));
export const pkceChallenge = (verifier: string) => b64url(createHash("sha256").update(verifier).digest());

interface Discovery {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}

let discoveryCache: { at: number; issuer: string; doc: Discovery } | null = null;
let jwksCache: { at: number; uri: string; keys: (JsonWebKey & { kid?: string })[] } | null = null;

export async function discover(issuer: string): Promise<Discovery> {
  if (discoveryCache && discoveryCache.issuer === issuer && Date.now() - discoveryCache.at < 3600e3) return discoveryCache.doc;
  const res = await fetch(`${issuer}/.well-known/openid-configuration`, { cache: "no-store" });
  if (!res.ok) throw new Error(`OIDC discovery feilet (${res.status})`);
  const doc = (await res.json()) as Discovery;
  discoveryCache = { at: Date.now(), issuer, doc };
  return doc;
}

async function jwks(uri: string, force = false) {
  if (!force && jwksCache && jwksCache.uri === uri && Date.now() - jwksCache.at < 3600e3) return jwksCache.keys;
  const res = await fetch(uri, { cache: "no-store" });
  if (!res.ok) throw new Error(`Kunne ikke hente nøkler (${res.status})`);
  const { keys } = (await res.json()) as { keys: (JsonWebKey & { kid?: string })[] };
  jwksCache = { at: Date.now(), uri, keys };
  return keys;
}

export function authorizeUrl(
  d: Pick<Discovery, "authorization_endpoint">,
  p: { clientId: string; redirectUri: string; state: string; nonce: string; verifier: string; acr: string; uiLocales?: string },
): string {
  const u = new URL(d.authorization_endpoint);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", p.clientId);
  u.searchParams.set("redirect_uri", p.redirectUri);
  u.searchParams.set("scope", "openid");
  u.searchParams.set("state", p.state);
  u.searchParams.set("nonce", p.nonce);
  u.searchParams.set("acr_values", p.acr);
  u.searchParams.set("code_challenge", pkceChallenge(p.verifier));
  u.searchParams.set("code_challenge_method", "S256");
  u.searchParams.set("response_mode", "query");
  if (p.uiLocales) u.searchParams.set("ui_locales", p.uiLocales);
  return u.toString();
}

export interface IdClaims {
  iss: string;
  aud: string | string[];
  sub: string;
  exp: number;
  iat?: number;
  nonce?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  birthdate?: string;
  country?: string;
  identityscheme?: string;
}

export async function exchangeCode(
  d: Pick<Discovery, "token_endpoint">,
  p: { clientId: string; clientSecret: string; code: string; redirectUri: string; verifier: string },
): Promise<string> {
  const body = new URLSearchParams({ grant_type: "authorization_code", code: p.code, redirect_uri: p.redirectUri, code_verifier: p.verifier });
  const res = await fetch(d.token_endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${encodeURIComponent(p.clientId)}:${encodeURIComponent(p.clientSecret)}`).toString("base64")}`,
    },
    body,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string; error_description?: string };
  if (!res.ok || !data.id_token) throw new Error(data.error_description ?? data.error ?? `Token-kallet feilet (${res.status})`);
  return data.id_token;
}

/** Sjekker signatur (RS256/ES256), utsteder, mottaker, utløp og nonce. */
export function verifyIdToken(
  jwt: string,
  keys: (JsonWebKey & { kid?: string })[],
  expect: { issuer: string; clientId: string; nonce: string; now?: number },
): IdClaims {
  const parts = jwt.split(".");
  if (parts.length !== 3) throw new Error("Ugyldig ID-token");
  const [h, p, s] = parts;
  const header = JSON.parse(Buffer.from(h, "base64url").toString()) as { alg: string; kid?: string };
  const key = keys.find((k) => !header.kid || k.kid === header.kid);
  if (!key) throw new Error("Ukjent signaturnøkkel");
  const pub = createPublicKey({ key, format: "jwk" });
  const data = Buffer.from(`${h}.${p}`);
  const sig = Buffer.from(s, "base64url");
  let ok = false;
  if (header.alg === "RS256") ok = cryptoVerify("sha256", data, pub, sig);
  else if (header.alg === "ES256") ok = cryptoVerify("sha256", data, { key: pub, dsaEncoding: "ieee-p1363" }, sig);
  else throw new Error(`Algoritmen ${header.alg} støttes ikke`);
  if (!ok) throw new Error("Signaturen på ID-tokenet er ugyldig");

  const claims = JSON.parse(Buffer.from(p, "base64url").toString()) as IdClaims;
  const now = expect.now ?? Math.floor(Date.now() / 1000);
  if (claims.iss !== expect.issuer) throw new Error("Feil utsteder");
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(expect.clientId)) throw new Error("Feil mottaker");
  if (claims.exp < now - 60) throw new Error("ID-tokenet er utløpt");
  if (claims.nonce !== expect.nonce) throw new Error("Nonce stemmer ikke");
  return claims;
}

export async function verifyWithIssuer(jwt: string, d: Discovery, expect: { issuer: string; clientId: string; nonce: string }) {
  try {
    return verifyIdToken(jwt, await jwks(d.jwks_uri), expect);
  } catch (e) {
    if ((e as Error).message === "Ukjent signaturnøkkel") return verifyIdToken(jwt, await jwks(d.jwks_uri, true), expect);
    throw e;
  }
}
