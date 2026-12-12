/**
 * Det kanalsiden og cron trenger utover selve synkmotoren: koble til og fjerne
 * kalendere, synke en organisasjon, finne åpne dobbeltbookinger og varsle eier.
 * Alt tar en kontekst (lager, provider, e-post) så det kan testes uten nett og database.
 */
import { randomBytes } from "node:crypto";
import { isLocale, type Locale } from "@/i18n/config";
import {
  channelErrorText,
  channelName,
  channelsText,
  conflictAdvice,
  conflictStayLabel,
  type ConflictAdviceKey,
  type ConflictOrigin,
} from "@/i18n/messages/app/channels";
import { todayISO } from "./dates";
import { assertPublicUrl, ICalFetchError } from "./ical/fetch";
import type { ChannelProvider } from "./provider";
import type { ChannelStore, StoredConflict, SyncRunRecord } from "./store";
import { refreshConflicts, syncMany, type SyncResult } from "./sync/engine";
import type { ChannelConnection, ChannelId, ISODate, StayRecord } from "./types";

/** Kanaler verten kan velge når en kalender limes inn. */
export const ICAL_CHANNELS = ["airbnb", "booking", "vrbo", "other"] as const;
export type ICalChannel = (typeof ICAL_CHANNELS)[number];

/** En kalender regnes som utdatert etter så lang tid uten forsøk. */
export const STALE_AFTER_MS = 15 * 60_000;
/** Kanalsiden advarer når ingenting er synket på så lenge. */
export const WARN_AFTER_MS = 30 * 60_000;
/** Eier varsles når en kalender har feilet så mange ganger på rad. */
export const FAILURE_ALERT_AFTER = 3;
const RUN_LOG_DAYS = 30;

const LABELS: Record<ChannelId, string> = {
  airbnb: "Airbnb",
  booking: "Booking.com",
  vrbo: "Vrbo",
  expedia: "Expedia",
  google: "Google",
  direct: "Direkte",
  other: "Annen kalender",
};
export const channelLabel = (c: ChannelId): string => LABELS[c] ?? c;

export interface OutgoingEmail {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  tag?: string;
}

export interface ManageCtx {
  store: ChannelStore;
  providerFor: (c: ChannelConnection) => ChannelProvider | null;
  send: (msg: OutgoingEmail) => Promise<{ ok: boolean }>;
  report: (err: unknown, context: { area: "channels"; [k: string]: string | number | boolean | null | undefined }) => Promise<void>;
  /** Adressen til appen, uten skråstrek til slutt. Brukes i lenker i e-post. */
  appUrl: string;
  now?: () => Date;
  /** DNS-oppslag for validering av lenker (byttes ut i tester). */
  resolve?: (host: string) => Promise<string[]>;
  /** Kalles for enheter der bookinger er endret (push til Channex). */
  afterChange?: (unitId: string) => Promise<void>;
  /** Reserve-mottaker når organisasjonen ikke har en eier med e-post. */
  fallbackEmail?: string | null;
}

const nowOf = (ctx: Pick<ManageCtx, "now">) => ctx.now?.() ?? new Date();

// ---------- Koble til og fjerne ----------

export interface ConnectInput {
  organizationId: string;
  propertyId: string | null;
  unitId: string;
  channel: ICalChannel;
  url: string;
}

export type ConnectResult =
  | { ok: true; connectionId: string; found: number; reservations: number; blocks: number; conflicts: number }
  | { ok: false; error: string };

/**
 * Validerer adressen, lagrer koblingen og kjører første import med en gang.
 * Går importen galt, lagres ingenting, og verten får feilen i klartekst.
 */
