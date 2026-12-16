"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CheckCircle2, Copy, Link2, Loader2, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { ComingSoon, ConfirmDialog, InlineError, InlineNotice } from "@/components/app/ActionFeedback";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import type { ChannelOverview, ConflictView, ConnectionView, PropertyChannels } from "@/lib/channels/manage";
import { useAppT } from "@/components/app/AppI18n";
import { d } from "@/lib/app/format";
import type { Locale } from "@/i18n/config";
import { channelErrorText, channelName, channelsText, conflictAdvice, conflictStayLabel, type ChannelsText } from "@/i18n/messages/app/channels";
import { connectCalendarAction, removeCalendarAction, rotateExportTokenAction, syncNowAction } from "./actions";

type Channel = "airbnb" | "booking" | "vrbo" | "other";
const CHANNEL_IDS: Channel[] = ["airbnb", "booking", "vrbo", "other"];

/** Dato i et overlapp. Engelsk skriver måneden med bokstaver, ellers 5.1.2027. */
function fmtDate(iso: string, locale: Locale): string {
  const [y, m, day] = iso.split("-").map(Number);
  return d(new Date(y, m - 1, day), locale === "en" ? "d MMM yyyy" : "d.M.yyyy");
}

/** «for 4 min siden», regnet fra da siden ble hentet (likt på server og klient). */
function ago(t: ChannelsText, iso: string | null, nowIso: string): string {
  if (!iso) return t.ago.never;
  const min = Math.max(0, Math.round((Date.parse(nowIso) - Date.parse(iso)) / 60_000));
  if (min < 1) return t.ago.justNow;
  if (min < 60) return t.ago.min(min);
  const h = Math.round(min / 60);
  if (h < 48) return t.ago.hours(h);
  return t.ago.days(Math.round(h / 24));
}

function Icon({ channel, size = 28 }: { channel: string; size?: number }) {
  if (channel === "airbnb" || channel === "booking" || channel === "vrbo" || channel === "expedia" || channel === "google") {
    return <ChannelIcon channel={channel} size={size} />;
  }
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-lg bg-sand-100 text-muted" style={{ width: size, height: size }}>
      <Link2 className="h-3.5 w-3.5" />
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const t = channelsText[useAppT().locale];
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <Button
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("done");
        } catch {
          setState("failed");
        }
      }}
    >
      {state === "done" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {state === "done" ? t.copied : state === "failed" ? t.copyFailed : t.copy}
    </Button>
  );
}

