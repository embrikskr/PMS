/**
 * Innsjekk før ankomst: krav per eiendom, status per booking og gjestens side /innsjekk/[token].
 *
 *   getRequirements(org, property)   → det som gjelder for eiendommen (egen innstilling, ellers standard)
 *   checkinState(org, booking)       → er gjesten ferdig? Brukes før dørkoden og gjesteguiden vises
 *   ensureCheckin(org, booking)      → lager (eller gjenbruker) lenken til gjesten
 *   startIdCheck / syncIdCheck       → Stripe Identity (eller demo)
 *   acceptContract                   → gjesten godtar kontrakten med navn; versjon og hash lagres
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { appUrl } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { reportError } from "@/lib/observability";
import * as source from "@/lib/ops/source";
import { getCheckinStore } from "./store";
import { idDemoAllowed, idProvider, isIdDemo } from "./stripe-identity";
import type { CheckinRequirements, CheckinState, GuestCheckin, IdCheckStatus } from "./types";

export class CheckinError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code?: string,
  ) {
    super(message);
  }
}

export const MAX_CONTRACT_LENGTH = 30_000;
/** Lenken virker til så mange dager etter utsjekk. */
const LINK_DAYS_AFTER_CHECKOUT = 7;
/** Dokumentbildene slettes hos Stripe så mange dager etter utsjekk. */
export const REDACT_DAYS_AFTER_CHECKOUT = 14;

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

export interface EffectiveRequirements {
  requireId: boolean;
  requireContract: boolean;
  /** Kontrakten som gjelder, med hvilken innstilling (eiendom eller standard) den hører til. */
  contract: { text: string; version: number; scopePropertyId: string | null } | null;
  /** true når eiendommen har egen innstilling. */
  own: boolean;
}

const NONE: EffectiveRequirements = { requireId: false, requireContract: false, contract: null, own: false };

/** Ren funksjon: fra lagrede rader til det som gjelder for en eiendom. */
export function effectiveRequirements(rows: CheckinRequirements[], propertyId: string | null | undefined): EffectiveRequirements {
  const own = propertyId ? rows.find((r) => r.propertyId === propertyId) : undefined;
  const def = rows.find((r) => r.propertyId === null);
  const r = own ?? def;
  if (!r) return NONE;
  // Eiendommen kan bruke standardteksten: tom egen tekst betyr «bruk standard».
  const textRow = r.contractText.trim() ? r : def?.contractText.trim() ? def : null;
  const contract = textRow ? { text: textRow.contractText, version: textRow.contractVersion, scopePropertyId: textRow.propertyId } : null;
  return { requireId: r.requireId, requireContract: r.requireContract && Boolean(contract), contract, own: Boolean(own) };
}

export async function getRequirements(orgId: string, propertyId: string | null | undefined): Promise<EffectiveRequirements> {
  return effectiveRequirements(await getCheckinStore().listRequirements(orgId), propertyId);
}

export interface RequirementsInput {
  requireId: boolean;
  requireContract: boolean;
  contractText: string;
}

/** Lagrer vertens valg. propertyId null = standard. input null på en eiendom = følg standarden. */
export async function setRequirements(orgId: string, propertyId: string | null, input: RequirementsInput | null): Promise<void> {
  const store = getCheckinStore();
  if (input === null) {
    if (propertyId === null) throw new CheckinError("Standarden kan ikke fjernes, bare slås av");
    await store.deleteRequirements(orgId, propertyId);
    return;
  }
  const text = String(input.contractText ?? "").replace(/\r\n/g, "\n").trim();
  if (text.length > MAX_CONTRACT_LENGTH) throw new CheckinError(`Kontrakten kan være på høyst ${MAX_CONTRACT_LENGTH.toLocaleString("nb-NO")} tegn`);
  const rows = await store.listRequirements(orgId);
  const cur = rows.find((r) => r.propertyId === propertyId);
  if (input.requireContract && !text && !(propertyId && rows.find((r) => r.propertyId === null)?.contractText.trim())) {
    throw new CheckinError("Skriv kontrakten eller husreglene før du krever at gjesten godtar dem");
  }
  let version = cur?.contractVersion ?? 0;
  if (text && text !== (cur?.contractText ?? "").trim()) {
    // Ny tekst = ny versjon. Gjester som allerede har godtatt, beholder sin versjon.
    version += 1;
    await store.saveContractVersion({ organizationId: orgId, propertyId, version, body: text, sha256: sha256(text), createdAt: new Date().toISOString() });
  }
  await store.saveRequirements({
    organizationId: orgId,
    propertyId,
    requireId: Boolean(input.requireId),
    requireContract: Boolean(input.requireContract),
    contractText: text,
    contractVersion: version,
    updatedAt: new Date().toISOString(),
  });
}