export async function connectCalendar(ctx: ManageCtx, input: ConnectInput): Promise<ConnectResult> {
  if (!ICAL_CHANNELS.includes(input.channel)) return { ok: false, error: "Ukjent kanal" };
  const raw = input.url.trim();
  if (!raw) return { ok: false, error: "Lim inn iCal-adressen fra kanalen." };
  if (raw.length > 2000) return { ok: false, error: "Adressen er for lang." };

  let url: URL;
  try {
    url = await assertPublicUrl(raw, ctx.resolve);
  } catch (err) {
    return { ok: false, error: err instanceof ICalFetchError ? err.message : "Ugyldig lenke" };
  }
  if (url.pathname.includes("/api/ical/") && sameHost(url, ctx.appUrl)) {
    return {
      ok: false,
      error: "Dette er din egen eksportadresse. Den skal limes inn hos kanalen. Her limer du inn adressen du får fra kanalen.",
    };
  }

  const existing = (await ctx.store.listConnections({ organizationId: input.organizationId })).filter(
    (c) => c.unitId === input.unitId && c.provider === "ical",
  );
  if (existing.some((c) => sameUrl(c.icalImportUrl, url))) {
    return { ok: false, error: "Denne kalenderen er allerede koblet til eiendommen." };
  }
  if (input.channel !== "other" && existing.some((c) => c.channel === input.channel)) {
    return {
      ok: false,
      error: `Eiendommen har allerede en kalender fra ${channelLabel(input.channel)}. Fjern den først hvis du vil bytte adresse.`,
    };
  }

  let connection: ChannelConnection;
  try {
    connection = await ctx.store.createConnection({
      organizationId: input.organizationId,
      propertyId: input.propertyId,
      unitId: input.unitId,
      provider: "ical",
      channel: input.channel,
      icalImportUrl: url.toString(),
    });
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }

  const [result] = await syncMany([connection], ctx.providerFor, ctx.store, 1, nowOf(ctx));
  if (!result?.ok) {
    await ctx.store.deleteConnection(connection.id).catch(() => {});
    return { ok: false, error: result?.error ?? "Kunne ikke lese kalenderen." };
  }
  const events = await ctx.store.listExternalEvents(connection.id);
  await finishSync(ctx, [connection], [result]);
  return {
    ok: true,
    connectionId: connection.id,
    found: events.length,
    reservations: events.filter((e) => e.kind !== "block").length,
    blocks: events.filter((e) => e.kind === "block").length,
    conflicts: result.conflicts.length,
  };
}

function sameHost(url: URL, appUrl: string): boolean {
  try {
    return new URL(appUrl).host === url.host;
  } catch {
    return false;
  }
}

function sameUrl(stored: string | null | undefined, url: URL): boolean {
  if (!stored) return false;
  try {
    return new URL(stored).toString() === url.toString();
  } catch {
    return stored === url.toString();
  }
}

/**
 * Fjerner en kalender. Kommende opphold og sperringer som bare fantes i den
 * kalenderen tas ut av vår kalender. Opphold som er over blir stående som historikk.
 * Egne bookinger røres aldri.
 */
export async function removeCalendar(
  ctx: ManageCtx,
  organizationId: string,
  connectionId: string,
): Promise<{ ok: true; removed: number } | { ok: false; error: string }> {
  const connection = await ctx.store.getConnection(connectionId);
  if (!connection || connection.organizationId !== organizationId) return { ok: false, error: "Fant ikke kalenderen." };
  const now = nowOf(ctx);
  const today = todayISO(now);
  const events = await ctx.store.listExternalEvents(connectionId);
  let removed = 0;
  for (const ev of events) {
    if (ev.checkOut <= today || !ev.bookingId) continue;
    await ctx.store.cancelBooking(ev.bookingId);
    removed++;
  }
  await ctx.store.deleteConnection(connectionId);
  await refreshConflicts(connection, ctx.store, now);
  if (removed > 0) await ctx.afterChange?.(connection.unitId).catch(() => {});
  return { ok: true, removed };
}

// ---------- Synk ----------

export interface SyncSummary {
  connections: number;
  failed: number;
  created: number;
  updated: number;
  cancelled: number;
  /** Åpne dobbeltbookinger på enhetene som ble synket. */
  conflicts: number;
  results: SyncResult[];
}

/** Synker de oppgitte koblingene, pusher videre, varsler eier og rapporterer feil. Kaster ikke. */
export async function syncConnections(ctx: ManageCtx, connections: ChannelConnection[], concurrency = 4): Promise<SyncSummary> {
  const runnable = connections.filter((c) => c.enabled && ctx.providerFor(c));
  const results = await syncMany(runnable, ctx.providerFor, ctx.store, concurrency, ctx.now?.());
  await finishSync(ctx, runnable, results);
  const conflictKeys = new Set<string>();
  for (const r of results) for (const o of r.conflicts) conflictKeys.add([o.a.id, o.b.id].sort().join("|"));
  return {
    connections: results.length,
    failed: results.filter((r) => !r.ok).length,
    created: results.reduce((n, r) => n + r.created, 0),
    updated: results.reduce((n, r) => n + r.updated, 0),
    cancelled: results.reduce((n, r) => n + r.cancelled, 0),
    conflicts: conflictKeys.size,
    results,
  };
}

