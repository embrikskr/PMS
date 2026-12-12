/**
 * Gjeste-ID-verifisering. Verten sender en lenke (/verifiser/[token]), gjesten logger inn med
 * BankID/MitID/FTN, og vi lagrer bare navn, fødselsdato, metode og et hash av pseudonymet.
 * Fødselsnummer bes aldri om (ingen ssn-scope).
 */
import { createHash, randomUUID } from "node:crypto";
import { appUrl } from "@/lib/payments/config";
import * as source from "@/lib/ops/source";
import { ageOn, namesMatch } from "./match";
import { authorizeUrl, discover, exchangeCode, oidcConfig, randomToken, verifyWithIssuer, type IdClaims } from "./oidc";
import { getIdentityStore } from "./store";
import { ACR_VALUES, type GuestVerification, type IdMethod, type IdSettings } from "./types";

export class IdentityError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export const isIdentityDemo = () => !oidcConfig().enabled;
const callbackUrl = () => `${appUrl()}/api/identity/callback`;
const LINK_DAYS = 30;

export function verificationLink(v: Pick<GuestVerification, "token">) {
  return `${appUrl()}/verifiser/${v.token}`;
}

/** Lager (eller gjenbruker) en verifiseringsforespørsel for en booking. */
export async function requestVerification(orgId: string, bookingId: string): Promise<GuestVerification> {
  const store = getIdentityStore();
  const booking = await source.getBooking(orgId, bookingId);
  if (!booking) throw new IdentityError("Fant ikke bookingen", 404);
  const existing = (await store.list(orgId)).find((v) => v.bookingId === booking.id && v.status !== "failed");
  if (existing && new Date(existing.expiresAt) > new Date()) return existing;
  const guest = await source.getGuest(orgId, booking.guestId);
  const now = new Date();
  return store.save({
    id: randomUUID(),
    organizationId: orgId,
    bookingId: booking.id,
    token: randomToken(24),
    status: "requested",
    method: null,
    expectedName: guest?.name ?? "",
    verifiedName: null,
    birthdate: null,
    ageAtCheckIn: null,
    nameMatches: null,
    subjectHash: null,
    pending: null,
    note: null,
    error: null,
    createdAt: now.toISOString(),
    verifiedAt: null,
    expiresAt: new Date(now.getTime() + LINK_DAYS * 86400000).toISOString(),
  });
}

async function openByToken(token: string) {
  const v = await getIdentityStore().byToken(token);
  if (!v) throw new IdentityError("Lenken er ugyldig", 404);
  if (new Date(v.expiresAt) < new Date()) throw new IdentityError("Lenken er utløpt. Be utleier om en ny.", 410);
  return v;
}

/** Gjesten har valgt metode. Svaret er URL-en gjesten sendes til (BankID, eller demo). */
export async function startVerification(token: string, method: IdMethod): Promise<{ redirectUrl: string }> {
  if (!(method in ACR_VALUES)) throw new IdentityError("Ukjent metode");
  const store = getIdentityStore();
  const v = await openByToken(token);
  if (v.status === "verified" || v.status === "manual") return { redirectUrl: verificationLink(v) };
  const pending = { state: randomToken(), nonce: randomToken(), verifier: randomToken(48), method, createdAt: new Date().toISOString() };
  await store.save({ ...v, status: "started", method, pending, error: null });
  if (isIdentityDemo()) return { redirectUrl: `${appUrl()}/verifiser/${v.token}/demo?state=${pending.state}` };
  const cfg = oidcConfig();
  const d = await discover(cfg.issuer);
  const uiLocales = method === "se_bankid" ? "sv" : method === "dk_mitid" ? "da" : method === "fi_ftn" ? "fi" : "nb";
  return {
    redirectUrl: authorizeUrl(d, { clientId: cfg.clientId, redirectUri: callbackUrl(), state: pending.state, nonce: pending.nonce, verifier: pending.verifier, acr: ACR_VALUES[method], uiLocales }),
  };
}

async function finish(v: GuestVerification, claims: Pick<IdClaims, "sub" | "name" | "given_name" | "family_name" | "birthdate">) {
  const store = getIdentityStore();
  const name = claims.name ?? [claims.given_name, claims.family_name].filter(Boolean).join(" ");
  const booking = await source.getBooking(v.organizationId, v.bookingId);
  const settings = await store.getSettings(v.organizationId);
  const age = claims.birthdate && booking ? ageOn(claims.birthdate, booking.checkIn) : null;
  const nameOk = namesMatch(v.expectedName, name);
  const ageOk = !settings.minAge || (age !== null && age >= settings.minAge);
  return store.save({
    ...v,
    status: nameOk && ageOk ? "verified" : "mismatch",
    verifiedName: name || null,
    birthdate: claims.birthdate ?? null,
    ageAtCheckIn: age,
    nameMatches: nameOk,
    subjectHash: createHash("sha256").update(`${v.organizationId}:${claims.sub}`).digest("hex"),
    pending: null,
    error: !nameOk ? "Navnet fra BankID er ikke det samme som på bookingen" : !ageOk ? `Gjesten er under ${settings.minAge} år ved innsjekk` : null,
    verifiedAt: new Date().toISOString(),
  });
}