/** Standard og overstyringer per eiendom, til innstillingssiden. */
export async function listRequirementSettings(orgId: string) {
  const rows = await getCheckinStore().listRequirements(orgId);
  const overrides: Record<string, CheckinRequirements> = {};
  for (const r of rows) if (r.propertyId) overrides[r.propertyId] = r;
  return { default: rows.find((r) => r.propertyId === null) ?? null, overrides, idDemo: isIdDemo() };
}

const idDone = (s: IdCheckStatus) => s === "verified" || s === "manual";

export function stateFrom(req: EffectiveRequirements, c: GuestCheckin | null): CheckinState {
  const idOk = Boolean(c && idDone(c.idStatus));
  const contractOk = Boolean(c?.contractAcceptedAt);
  return {
    requireId: req.requireId,
    requireContract: req.requireContract,
    idDone: idOk,
    contractDone: contractOk,
    complete: (!req.requireId || idOk) && (!req.requireContract || contractOk),
  };
}

/** Har gjesten gjort alt verten krever? Lager ingenting. bookingId kan også være bookingkoden. */
export async function checkinState(orgId: string, bookingId: string): Promise<CheckinState> {
  const booking = await source.getBooking(orgId, bookingId);
  if (!booking) return stateFrom(NONE, null);
  const [req, c] = await Promise.all([getRequirements(orgId, booking.propertyId), getCheckinStore().byBooking(orgId, booking.id)]);
  return stateFrom(req, c);
}

export function checkinLink(c: Pick<GuestCheckin, "token">, lang?: string) {
  return `${appUrl()}/innsjekk/${c.token}${lang ? `?lang=${lang}` : ""}`;
}