export async function syncOrganization(ctx: ManageCtx, organizationId: string): Promise<SyncSummary> {
  return syncConnections(ctx, await ctx.store.listConnections({ organizationId }));
}

/** Cron: alle aktive koblinger i alle organisasjoner. */
export async function syncEverything(ctx: ManageCtx): Promise<SyncSummary> {
  const summary = await syncConnections(ctx, await ctx.store.listConnections());
  const before = new Date(nowOf(ctx).getTime() - RUN_LOG_DAYS * 86_400_000).toISOString();
  await ctx.store.pruneSyncRuns(before).catch(() => {});
  return summary;
}

async function finishSync(ctx: ManageCtx, connections: ChannelConnection[], results: SyncResult[]): Promise<void> {
  const byId = new Map(connections.map((c) => [c.id, c]));
  const touchedUnits = new Set<string>();
  const orgs = new Set<string>();
  for (const r of results) {
    const c = byId.get(r.connectionId);
    if (!c) continue;
    orgs.add(c.organizationId);
    if (r.created + r.updated + r.cancelled > 0) touchedUnits.add(c.unitId);
    // Én rapport når feilen har vart en stund, ikke hvert tiende minutt.
    if (!r.ok && r.consecutiveFailures === FAILURE_ALERT_AFTER) {
      await ctx.report(new Error(r.error ?? "Kanalsynk feilet"), {
        area: "channels",
        connectionId: c.id,
        channel: c.channel,
        provider: c.provider,
        failures: r.consecutiveFailures,
      });
    }
  }
  for (const unitId of touchedUnits) {
    if (!ctx.afterChange) break;
    await ctx.afterChange(unitId).catch((err) => ctx.report(err, { area: "channels", step: "push", unitId }));
  }
  for (const orgId of orgs) {
    await notifyOrganization(ctx, orgId).catch((err) => ctx.report(err, { area: "channels", step: "notify" }));
  }
}

// ---------- Konflikter ----------

export interface ConflictStay {
  bookingId: string;
  channel: ChannelId;
  channelLabel: string;
  kind: StayRecord["kind"];
  checkIn: ISODate;
  checkOut: ISODate;
  /** true når oppholdet kommer fra en kanal, false når det er lagt inn hos oss. */
  imported: boolean;
  /** Kort beskrivelse av hvor oppholdet kommer fra, f.eks. «Airbnb (kalender)» eller «Direktebooking FJ1234». På norsk: bruk `origin` for andre språk. */
  label: string;
  /** Det samme som `label`, uten språk: UI og e-post lager teksten med conflictStayLabel(). */
  origin: ConflictOrigin;
}

export interface ConflictView {
  id: string;
  unitId: string;
  propertyName: string;
  severity: StoredConflict["severity"];
  overlapFrom: ISODate;
  /** Utsjekksdag for overlappet (ikke inkludert). */
  overlapTo: ISODate;
  nights: number;
  detectedAt: string;
  a: ConflictStay;
  b: ConflictStay;
  /** Hva verten bør gjøre, på norsk. */
  advice: string;
  /** Det samme rådet uten språk: UI og e-post lager teksten med conflictAdvice(). */
  adviceKeys: ConflictAdviceKey[];
}

const NB = channelsText.nb;

function toConflictStay(s: StayRecord): ConflictStay {
  const imported = !!s.externalRef;
  let origin: ConflictOrigin;
  if (imported) origin = { type: "imported", via: s.source === "channex" ? "direct" : "calendar" };
  else if (s.kind === "block") origin = { type: "block" };
  else if (s.kind === "owner_stay") origin = { type: "owner_stay" };
  else origin = { type: "booking", direct: s.channel === "direct", code: s.code || null };
  return {
    bookingId: s.id,
    channel: s.channel,
    channelLabel: channelLabel(s.channel),
    kind: s.kind,
    checkIn: s.checkIn,
    checkOut: s.checkOut,
    imported,
    label: conflictStayLabel(NB, { channel: s.channel, origin }),
    origin,
  };
}