/** OIDC-callback fra BankID-megleren. */
export async function completeVerification(params: { code?: string | null; state?: string | null; error?: string | null; errorDescription?: string | null }) {
  const store = getIdentityStore();
  if (!params.state) throw new IdentityError("Mangler state");
  const v = await store.byState(params.state);
  if (!v || !v.pending) throw new IdentityError("Innloggingen er utløpt. Prøv igjen.", 400);
  if (Date.now() - new Date(v.pending.createdAt).getTime() > 30 * 60000) {
    await store.save({ ...v, status: "requested", pending: null });
    throw new IdentityError("Innloggingen tok for lang tid. Prøv igjen.", 400);
  }
  if (params.error || !params.code) {
    const cancelled = params.error === "access_denied";
    return store.save({ ...v, status: cancelled ? "requested" : "failed", pending: null, error: cancelled ? null : (params.errorDescription ?? params.error ?? "Ukjent feil") });
  }
  const cfg = oidcConfig();
  const d = await discover(cfg.issuer);
  const idToken = await exchangeCode(d, { clientId: cfg.clientId, clientSecret: cfg.clientSecret, code: params.code, redirectUri: callbackUrl(), verifier: v.pending.verifier });
  const claims = await verifyWithIssuer(idToken, d, { issuer: d.issuer, clientId: cfg.clientId, nonce: v.pending.nonce });
  return finish(v, claims);
}

/** Demo uten BankID-avtale: gjesten "godkjenner" med navnet fra bookingen. */
export async function completeDemoVerification(token: string, state: string, approve: boolean) {
  if (!isIdentityDemo()) throw new IdentityError("Demo er slått av", 403);
  const v = await openByToken(token);
  if (!v.pending || v.pending.state !== state) throw new IdentityError("Ugyldig forespørsel");
  if (!approve) return getIdentityStore().save({ ...v, status: "requested", pending: null });
  return finish(v, { sub: `demo-${v.bookingId}`, name: v.expectedName, birthdate: "1988-04-17" });
}

/** Verten har sett legitimasjon selv (f.eks. utenlandsk gjest uten nordisk eID). */
export async function markManual(orgId: string, id: string, note: string) {
  const store = getIdentityStore();
  const v = await store.get(id);
  if (!v || v.organizationId !== orgId) throw new IdentityError("Fant ikke verifiseringen", 404);
  return store.save({ ...v, status: "manual", note: note.slice(0, 500) || "Sjekket manuelt", pending: null, error: null, verifiedAt: new Date().toISOString() });
}

export async function updateIdSettings(orgId: string, patch: Partial<Omit<IdSettings, "organizationId">>) {
  const store = getIdentityStore();
  const cur = await store.getSettings(orgId);
  return store.saveSettings({ ...cur, ...patch, organizationId: orgId, minAge: Math.max(0, Math.min(99, Math.round(patch.minAge ?? cur.minAge))) });
}

/** Er gjesten godkjent? Brukes før dørkoden sendes når requireBeforeCode er på. */
export async function isBookingVerified(orgId: string, bookingId: string): Promise<boolean> {
  const rows = (await getIdentityStore().list(orgId)).filter((v) => v.bookingId === bookingId);
  return rows.some((v) => v.status === "verified" || v.status === "manual");
}

/** Offentlig visning for gjesten (ingen interne felt). */
export async function publicVerification(token: string) {
  const v = await openByToken(token);
  const booking = await source.getBooking(v.organizationId, v.bookingId);
  const property = booking ? await source.getProperty(v.organizationId, booking.propertyId) : null;
  return {
    status: v.status,
    method: v.method,
    firstName: v.expectedName.split(" ")[0] ?? "",
    property: property ? { name: property.name, image: property.images[0] ?? null, country: property.countryCode } : null,
    checkIn: booking?.checkIn.toISOString() ?? null,
    error: v.status === "mismatch" ? "Vi fikk bekreftet identiteten din, men utleier må se på den før innsjekk." : v.status === "failed" ? v.error : null,
  };
}

export async function verificationOverview(orgId: string) {
  const store = getIdentityStore();
  const [rows, settings, bookings] = await Promise.all([store.list(orgId), store.getSettings(orgId), source.listBookings(orgId, { from: source.today() })]);
  const upcoming = bookings.filter((b) => b.status === "bekreftet" || b.status === "innsjekket").sort((a, b) => +a.checkIn - +b.checkIn);
  const items = await Promise.all(
    upcoming.slice(0, 40).map(async (b) => {
      const v = rows.filter((r) => r.bookingId === b.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0] ?? null;
      const [guest, property] = await Promise.all([source.getGuest(orgId, b.guestId), source.getProperty(orgId, b.propertyId)]);
      return {
        booking: { id: b.id, code: b.code, checkIn: b.checkIn.toISOString(), checkOut: b.checkOut.toISOString(), channel: b.channel },
        guest: guest ? { name: guest.name, country: guest.country, flag: guest.flag } : null,
        property: property ? { id: property.id, name: property.nickname || property.name } : null,
        verification: v
          ? { id: v.id, status: v.status, method: v.method, verifiedName: v.verifiedName, ageAtCheckIn: v.ageAtCheckIn, nameMatches: v.nameMatches, error: v.error, note: v.note, link: verificationLink(v), verifiedAt: v.verifiedAt }
          : null,
      };
    }),
  );
  return { settings, items, demo: isIdentityDemo() };
}
