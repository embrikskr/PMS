"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CheckCircle2, Copy, Link2, Loader2, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { ComingSoon, ConfirmDialog, InlineError, InlineNotice } from "@/components/app/ActionFeedback";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import type { ChannelOverview, ConflictView, ConnectionView, PropertyChannels } from "@/lib/channels/manage";
import { connectCalendarAction, removeCalendarAction, rotateExportTokenAction, syncNowAction } from "./actions";

type Channel = "airbnb" | "booking" | "vrbo" | "other";

const CHANNELS: { id: Channel; name: string; steps: string[]; importAt: string }[] = [
  {
    id: "airbnb",
    name: "Airbnb",
    steps: [
      "Åpne annonsen i Airbnb og gå til Kalender.",
      "Velg Tilgjengelighet og finn «Koble til kalendere».",
      "Velg «Eksporter kalender» og kopier lenken.",
    ],
    importAt: "Kalender → Tilgjengelighet → Koble til kalendere → Importer kalender",
  },
  {
    id: "booking",
    name: "Booking.com",
    steps: [
      "Logg inn på ekstranettet til Booking.com og åpne Kalender.",
      "Velg «Synkroniser kalendere».",
      "Velg å eksportere kalenderen og kopier lenken.",
    ],
    importAt: "Kalender → Synkroniser kalendere → Legg til kalender (importer)",
  },
  {
    id: "vrbo",
    name: "Vrbo",
    steps: ["Åpne kalenderen for annonsen i Vrbo.", "Finn valget for å importere og eksportere kalender.", "Kopier eksportlenken."],
    importAt: "Kalender → Importer og eksporter → Importer kalender",
  },
  {
    id: "other",
    name: "Annen kalender",
    steps: ["Finn eksportlenken for kalenderen (iCal eller .ics) hos tjenesten.", "Kopier lenken. Den må begynne med https://."],
    importAt: "valget for å importere en kalender (iCal)",
  },
];

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}.${m}.${y}`;
};

/** «for 4 min siden», regnet fra da siden ble hentet (likt på server og klient). */
function ago(iso: string | null, nowIso: string): string {
  if (!iso) return "aldri";
  const min = Math.max(0, Math.round((Date.parse(nowIso) - Date.parse(iso)) / 60_000));
  if (min < 1) return "nå nettopp";
  if (min < 60) return `for ${min} min siden`;
  const h = Math.round(min / 60);
  if (h < 48) return `for ${h} t siden`;
  return `for ${Math.round(h / 24)} dager siden`;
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

function CopyButton({ text, label = "Kopier" }: { text: string; label?: string }) {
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
      {state === "done" ? "Kopiert" : state === "failed" ? "Marker og kopier selv" : label}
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
        <PageHeader title="Kanaler" />
        <InlineError>Kunne ikke hente kalenderkoblingene. Last siden på nytt. Hvis det fortsetter, ta kontakt med oss.</InlineError>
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
      r = { ok: false, error: "Fikk ikke kontakt med serveren. Sjekk nettet og prøv igjen." };
    }
    setSyncing(null);
    if (!r.ok) return setNotice({ ok: false, text: r.error });
    const d = r.data;
    const changes = [d.created && `${d.created} nye`, d.updated && `${d.updated} endret`, d.cancelled && `${d.cancelled} fjernet`].filter(Boolean).join(", ");
    if (d.failed > 0) {
      setNotice({ ok: false, text: `${d.failed} av ${d.connections} kalendere kunne ikke hentes${d.error ? `: ${d.error}` : "."}` });
    } else if (d.connections === 0) {
      setNotice({ ok: true, text: "Ingen kalendere å synke." });
    } else {
      setNotice({ ok: true, text: `Synket ${d.connections} ${d.connections === 1 ? "kalender" : "kalendere"}. ${changes ? `Endringer: ${changes}.` : "Ingen endringer."}` });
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
      r = { ok: false, error: "Fikk ikke kontakt med serveren. Prøv igjen." };
    }
    setBusy(false);
    if (!r.ok) return setDialogError(r.error);
    setRemove(null);
    setNotice({ ok: true, text: `Kalenderen er fjernet.${r.data.removed ? ` ${r.data.removed} kommende opphold fra den er tatt ut av kalenderen din.` : ""}` });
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
      r = { ok: false, error: "Fikk ikke kontakt med serveren. Prøv igjen." };
    }
    setBusy(false);
    if (!r.ok) return setDialogError(r.error);
    setRotate(null);
    setNotice({ ok: true, text: "Ny adresse er laget. Husk å lime den inn hos kanalene, den gamle virker ikke lenger." });
    router.refresh();
  }

  return (
    <div>
      <PageHeader
        title="Kanaler"
        actions={
          <>
            {all.length > 0 && (
              <Button onClick={() => sync()} disabled={syncing !== null}>
                {syncing === "all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Synk alle nå
              </Button>
            )}
            {canManage && overview.properties.length > 0 && (
              <Button variant="primary" onClick={() => setConnectFor(null)}>
                <Plus className="h-4 w-4" />
                Koble til kalender
              </Button>
            )}
          </>
        }
      />

      <p className="mb-4 max-w-3xl text-sm text-muted">
        Kalenderkobling (iCal) synker bare hvilke datoer som er opptatt. Pris, gjestenavn og meldinger følger ikke med, og kanalene henter
        kalenderen din med forsinkelse (ofte en til tre timer), så en dobbeltbooking kan fortsatt skje hvis to gjester bestiller tett på hverandre.
      </p>

      {demo && (
        <InlineNotice className="mb-4">
          Demo: kalendere merket «Eksempel» er ikke ekte og hentes ikke fra Airbnb eller Booking.com. Du kan lime inn en ekte, offentlig
          iCal-adresse for å prøve. Alt nullstilles når serveren startes på nytt.
        </InlineNotice>
      )}

      {notice &&
        (notice.ok ? <InlineNotice className="mb-4">{notice.text}</InlineNotice> : <InlineError className="mb-4">{notice.text}</InlineError>)}

      {overview.stale && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-2xl bg-sol-50 p-4 text-sm ring-1 ring-sol-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sol-600" />
          <div>
            <p className="font-semibold text-ink">Kalenderne er ikke synket på over 30 minutter</p>
            <p className="mt-0.5 text-muted">
              Eldste kalender ble sist synket {ago(overview.oldestSyncAt, now)}. Vi har startet en synk nå. Hvis dette varselet står når du laster
              siden på nytt om et par minutter, kjører ikke den automatiske synken. Trykk «Synk alle nå» og gi oss beskjed.
            </p>
          </div>
        </div>
      )}

      {overview.conflicts.length > 0 && (
        <section className="mb-6 space-y-3" aria-label="Dobbeltbookinger">
          {overview.conflicts.map((c) => (
            <ConflictCard key={c.id} c={c} />
          ))}
        </section>
      )}

      {icalConnections.length > 0 && overview.conflicts.length === 0 && failing.length === 0 && !overview.stale && (
        <p className="mb-4 flex items-center gap-2 text-sm text-muted">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Ingen overlapp funnet mellom kalenderne. Sist synket {ago(overview.oldestSyncAt, now)}.
        </p>
      )}

      {overview.properties.length === 0 && (
        <Card className="p-6 text-sm text-muted">Legg til en eiendom først. Deretter kan du koble kalendere fra Airbnb, Booking.com og Vrbo til den.</Card>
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
                    Koble til kalender
                  </Button>
                ) : undefined
              }
            />
            <div className="px-5 pb-5">
              {p.connections.length === 0 ? (
                <p className="text-sm text-muted">
                  Ingen kalendere koblet til. Bookinger fra Airbnb, Booking.com og andre kanaler vises ikke her før du kobler til kalenderen deres.
                </p>
              ) : (
                <ul className="divide-y divide-sand-100">
                  {p.connections.map((c) => (
                    <li key={c.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start">
                      <Icon channel={c.channel} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">{c.channelLabel}</span>
                          {c.demo && <Badge tone="neutral">Eksempel (demo)</Badge>}
                          {c.provider === "channex" && <Badge tone="neutral">Direkte kobling</Badge>}
                          {c.lastError ? <Badge tone="red">Feil</Badge> : c.lastSyncedAt ? <Badge tone="green">OK</Badge> : <Badge tone="amber">Ikke synket ennå</Badge>}
                        </div>
                        {c.url && <p className="mt-0.5 truncate text-xs text-muted" title={c.url}>{c.url}</p>}
                        <p className="mt-1 text-xs text-muted">
                          Sist synket {ago(c.lastSyncedAt, now)}
                          {c.provider === "ical" && (
                            <>
                              {" · "}
                              {c.upcoming === 0
                                ? "ingen kommende opphold"
                                : `${c.reservations} kommende opphold${c.blocks ? ` og ${c.blocks} ${c.blocks === 1 ? "sperring" : "sperringer"}` : ""}`}
                            </>
                          )}
                        </p>
                        {c.lastError && (
                          <p className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 ring-1 ring-rose-200">
                            {c.lastError}
                            {c.consecutiveFailures > 1 ? ` (${c.consecutiveFailures} forsøk på rad)` : ""}
                            {c.lastAttemptAt ? ` Sist forsøkt ${ago(c.lastAttemptAt, now)}.` : ""} Så lenge feilen varer ser vi ikke nye bookinger fra denne kanalen.
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Button size="sm" onClick={() => sync(c.id)} disabled={syncing !== null}>
                          {syncing === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                          Synk nå
                        </Button>
                        {canManage && c.provider === "ical" && (
                          <Button size="sm" variant="ghost" onClick={() => { setDialogError(null); setRemove({ c, property: p.name }); }}>
                            <Trash2 className="h-3.5 w-3.5" />
                            Fjern
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 rounded-xl bg-sand-50 p-3.5">
                <p className="text-xs font-semibold text-ink">Din kalender ut til kanalene</p>
                <p className="mt-0.5 text-xs text-muted">
                  Lim denne adressen inn hos Airbnb, Booking.com og andre kanaler. Da sperrer de datoene som er opptatt her, også direktebookinger
                  og sperringer du legger inn selv. Uten dette går synken bare én vei.
                </p>
                {p.exportToken ? (
                  <>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        readOnly
                        value={exportUrl(p.exportToken)}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label={`Eksportadresse for ${p.name}`}
                        className="h-8 min-w-0 flex-1 rounded-lg bg-white px-2.5 font-mono text-xs text-ink ring-1 ring-sand-300"
                      />
                      <CopyButton text={exportUrl(p.exportToken)} />
                      {canManage && (
                        <Button size="sm" variant="ghost" onClick={() => { setDialogError(null); setRotate(p); }}>
                          Lag ny adresse
                        </Button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">
                      Adressen er hemmelig: alle som har den kan se hvilke datoer som er opptatt (ikke navn eller pris).
                      {localOrigin ? " Du kjører lokalt nå, så kanalene når ikke denne adressen før appen ligger på nett." : ""}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs text-muted">Bare eier og administrator kan se og kopiere adressen.</p>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {missingUnits.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          Kan ikke kobles til ennå (mangler utleieenhet): {missingUnits.join(", ")}.
        </p>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Synklogg" />
          {overview.log.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted">Ingen endringer er registrert ennå. Loggen viser synker som ga endringer eller feil.</p>
          ) : (
            <ul className="divide-y divide-sand-100 px-5 pb-3">
              {overview.log.map((l, i) => (
                <li key={i} className="flex items-start gap-3 py-3 text-sm">
                  <Icon channel={l.channel ?? "other"} size={24} />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{l.channelLabel}</span>
                    {l.propertyName ? <span className="text-muted"> · {l.propertyName}</span> : null}
                    <span className="block text-xs text-muted">
                      {l.ok
                        ? [l.created && `${l.created} nye`, l.updated && `${l.updated} endret`, l.cancelled && `${l.cancelled} fjernet`].filter(Boolean).join(", ") ||
                          (l.error ?? "Første synk, ingen opphold")
                        : l.error}
                    </span>
                  </span>
                  {l.ok ? l.error ? <Badge tone="amber">Sjekk</Badge> : <Badge tone="green">OK</Badge> : <Badge tone="red">Feil</Badge>}
                  <span className="w-24 shrink-0 text-right text-xs text-muted">{ago(l.at, now)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">Direkte kanalkobling (Channex)</p>
            {channexEnabled ? <Badge tone="green">Slått på</Badge> : <ComingSoon />}
          </div>
          {channexEnabled ? (
            <p className="mt-2 text-xs text-muted">
              Direkte kobling er slått på for denne installasjonen. {channexConnections.length === 0
                ? "Ingen eiendommer er koblet ennå. Koblingen settes opp av oss sammen med deg."
                : `${channexConnections.length} ${channexConnections.length === 1 ? "eiendom er" : "eiendommer er"} koblet. Bookinger, priser og tilgjengelighet går da direkte, uten forsinkelsen i iCal.`}
            </p>
          ) : (
            <p className="mt-2 text-xs text-muted">
              Direkte kobling mot Airbnb, Booking.com og Expedia med priser, gjestedata og oppdatering i løpet av sekunder er ikke tilgjengelig
              ennå. Inntil videre brukes kalenderkobling (iCal) som beskrevet over.
            </p>
          )}
        </Card>
      </div>

      {connectFor !== undefined && (
        <ConnectModal
          properties={overview.properties}
          initialProperty={connectFor}
          exportUrl={exportUrl}
          onClose={() => setConnectFor(undefined)}
          onDone={() => router.refresh()}
        />
      )}

      {remove && (
        <ConfirmDialog
          title={`Fjerne kalenderen fra ${remove.c.channelLabel}?`}
          text={
            <>
              {remove.property}: vi slutter å hente denne kalenderen.{" "}
              {remove.c.upcoming > 0
                ? `${remove.c.upcoming} kommende opphold og sperringer som kom fra den tas ut av kalenderen din, så datoene blir ledige hos deg.`
                : "Den har ingen kommende opphold hos deg."}{" "}
              Opphold som er over blir stående. Dine egne bookinger røres ikke.
            </>
          }
          confirmLabel="Fjern kalender"
          busy={busy}
          error={dialogError}
          onConfirm={confirmRemove}
          onCancel={() => setRemove(null)}
        />
      )}

      {rotate && (
        <ConfirmDialog
          title="Lage ny eksportadresse?"
          text={
            <>
              Den gamle adressen for {rotate.name} slutter å virke med en gang. Kanaler som bruker den får ikke lenger oppdateringer før du har limt
              inn den nye adressen hos dem.
            </>
          }
          confirmLabel="Lag ny adresse"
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
  const real = c.severity === "double_booking";
  return (
    <div role="alert" className="rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-200">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-rose-900">
            {real ? "Mulig dobbeltbooking" : "Samme datoer i to kalendere"}: {c.propertyName}
          </p>
          <p className="mt-0.5 text-sm text-rose-900">
            Overlapp {fmtDate(c.overlapFrom)} til {fmtDate(c.overlapTo)} ({c.nights} {c.nights === 1 ? "natt" : "netter"}).
          </p>
          <ul className="mt-2 space-y-1 text-sm text-ink">
            {[c.a, c.b].map((s) => (
              <li key={s.bookingId} className="flex flex-wrap items-center gap-2">
                <Icon channel={s.imported ? s.channel : "other"} size={20} />
                <span className="font-medium">{s.label}</span>
                <span className="text-muted">
                  {fmtDate(s.checkIn)} til {fmtDate(s.checkOut)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-rose-900">{c.advice}</p>
          <p className="mt-1 text-xs text-rose-800/80">Varselet forsvinner av seg selv når et av oppholdene er flyttet eller avbestilt og kalenderne er synket.</p>
        </div>
      </div>
    </div>
  );
}

function ConnectModal({
  properties,
  initialProperty,
  exportUrl,
  onClose,
  onDone,
}: {
  properties: PropertyChannels[];
  initialProperty: string | null;
  exportUrl: (token: string) => string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [propertyId, setPropertyId] = useState(initialProperty ?? properties[0]?.propertyId ?? "");
  const [channel, setChannel] = useState<Channel>("airbnb");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ found: number; reservations: number; blocks: number; conflicts: number } | null>(null);
  const info = CHANNELS.find((c) => c.id === channel)!;
  const property = properties.find((p) => p.propertyId === propertyId);
  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return setError("Lim inn iCal-adressen fra kanalen.");
    setSaving(true);
    setError(null);
    let r: Awaited<ReturnType<typeof connectCalendarAction>>;
    try {
      r = await connectCalendarAction({ propertyId, channel, url });
    } catch {
      r = { ok: false, error: "Fikk ikke kontakt med serveren. Sjekk nettet og prøv igjen." };
    }
    setSaving(false);
    if (!r.ok) return setError(r.error);
    setResult(r.data);
    onDone();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4" onClick={() => !saving && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Koble til kalender" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">Koble til kalender</h2>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk">
            <X className="h-4 w-4" />
          </button>
        </div>

        {result ? (
          <div className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <p className="font-semibold">
                  {result.found === 0 ? "Kalenderen er koblet til. Den har ingen opphold akkurat nå." : `Fant ${result.found} opphold i kalenderen.`}
                </p>
                {result.found > 0 && (
                  <p className="mt-0.5 text-muted">
                    {result.reservations} {result.reservations === 1 ? "booking" : "bookinger"}
                    {result.blocks ? ` og ${result.blocks} ${result.blocks === 1 ? "sperring" : "sperringer"}` : ""}. De ligger nå i kalenderen din og
                    oppdateres automatisk.
                  </p>
                )}
              </div>
            </div>
            {result.conflicts > 0 && (
              <InlineError>
                {result.conflicts === 1 ? "Ett opphold overlapper" : `${result.conflicts} opphold overlapper`} med noe som allerede ligger i kalenderen din. Se
                varselet øverst på siden.
              </InlineError>
            )}
            {property?.exportToken && (
              <div className="rounded-xl bg-sand-50 p-3.5 text-sm">
                <p className="font-semibold">Neste steg: gi {info.name} din kalender</p>
                <p className="mt-0.5 text-xs text-muted">
                  For at {info.name} skal sperre datoer som er opptatt hos deg, limer du inn denne adressen hos dem under {info.importAt}. Menyene kan
                  hete noe litt annet.
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <input readOnly value={exportUrl(property.exportToken)} onFocus={(e) => e.currentTarget.select()} aria-label="Eksportadresse" className="h-8 min-w-0 flex-1 rounded-lg bg-white px-2.5 font-mono text-xs ring-1 ring-sand-300" />
                  <CopyButton text={exportUrl(property.exportToken)} />
                </div>
              </div>
            )}
            <div className="flex justify-end">
              <Button variant="primary" onClick={onClose}>
                Ferdig
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">Eiendom</span>
                <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className={input}>
                  {properties.map((p) => (
                    <option key={p.propertyId} value={p.propertyId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">Kanal</span>
                <select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className={input}>
                  {CHANNELS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rounded-xl bg-sand-50 p-3.5">
              <p className="text-xs font-semibold text-ink">Slik finner du adressen{channel === "other" ? "" : ` hos ${info.name}`}</p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-muted">
                {info.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              {channel !== "other" && <p className="mt-1.5 text-[11px] text-muted">Menyene hos {info.name} endrer seg av og til. Let etter «eksporter kalender» eller «iCal».</p>}
            </div>

            <label className="block text-sm">
              <span className="text-xs font-medium text-muted">iCal-adresse fra kanalen</span>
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
                Avbryt
              </Button>
              <Button type="submit" variant="primary" disabled={saving || !propertyId}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Henter kalenderen …
                  </>
                ) : (
                  "Koble til og hent"
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