function adviceKeysFor(severity: StoredConflict["severity"], a: ConflictStay, b: ConflictStay): ConflictAdviceKey[] {
  const keys: ConflictAdviceKey[] = [];
  const localBlock = [a, b].find((s) => !s.imported && s.kind !== "reservation");
  if (localBlock) keys.push("localBlock");
  else if (severity === "possible_echo") keys.push("echo");
  else keys.push("double");
  if ([a, b].some((s) => s.imported && s.channel === "booking")) keys.push("bookingCom");
  return keys;
}

async function conflictViews(store: ChannelStore, conflicts: StoredConflict[]): Promise<ConflictView[]> {
  if (conflicts.length === 0) return [];
  const stays = await store.getStays([...new Set(conflicts.flatMap((c) => [c.bookingAId, c.bookingBId]))]);
  const byId = new Map(stays.map((s) => [s.id, s]));
  const names = new Map<string, string>();
  const out: ConflictView[] = [];
  for (const c of conflicts) {
    const sa = byId.get(c.bookingAId);
    const sb = byId.get(c.bookingBId);
    if (!sa || !sb) continue;
    if (!names.has(c.unitId)) names.set(c.unitId, await store.getUnitName(c.unitId).catch(() => "Enhet"));
    const a = toConflictStay(sa);
    const b = toConflictStay(sb);
    const adviceKeys = adviceKeysFor(c.severity, a, b);
    out.push({
      id: c.id,
      unitId: c.unitId,
      propertyName: names.get(c.unitId)!,
      severity: c.severity,
      overlapFrom: c.overlapFrom,
      overlapTo: c.overlapTo,
      nights: Math.max(1, daysBetween(c.overlapFrom, c.overlapTo)),
      detectedAt: c.detectedAt,
      a,
      b,
      advice: conflictAdvice(NB, adviceKeys),
      adviceKeys,
    });
  }
  return out.sort((x, y) => x.overlapFrom.localeCompare(y.overlapFrom));
}

/** Åpne dobbeltbookinger for organisasjonen, tidligste først. */
export async function openConflicts(store: ChannelStore, organizationId: string): Promise<ConflictView[]> {
  return conflictViews(store, await store.listConflicts(organizationId, "open"));
}

const daysBetween = (a: ISODate, b: ISODate) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** 2027-01-05 → 5.1.2027 (engelsk: 5 Jan 2027) */
export function formatDate(iso: ISODate, locale: Locale = "nb"): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (locale === "en") {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  }
  return `${d}.${m}.${y}`;
}

const DATE_LOCALE: Record<Locale, string> = { nb: "nb-NO", sv: "sv-SE", da: "da-DK", fi: "fi-FI", en: "en-GB" };

/** Språket varsler til organisasjonen skrives på. Norsk når lageret ikke vet. */
async function orgLocale(store: ChannelStore, organizationId: string): Promise<Locale> {
  try {
    const l = await store.getOrgLocale?.(organizationId);
    return isLocale(l) ? l : "nb";
  } catch {
    return "nb";
  }
}

// ---------- Varsler ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function htmlFromText(text: string, link: string, linkText: string): string {
  const body = text
    .split("\n\n")
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2a2e;max-width:560px">${body}<p style="margin:0"><a href="${esc(link)}">${esc(linkText)}</a></p></div>`;
}

/**
 * Sender e-post til eier(e) for nye dobbeltbookinger (én gang per konflikt) og
 * for kalendere som har feilet flere ganger på rad (én gang per feilperiode).
 */