function addDays(iso: string | Date, days: number) {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

/** Lager (eller gjenbruker) innsjekk-lenken for en booking. */
export async function ensureCheckin(orgId: string, bookingId: string): Promise<GuestCheckin> {
  const store = getCheckinStore();
  const booking = await source.getBooking(orgId, bookingId);
  if (!booking) throw new CheckinError("Fant ikke bookingen", 404);
  const existing = await store.byBooking(orgId, booking.id);
  const expiresAt = addDays(booking.checkOut, LINK_DAYS_AFTER_CHECKOUT);
  if (existing) return existing.expiresAt === expiresAt ? existing : store.save({ ...existing, expiresAt });
  const now = new Date().toISOString();
  return store.save({
    id: randomUUID(),
    organizationId: orgId,
    bookingId: booking.id,
    propertyId: booking.propertyId ?? null,
    token: randomBytes(18).toString("base64url"),
    idStatus: "not_started",
    idProvider: null,
    idSessionId: null,
    idNameMatches: null,
    idError: null,
    idVerifiedAt: null,
    idRedactedAt: null,
    idNote: null,
    contractVersion: null,
    contractSha256: null,
    contractSignedName: null,
    contractAcceptedAt: null,
    createdAt: now,
    updatedAt: now,
    expiresAt,
  });
}

/** Lenken gjesten skal få, eller null når eiendommen ikke krever noe. Til meldingsmaler. */
export async function checkinLinkIfRequired(orgId: string, bookingId: string, lang?: string): Promise<string | null> {
  const booking = await source.getBooking(orgId, bookingId);
  if (!booking) return null;
  const req = await getRequirements(orgId, booking.propertyId);
  if (!req.requireId && !req.requireContract) return null;
  return checkinLink(await ensureCheckin(orgId, booking.id), lang);
}

async function open(token: string): Promise<GuestCheckin> {
  if (!/^[\w-]{16,64}$/.test(token)) throw new CheckinError("Lenken er ugyldig", 404, "invalid");
  const c = await getCheckinStore().byToken(token);
  if (!c) throw new CheckinError("Lenken er ugyldig", 404, "invalid");
  if (new Date(c.expiresAt) < new Date()) throw new CheckinError("Lenken er utløpt", 410, "invalid");
  return c;
}

// ---------- ID-sjekk ----------

/** Gjesten trykker «Start ID-sjekk». Svaret er siden gjesten sendes til (Stripe eller demo). */
export async function startIdCheck(token: string, lang = "nb"): Promise<{ redirectUrl: string }> {
  const store = getCheckinStore();
  const c = await open(token);
  if (idDone(c.idStatus)) return { redirectUrl: `${checkinLink(c)}?lang=${lang}` };
  if (isIdDemo() && !idDemoAllowed()) throw new CheckinError("ID-sjekk er ikke satt opp ennå. Ta kontakt med utleier.", 503);
  const guest = await guestFor(c);
  const session = await idProvider().create({
    checkinId: c.id,
    organizationId: c.organizationId,
    bookingId: c.bookingId,
    email: guest?.email || undefined,
    returnUrl: `${checkinLink(c)}?lang=${lang}&id=done`,
  });
  await store.save({ ...c, idStatus: "pending", idProvider: "stripe_identity", idSessionId: session.sessionId, idError: null });
  return { redirectUrl: isIdDemo() ? `${session.url}?lang=${lang}` : session.url };
}

async function guestFor(c: GuestCheckin) {
  const booking = await source.getBooking(c.organizationId, c.bookingId);
  return booking ? source.getGuest(c.organizationId, booking.guestId) : null;
}

/** Henter fersk status fra Stripe (når gjesten kommer tilbake, og fra webhooken). */
export async function syncIdCheck(c: GuestCheckin): Promise<GuestCheckin> {
  if (!c.idSessionId || idDone(c.idStatus) || isIdDemo()) return c;
  const guest = await guestFor(c);
  const r = await idProvider().check(c.idSessionId, guest?.name ?? "");
  if (r.status === c.idStatus && r.error === c.idError) return c;
  return getCheckinStore().save({
    ...c,
    idStatus: r.status,
    idNameMatches: r.nameMatches,
    idError: r.error,
    idVerifiedAt: r.status === "verified" ? new Date().toISOString() : c.idVerifiedAt,
  });
}

/** Webhook: identity.verification_session.* */
export async function syncIdSession(sessionId: string): Promise<boolean> {
  const c = await getCheckinStore().bySession(sessionId);
  if (!c) return false;
  await syncIdCheck(c);
  return true;
}

/** Demo uten Stripe-nøkkel: gjesten godkjenner selv. */
export async function completeDemoId(token: string, approve: boolean): Promise<void> {
  if (!idDemoAllowed()) throw new CheckinError("Demo er slått av", 403);
  const c = await open(token);
  await getCheckinStore().save({
    ...c,
    idStatus: approve ? "verified" : "failed",
    idProvider: "stripe_identity",
    idNameMatches: approve ? true : null,
    idError: approve ? null : "document_unverified_other",
    idVerifiedAt: approve ? new Date().toISOString() : null,
  });
}

/** Verten har sett legitimasjon selv (f.eks. gjesten fikk ikke til ID-sjekken på mobilen). */
export async function markIdManual(orgId: string, bookingId: string, note: string): Promise<GuestCheckin> {
  const c = await ensureCheckin(orgId, bookingId);
  return getCheckinStore().save({ ...c, idStatus: "manual", idProvider: c.idProvider ?? "manual", idNote: note.trim().slice(0, 500) || "Sjekket manuelt", idError: null, idVerifiedAt: new Date().toISOString() });
}

// ---------- Kontrakt ----------

export async function acceptContract(token: string, input: { accepted: boolean; name: string; version: number }): Promise<GuestCheckin> {
  const c = await open(token);
  if (!input.accepted) throw new CheckinError("Kryss av for at du godtar kontrakten", 400, "accept");
  const name = String(input.name ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 120 || !name.includes(" ")) throw new CheckinError("Skriv fullt navn", 400, "name");
  const req = await getRequirements(c.organizationId, c.propertyId);
  if (!req.contract) throw new CheckinError("Utleier har ingen kontrakt for denne eiendommen", 409);
  if (Number(input.version) !== req.contract.version) throw new CheckinError("Kontrakten er endret", 409, "changed");
  return getCheckinStore().save({
    ...c,
    contractVersion: req.contract.version,
    contractSha256: sha256(req.contract.text),
    contractSignedName: name,
    contractAcceptedAt: new Date().toISOString(),
  });
}

/** Teksten gjesten godtok, til verten (f.eks. ved en tvist). */
export async function acceptedContractText(orgId: string, bookingId: string) {
  const store = getCheckinStore();
  const c = await store.byBooking(orgId, bookingId);
  if (!c?.contractAcceptedAt || !c.contractVersion) return null;
  const req = await getRequirements(orgId, c.propertyId);
  const scope = req.contract?.scopePropertyId ?? null;
  const v = (await store.getContractVersion(orgId, scope, c.contractVersion)) ?? (await store.getContractVersion(orgId, c.propertyId, c.contractVersion));
  return v && v.sha256 === c.contractSha256 ? { body: v.body, version: v.version, signedName: c.contractSignedName, acceptedAt: c.contractAcceptedAt } : null;
}

// ---------- Gjestens side ----------

export async function publicCheckin(token: string, opts: { returnedFromId?: boolean } = {}) {
  let c = await open(token);
  if (opts.returnedFromId || c.idStatus === "pending" || c.idStatus === "processing") {
    c = await syncIdCheck(c).catch(async (err) => {
      await reportError(err, { area: "booking", step: "checkin.sync-id" });
      return c;
    });
  }
  const booking = await source.getBooking(c.organizationId, c.bookingId);
  const [property, guest, req] = await Promise.all([
    booking ? source.getProperty(c.organizationId, booking.propertyId) : null,
    booking ? source.getGuest(c.organizationId, booking.guestId) : null,
    getRequirements(c.organizationId, c.propertyId ?? booking?.propertyId),
  ]);
  const deposit = booking?.channel === "direct" ? await depositFor(c.organizationId, booking.id) : null;
  return {
    firstName: (guest?.name ?? "").split(" ")[0] ?? "",
    property: property ? { name: property.name, image: property.images[0] ?? null, id: property.id } : null,
    checkIn: booking ? new Date(booking.checkIn).toISOString() : null,
    channel: booking?.channel ?? null,
    requireId: req.requireId,
    requireContract: req.requireContract,
    contract: req.requireContract && req.contract ? { text: req.contract.text, version: req.contract.version } : null,
    id: { status: c.idStatus, error: c.idError },
    accepted: c.contractAcceptedAt ? { name: c.contractSignedName ?? "", at: c.contractAcceptedAt, version: c.contractVersion } : null,
    deposit,
    state: stateFrom(req, c),
    demo: isIdDemo(),
  };
}

async function depositFor(orgId: string, bookingId: string) {
  try {
    const hold = (await getPaymentStore().listDepositHolds(orgId)).find((h) => h.bookingId === bookingId && h.status !== "cancelled");
    if (!hold) return null;
    const days = Math.max(0, Math.round((Date.parse(`${hold.checkIn}T12:00:00Z`) - Date.parse(`${hold.holdOn}T12:00:00Z`)) / 86_400_000));
    return { amount: hold.amount, currency: hold.currency, status: hold.status, daysBefore: days };
  } catch {
    return null;
  }
}

// ---------- Verten ----------

/** Kommende bookinger med krav og status, til dashbordet. */
export async function checkinOverview(orgId: string) {
  const store = getCheckinStore();
  const [rows, reqRows, bookings, props] = await Promise.all([
    store.list(orgId),
    store.listRequirements(orgId),
    source.listBookings(orgId, { from: source.today() }),
    source.listProperties(orgId),
  ]);
  const upcoming = bookings
    .filter((b) => (b.status === "bekreftet" || b.status === "innsjekket") && (b.kind ?? "reservation") === "reservation")
    .sort((a, b) => +new Date(a.checkIn) - +new Date(b.checkIn))
    .slice(0, 60);
  const items = [];
  for (const b of upcoming) {
    const req = effectiveRequirements(reqRows, b.propertyId);
    if (!req.requireId && !req.requireContract) continue;
    const c = rows.find((r) => r.bookingId === b.id) ?? null;
    const guest = await source.getGuest(orgId, b.guestId);
    const p = props.find((x) => x.id === b.propertyId);
    items.push({
      bookingId: b.id,
      code: b.code,
      channel: b.channel,
      checkIn: new Date(b.checkIn).toISOString(),
      checkOut: new Date(b.checkOut).toISOString(),
      guestName: guest?.name ?? "",
      propertyName: p ? p.nickname || p.name : "",
      requireId: req.requireId,
      requireContract: req.requireContract,
      idStatus: c?.idStatus ?? "not_started",
      idNameMatches: c?.idNameMatches ?? null,
      idError: c?.idError ?? null,
      idNote: c?.idNote ?? null,
      contractAcceptedAt: c?.contractAcceptedAt ?? null,
      contractSignedName: c?.contractSignedName ?? null,
      contractVersion: c?.contractVersion ?? null,
      link: c ? checkinLink(c) : null,
      complete: stateFrom(req, c).complete,
    });
  }
  return { items, idDemo: isIdDemo() };
}

/** Daglig: slett dokumentbildene hos Stripe etter oppholdet. Vi beholder bare ja/nei og tidspunkt. */
export async function redactFinishedIdChecks(now = new Date()): Promise<{ redacted: number }> {
  if (isIdDemo()) return { redacted: 0 };
  const store = getCheckinStore();
  let redacted = 0;
  for (const c of await store.listUnredacted()) {
    try {
      const booking = await source.getBooking(c.organizationId, c.bookingId);
      const due = booking ? addDays(booking.checkOut, REDACT_DAYS_AFTER_CHECKOUT) : c.expiresAt;
      if (new Date(due) > now) continue;
      // Stripe tillater redact bare for verified og requires_input. Avbrutte/ubrukte økter har ingen bilder å slette.
      if (c.idStatus === "verified" || c.idStatus === "failed" || c.idStatus === "pending") await idProvider().redact(c.idSessionId!).catch((err) => {
        if (!/cannot be redacted|status/i.test(String((err as Error)?.message))) throw err;
      });
      await store.save({ ...c, idRedactedAt: now.toISOString() });
      redacted++;
    } catch (err) {
      await reportError(err, { area: "cron", step: "checkin.redact", checkinId: c.id });
    }
  }
  return { redacted };
}