export function ChannelsClient({
  overview,
  canManage,
  demo,
  origin,
  localOrigin,
  channexEnabled,
  missingUnits,
}: {
  overview: ChannelOverview | null;
  canManage: boolean;
  demo: boolean;
  origin: string;
  localOrigin: boolean;
  channexEnabled: boolean;
  missingUnits: string[];
}) {
  const router = useRouter();
  const { locale } = useAppT();
  const t = channelsText[locale];
  const err = (raw: string) => channelErrorText(locale, raw);
  const [connectFor, setConnectFor] = useState<string | null | undefined>(undefined); // undefined = lukket
  const [syncing, setSyncing] = useState<string | null>(null); // koblings-ID eller "all"
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [remove, setRemove] = useState<{ c: ConnectionView; property: string } | null>(null);
  const [rotate, setRotate] = useState<PropertyChannels | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  if (!overview) {
    return (
      <div>
        <PageHeader title={t.title} translated />
        <InlineError>{t.loadFailed}</InlineError>
      </div>
    );
  }

  const now = overview.generatedAt;
  const all = overview.properties.flatMap((p) => p.connections);
  const icalConnections = all.filter((c) => c.provider === "ical");
  const channexConnections = all.filter((c) => c.provider === "channex");
  const failing = all.filter((c) => c.lastError);
  const exportUrl = (token: string) => `${origin}/api/ical/${token}.ics`;

  async function sync(id?: string) {
    setSyncing(id ?? "all");
    setNotice(null);
    let r: Awaited<ReturnType<typeof syncNowAction>>;
    try {
      r = await syncNowAction(id);
    } catch {
      r = { ok: false, error: t.networkError };
    }
    setSyncing(null);
    if (!r.ok) return setNotice({ ok: false, text: err(r.error) });
    const res = r.data;
    const changes = t.changes(res.created, res.updated, res.cancelled);
    if (res.failed > 0) {
      setNotice({ ok: false, text: t.syncFailed(res.failed, res.connections, res.error ? err(res.error) : null) });
    } else if (res.connections === 0) {
      setNotice({ ok: true, text: t.syncNone });
    } else {
      setNotice({ ok: true, text: t.syncDone(res.connections, changes) });
    }
    router.refresh();
  }

  async function confirmRemove() {
    if (!remove) return;
    setBusy(true);
    setDialogError(null);
    let r: Awaited<ReturnType<typeof removeCalendarAction>>;
    try {
      r = await removeCalendarAction(remove.c.id);
    } catch {
      r = { ok: false, error: t.networkErrorShort };
    }
    setBusy(false);
    if (!r.ok) return setDialogError(err(r.error));
    setRemove(null);
    setNotice({ ok: true, text: t.removedOk(r.data.removed) });
    router.refresh();
  }

  async function confirmRotate() {
    if (!rotate) return;
    setBusy(true);
    setDialogError(null);
    let r: Awaited<ReturnType<typeof rotateExportTokenAction>>;
    try {
      r = await rotateExportTokenAction(rotate.propertyId);
    } catch {
      r = { ok: false, error: t.networkErrorShort };
    }
    setBusy(false);
    if (!r.ok) return setDialogError(err(r.error));
    setRotate(null);
    setNotice({ ok: true, text: t.rotatedOk });
    router.refresh();
  }

  return (
    <div>
      <PageHeader
        title={t.title}
        translated
        actions={
          <>
            {all.length > 0 && (
              <Button onClick={() => sync()} disabled={syncing !== null}>
                {syncing === "all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {t.syncAll}
              </Button>
            )}
            {canManage && overview.properties.length > 0 && (
              <Button variant="primary" onClick={() => setConnectFor(null)}>
                <Plus className="h-4 w-4" />
                {t.connect}
              </Button>
            )}
          </>
        }
      />

      <p className="mb-4 max-w-3xl text-sm text-muted">{t.intro}</p>

      {demo && <InlineNotice className="mb-4">{t.demoNotice}</InlineNotice>}

      {notice &&
        (notice.ok ? <InlineNotice className="mb-4">{notice.text}</InlineNotice> : <InlineError className="mb-4">{notice.text}</InlineError>)}

      {overview.stale && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-2xl bg-sol-50 p-4 text-sm ring-1 ring-sol-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sol-600" />
          <div>
            <p className="font-semibold text-ink">{t.staleTitle}</p>
            <p className="mt-0.5 text-muted">{t.staleText(ago(t, overview.oldestSyncAt, now))}</p>
          </div>
        </div>
      )}

      {overview.conflicts.length > 0 && (
        <section className="mb-6 space-y-3" aria-label={t.conflictsLabel}>
          {overview.conflicts.map((c) => (
            <ConflictCard key={c.id} c={c} />
          ))}
        </section>
      )}

      {icalConnections.length > 0 && overview.conflicts.length === 0 && failing.length === 0 && !overview.stale && (
        <p className="mb-4 flex items-center gap-2 text-sm text-muted">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {t.noOverlap(ago(t, overview.oldestSyncAt, now))}
        </p>
      )}

      {overview.properties.length === 0 && (
        <Card className="p-6 text-sm text-muted">{t.noProperties}</Card>
      )}

      <div className="space-y-4">
        {overview.properties.map((p) => (
          <Card key={p.propertyId}>
            <CardHeader
              title={p.name}
              action={
                canManage ? (
                  <Button size="sm" onClick={() => setConnectFor(p.propertyId)}>
                    <Plus className="h-3.5 w-3.5" />
                    {t.connect}
                  </Button>
                ) : undefined
              }
            />
            <div className="px-5 pb-5">
              {p.connections.length === 0 ? (
                <p className="text-sm text-muted">{t.noCalendars}</p>
              ) : (
                <ul className="divide-y divide-sand-100">
                  {p.connections.map((c) => (
                    <li key={c.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start">
                      <Icon channel={c.channel} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">{channelName(t, c.channel, c.channelLabel)}</span>
                          {c.demo && <Badge tone="neutral">{t.badgeExample}</Badge>}
                          {c.provider === "channex" && <Badge tone="neutral">{t.badgeDirect}</Badge>}
                          {c.lastError ? <Badge tone="red">{t.badgeError}</Badge> : c.lastSyncedAt ? <Badge tone="green">{t.badgeOk}</Badge> : <Badge tone="amber">{t.badgeNotSynced}</Badge>}
                        </div>
                        {c.url && <p className="mt-0.5 truncate text-xs text-muted" title={c.url}>{c.url}</p>}
                        <p className="mt-1 text-xs text-muted">
                          {t.lastSynced(ago(t, c.lastSyncedAt, now))}
                          {c.provider === "ical" && (
                            <>
                              {" · "}
                              {c.upcoming === 0 ? t.noUpcoming : t.upcoming(c.reservations, c.blocks)}
                            </>
                          )}
                        </p>
                        {c.lastError && (
                          <p className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 ring-1 ring-rose-200">
                            {err(c.lastError)}
                            {c.consecutiveFailures > 1 ? t.attempts(c.consecutiveFailures) : ""}
                            {c.lastAttemptAt ? t.lastAttempt(ago(t, c.lastAttemptAt, now)) : ""} {t.errorLasts}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Button size="sm" onClick={() => sync(c.id)} disabled={syncing !== null}>
                          {syncing === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                          {t.syncNow}
                        </Button>
                        {canManage && c.provider === "ical" && (
                          <Button size="sm" variant="ghost" onClick={() => { setDialogError(null); setRemove({ c, property: p.name }); }}>
                            <Trash2 className="h-3.5 w-3.5" />
                            {t.remove}
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 rounded-xl bg-sand-50 p-3.5">
                <p className="text-xs font-semibold text-ink">{t.exportTitle}</p>
                <p className="mt-0.5 text-xs text-muted">{t.exportText}</p>
                {p.exportToken ? (
                  <>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        readOnly
                        value={exportUrl(p.exportToken)}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label={t.exportAria(p.name)}
                        className="h-8 min-w-0 flex-1 rounded-lg bg-white px-2.5 font-mono text-xs text-ink ring-1 ring-sand-300"
                      />
                      <CopyButton text={exportUrl(p.exportToken)} />
                      {canManage && (
                        <Button size="sm" variant="ghost" onClick={() => { setDialogError(null); setRotate(p); }}>
                          {t.newAddress}
                        </Button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">
                      {t.exportSecret}
                      {localOrigin ? t.exportLocal : ""}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs text-muted">{t.exportNoAccess}</p>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {missingUnits.length > 0 && (
        <p className="mt-3 text-xs text-muted">{t.missingUnits(missingUnits.join(", "))}</p>
      )}

      <div className={channexEnabled ? "mt-6 grid gap-6 xl:grid-cols-3" : "mt-6"}>
        <Card className="xl:col-span-2">
          <CardHeader title={t.logTitle} />
          {overview.log.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted">{t.logEmpty}</p>
          ) : (
            <ul className="divide-y divide-sand-100 px-5 pb-3">
              {overview.log.map((l, i) => (
                <li key={i} className="flex items-start gap-3 py-3 text-sm">
                  <Icon channel={l.channel ?? "other"} size={24} />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{channelName(t, l.channel, l.channelLabel)}</span>
                    {l.propertyName ? <span className="text-muted"> · {l.propertyName}</span> : null}
                    <span className="block text-xs text-muted">
                      {l.ok
                        ? t.changes(l.created, l.updated, l.cancelled) || (l.error ? err(l.error) : t.logFirst)
                        : l.error
                          ? err(l.error)
                          : null}
                    </span>
                  </span>
                  {l.ok ? l.error ? <Badge tone="amber">{t.badgeCheck}</Badge> : <Badge tone="green">{t.badgeOk}</Badge> : <Badge tone="red">{t.badgeError}</Badge>}
                  <span className="w-24 shrink-0 text-right text-xs text-muted">{ago(t, l.at, now)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Direkte kanalkobling vises først når den er slått på (ingen «kommer snart» til kundene). */}
        {channexEnabled && <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">{t.channexTitle}</p>
            {channexEnabled ? <Badge tone="green">{t.channexOn}</Badge> : <ComingSoon />}
          </div>
          {channexEnabled ? (
            <p className="mt-2 text-xs text-muted">
              {t.channexEnabled} {channexConnections.length === 0 ? t.channexNone : t.channexCount(channexConnections.length)}
            </p>
          ) : (
            <p className="mt-2 text-xs text-muted">{t.channexOff}</p>
          )}
        </Card>}
      </div>

      {connectFor !== undefined && (
        <ConnectModal
          properties={overview.properties}
          initialProperty={connectFor}
          exportUrl={exportUrl}
          localOrigin={localOrigin}
          onClose={() => setConnectFor(undefined)}
          onDone={() => router.refresh()}
        />
      )}

      {remove && (
        <ConfirmDialog
          title={t.removeTitle(channelName(t, remove.c.channel, remove.c.channelLabel))}
          text={t.removeText(remove.property, remove.c.upcoming)}
          confirmLabel={t.removeConfirm}
          busy={busy}
          error={dialogError}
          onConfirm={confirmRemove}
          onCancel={() => setRemove(null)}
        />
      )}

      {rotate && (
        <ConfirmDialog
          title={t.rotateTitle}
          text={t.rotateText(rotate.name)}
          confirmLabel={t.newAddress}
          busy={busy}
          error={dialogError}
          onConfirm={confirmRotate}
          onCancel={() => setRotate(null)}
        />
      )}
    </div>
  );
}

function ConflictCard({ c }: { c: ConflictView }) {
  const { locale } = useAppT();
  const t = channelsText[locale];
  const real = c.severity === "double_booking";
  return (
    <div role="alert" className="rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-200">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-rose-900">
            {real ? t.conflict.double : t.conflict.echo}: {c.propertyName}
          </p>
          <p className="mt-0.5 text-sm text-rose-900">
            {t.conflict.overlap(fmtDate(c.overlapFrom, locale), fmtDate(c.overlapTo, locale), c.nights)}
          </p>
          <ul className="mt-2 space-y-1 text-sm text-ink">
            {[c.a, c.b].map((s) => (
              <li key={s.bookingId} className="flex flex-wrap items-center gap-2">
                <Icon channel={s.imported ? s.channel : "other"} size={20} />
                <span className="font-medium">{conflictStayLabel(t, s)}</span>
                <span className="text-muted">{t.conflict.range(fmtDate(s.checkIn, locale), fmtDate(s.checkOut, locale))}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-rose-900">{conflictAdvice(t, c.adviceKeys)}</p>
          <p className="mt-1 text-xs text-rose-800/80">{t.conflict.autoClear}</p>
        </div>
      </div>
    </div>
  );
}

function ConnectModal({
  properties,
  initialProperty,
  exportUrl,
  localOrigin,
  onClose,
  onDone,
}: {
  properties: PropertyChannels[];
  initialProperty: string | null;
  exportUrl: (token: string) => string;
  /** Kjører appen lokalt? Da når ikke kanalene eksportadressen, og det sier vi fra om. */
  localOrigin: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [propertyId, setPropertyId] = useState(initialProperty ?? properties[0]?.propertyId ?? "");
  const [channel, setChannel] = useState<Channel>("airbnb");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ found: number; reservations: number; blocks: number; conflicts: number } | null>(null);
  const { locale } = useAppT();
  const t = channelsText[locale];
  const m = t.modal;
  const info = t.channels[channel];
  const property = properties.find((p) => p.propertyId === propertyId);
  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return setError(m.pasteUrl);
    setSaving(true);
    setError(null);
    let r: Awaited<ReturnType<typeof connectCalendarAction>>;
    try {
      r = await connectCalendarAction({ propertyId, channel, url });
    } catch {
      r = { ok: false, error: t.networkError };
    }
    setSaving(false);
    if (!r.ok) return setError(channelErrorText(locale, r.error));
    setResult(r.data);
    onDone();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4" onClick={() => !saving && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={m.title} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">{m.title}</h2>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={m.close}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {result ? (
          <div className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <p className="font-semibold">
                  {result.found === 0 ? m.connectedEmpty : m.found(result.found)}
                </p>
                {result.found > 0 && (
                  <p className="mt-0.5 text-muted">{m.foundDetail(result.reservations, result.blocks)}</p>
                )}
              </div>
            </div>
            {result.conflicts > 0 && (
              <InlineError>{m.conflicts(result.conflicts)}</InlineError>
            )}
            {property?.exportToken && (
              <div className="rounded-xl bg-sand-50 p-3.5 text-sm">
                <p className="font-semibold">{m.nextStep(info.name)}</p>
                <p className="mt-0.5 text-xs text-muted">{m.nextStepText(info.name, info.importAt)}</p>
                <div className="mt-2 flex items-center gap-2">
                  <input readOnly value={exportUrl(property.exportToken)} onFocus={(e) => e.currentTarget.select()} aria-label={t.exportAriaShort} className="h-8 min-w-0 flex-1 rounded-lg bg-white px-2.5 font-mono text-xs ring-1 ring-sand-300" />
                  <CopyButton text={exportUrl(property.exportToken)} />
                </div>
                {localOrigin && <p className="mt-1.5 text-[11px] text-muted">{t.exportLocal.trim()}</p>}
              </div>
            )}
            <div className="flex justify-end">
              <Button variant="primary" onClick={onClose}>
                {m.done}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{m.property}</span>
                <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className={input}>
                  {properties.map((p) => (
                    <option key={p.propertyId} value={p.propertyId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{m.channel}</span>
                <select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className={input}>
                  {CHANNEL_IDS.map((id) => (
                    <option key={id} value={id}>
                      {t.channels[id].name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rounded-xl bg-sand-50 p-3.5">
              <p className="text-xs font-semibold text-ink">{m.howTo(channel === "other" ? null : info.name)}</p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-muted">
                {info.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              {channel !== "other" && <p className="mt-1.5 text-[11px] text-muted">{m.menusChange(info.name)}</p>}
            </div>

            <label className="block text-sm">
              <span className="text-xs font-medium text-muted">{m.urlLabel}</span>
              <input
                autoFocus
                type="url"
                inputMode="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
                autoComplete="off"
                spellCheck={false}
                className={input}
              />
            </label>

            {error && <InlineError>{error}</InlineError>}

            <div className="flex items-center justify-end gap-2">
              <Button type="button" onClick={onClose} disabled={saving}>
                {m.cancel}
              </Button>
              <Button type="submit" variant="primary" disabled={saving || !propertyId}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {m.fetching}
                  </>
                ) : (
                  m.submit
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