export async function notifyOrganization(ctx: ManageCtx, organizationId: string): Promise<{ conflicts: number; failures: number }> {
  const now = nowOf(ctx).toISOString();
  const link = `${ctx.appUrl}/app/kanaler`;
  const pending = (await ctx.store.listConflicts(organizationId, "open")).filter((c) => !c.notifiedAt);
  const failing = (await ctx.store.listConnections({ organizationId })).filter(
    (c) => c.enabled && (c.consecutiveFailures ?? 0) >= FAILURE_ALERT_AFTER && !c.failureNotifiedAt,
  );
  if (pending.length === 0 && failing.length === 0) return { conflicts: 0, failures: 0 };

  let recipients = await ctx.store.listOwnerEmails(organizationId);
  if (recipients.length === 0 && ctx.fallbackEmail) recipients = [ctx.fallbackEmail];
  if (recipients.length === 0) {
    // Ingen å varsle. Merk som varslet så vi ikke prøver på nytt hvert tiende minutt.
    await ctx.report(new Error("Kanalvarsel uten mottaker: organisasjonen har ingen eier med e-post"), { area: "channels", step: "notify" });
    await ctx.store.markConflictsNotified(pending.map((c) => c.id), now);
    for (const c of failing) await ctx.store.updateConnection(c.id, { failureNotifiedAt: now });
    return { conflicts: 0, failures: 0 };
  }

  // Varslene skrives på organisasjonens språk.
  const locale = await orgLocale(ctx.store, organizationId);
  const t = channelsText[locale];
  const m = t.mail;
  const date = (iso: ISODate) => formatDate(iso, locale);

  let conflicts = 0;
  const views = await conflictViews(ctx.store, pending);
  // Konflikter der et av oppholdene ikke lenger finnes kan ikke beskrives; ikke prøv igjen.
  const described = new Set(views.map((v) => v.id));
  await ctx.store.markConflictsNotified(pending.filter((c) => !described.has(c.id)).map((c) => c.id), now);
  for (const v of views) {
    const title = v.severity === "double_booking" ? t.conflict.double : t.conflict.echo;
    const from = date(v.overlapFrom);
    const to = date(v.overlapTo);
    const body = [
      m.intro(title, v.propertyName),
      m.overlap(from, to, v.nights),
      [v.a, v.b].map((s, i) => m.stay(i + 1, conflictStayLabel(t, s), date(s.checkIn), date(s.checkOut))).join("\n"),
      conflictAdvice(t, v.adviceKeys),
    ].join("\n\n");
    const res = await ctx.send({
      to: recipients,
      subject: m.conflictSubject(title, v.propertyName, from, to),
      text: `${body}\n\n${m.details(link)}`,
      html: htmlFromText(body, link, m.open),
      tag: "double-booking",
    });
    // Feilet sendingen, prøver vi igjen ved neste synk.
    if (res.ok) {
      await ctx.store.markConflictsNotified([v.id], now);
      conflicts++;
    }
  }
  let failures = 0;
  for (const c of failing) {
    const name = await ctx.store.getUnitName(c.unitId).catch(() => m.theProperty);
    const channel = channelName(t, c.channel);
    const body = [
      m.failIntro(channel, name, c.consecutiveFailures ?? 0),
      m.failError(c.lastError ? channelErrorText(locale, c.lastError) : null),
      m.failAdvice(channel),
      c.lastSyncedAt ? m.lastOk(new Date(c.lastSyncedAt).toLocaleString(DATE_LOCALE[locale], { timeZone: "Europe/Oslo" })) : m.neverSynced,
    ].join("\n\n");
    const res = await ctx.send({
      to: recipients,
      subject: m.failSubject(channel, name),
      text: `${body}\n\n${m.details(link)}`,
      html: htmlFromText(body, link, m.open),
      tag: "calendar-sync-failed",
    });
    if (res.ok) {
      await ctx.store.updateConnection(c.id, { failureNotifiedAt: now });
      failures++;
    }
  }
  return { conflicts, failures };
}

// ---------- Eksport ----------

export function newExportToken(): string {
  return randomBytes(32).toString("hex");
}

/** Eksportadressens hemmelige del for enheten. Lages første gang den trengs. */
export async function ensureExportToken(store: ChannelStore, organizationId: string, unitId: string): Promise<string> {
  const existing = await store.getUnitExportToken(organizationId, unitId);
  if (existing) return existing;
  const token = newExportToken();
  await store.replaceUnitExportToken(organizationId, unitId, token);
  return token;
}

/** Lager ny adresse. Den gamle slutter å virke med en gang. */
export async function rotateExportToken(store: ChannelStore, organizationId: string, unitId: string): Promise<string> {
  const token = newExportToken();
  await store.replaceUnitExportToken(organizationId, unitId, token);
  return token;
}

// ---------- Oversikt til kanalsiden ----------

export interface ConnectionView {
  id: string;
  channel: ChannelId;
  channelLabel: string;
  provider: ChannelConnection["provider"];
  url: string | null;
  enabled: boolean;
  demo: boolean;
  lastSyncedAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  consecutiveFailures: number;
  /** Kommende og pågående opphold fra denne kalenderen. */
  upcoming: number;
  reservations: number;
  blocks: number;
}

export interface RunView {
  at: string;
  connectionId: string;
  channel: ChannelId | null;
  channelLabel: string;
  propertyName: string;
  ok: boolean;
  created: number;
  updated: number;
  cancelled: number;
  error: string | null;
}

export interface PropertyChannels {
  propertyId: string;
  unitId: string;
  name: string;
  /** Hemmelig del av eksportadressen, null hvis den ikke kan lages (f.eks. manglende tilgang). */
  exportToken: string | null;
  connections: ConnectionView[];
}

export interface ChannelOverview {
  properties: PropertyChannels[];
  conflicts: ConflictView[];
  log: RunView[];
  /** Eldste «sist synket» blant aktive kalendere, null hvis ingen kalendere eller aldri synket. */
  oldestSyncAt: string | null;
  /** true når minst én aktiv kalender ikke er synket på over 30 minutter. */
  stale: boolean;
  generatedAt: string;
}

export async function buildOverview(
  store: ChannelStore,
  organizationId: string,
  properties: { id: string; unitId: string; name: string }[],
  opts: { now?: Date; createExportTokens?: boolean } = {},
): Promise<ChannelOverview> {
  const now = opts.now ?? new Date();
  const today = todayISO(now);
  const connections = await store.listConnections({ organizationId });
  const byUnit = new Map<string, ConnectionView[]>();
  const nameByUnit = new Map(properties.map((p) => [p.unitId, p.name]));
  const connById = new Map(connections.map((c) => [c.id, c]));

  for (const c of connections) {
    const events = c.provider === "ical" ? (await store.listExternalEvents(c.id)).filter((e) => e.checkOut > today) : [];
    const view: ConnectionView = {
      id: c.id,
      channel: c.channel,
      channelLabel: channelLabel(c.channel),
      provider: c.provider,
      url: c.icalImportUrl ?? null,
      enabled: c.enabled,
      demo: !!c.demo,
      lastSyncedAt: c.lastSyncedAt ?? null,
      lastAttemptAt: c.lastAttemptAt ?? null,
      lastError: c.lastError ?? null,
      consecutiveFailures: c.consecutiveFailures ?? 0,
      upcoming: events.length,
      reservations: events.filter((e) => e.kind !== "block").length,
      blocks: events.filter((e) => e.kind === "block").length,
    };
    byUnit.set(c.unitId, [...(byUnit.get(c.unitId) ?? []), view]);
  }

  const out: PropertyChannels[] = [];
  for (const p of properties) {
    let exportToken: string | null = null;
    try {
      exportToken = opts.createExportTokens
        ? await ensureExportToken(store, organizationId, p.unitId)
        : await store.getUnitExportToken(organizationId, p.unitId);
    } catch {
      exportToken = null;
    }
    out.push({ propertyId: p.id, unitId: p.unitId, name: p.name, exportToken, connections: byUnit.get(p.unitId) ?? [] });
  }

  const runs: SyncRunRecord[] = await store.listSyncRuns(organizationId, 12);
  const log: RunView[] = runs.map((r) => {
    const c = connById.get(r.connectionId);
    return {
      at: r.finishedAt,
      connectionId: r.connectionId,
      channel: c?.channel ?? null,
      channelLabel: c ? channelLabel(c.channel) : "Fjernet kalender",
      propertyName: c ? (nameByUnit.get(c.unitId) ?? "") : "",
      ok: r.ok,
      created: r.created,
      updated: r.updated,
      cancelled: r.cancelled,
      error: r.error ?? null,
    };
  });

  const active = connections.filter((c) => c.enabled);
  const times = active.map((c) => (c.lastSyncedAt ? Date.parse(c.lastSyncedAt) : 0));
  const oldest = times.length ? Math.min(...times) : null;
  const neverSynced = oldest === 0;
  return {
    properties: out,
    conflicts: await openConflicts(store, organizationId),
    log,
    oldestSyncAt: oldest ? new Date(oldest).toISOString() : null,
    stale: oldest !== null && (neverSynced || now.getTime() - oldest > WARN_AFTER_MS),
    generatedAt: now.toISOString(),
  };
}

/** Koblinger som ikke er forsøkt synket på 15 minutter. */
export function staleConnections(connections: ChannelConnection[], now: Date): ChannelConnection[] {
  return connections.filter((c) => {
    if (!c.enabled) return false;
    const last = Math.max(c.lastAttemptAt ? Date.parse(c.lastAttemptAt) : 0, c.lastSyncedAt ? Date.parse(c.lastSyncedAt) : 0);
    return now.getTime() - last > STALE_AFTER_MS;
  });
}

