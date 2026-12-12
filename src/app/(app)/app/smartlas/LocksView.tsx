"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertTriangle,
  BatteryLow,
  BatteryMedium,
  BatteryFull,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Plug,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Empty,
  PageHeader,
  Progress,
  Tabs,
  Toggle,
} from "@/components/app/ui";
import {
  BRAND_LABEL,
  type AccessCode,
  type LockBrand,
  type LockProviderId,
  type LockSettings,
} from "@/lib/locks/types";

export interface LockRow {
  id: string;
  name: string;
  brand: LockBrand;
  provider: LockProviderId;
  propertyId: string | null;
  online: boolean;
  battery: number | null;
  offlineCodes: boolean;
  rule: string;
}

export interface CodeRow {
  id: string;
  lockId: string;
  kind: AccessCode["kind"];
  name: string;
  code: string;
  startsAt: string;
  endsAt: string;
  status: AccessCode["status"];
  error: string | null;
  sentAt: string | null;
  booking: { id: string; code: string; guest: string } | null;
}

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

const statusLabel: Record<
  AccessCode["status"],
  [string, "green" | "amber" | "red" | "neutral" | "blue"]
> = {
  pending: ["Venter", "neutral"],
  setting: ["Sendes til lås", "blue"],
  active: ["I låsen", "green"],
  removing: ["Fjernes", "neutral"],
  removed: ["Fjernet", "neutral"],
  expired: ["Utløpt", "neutral"],
  failed: ["Feil", "red"],
};

const kindLabel: Record<AccessCode["kind"], string> = {
  guest: "Gjest",
  cleaner: "Renhold",
  manual: "Manuell",
};

async function post(payload: unknown) {
  const res = await fetch("/api/locks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Noe gikk galt");
  return data;
}

function Battery({ value }: { value: number | null }) {
  if (value === null)
    return <span className="text-xs text-muted">Batteri ukjent</span>;
  const pct = Math.round(value * 100);
  const Icon = pct < 25 ? BatteryLow : pct < 60 ? BatteryMedium : BatteryFull;
  return (
    <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
      <Icon
        className={clsx("h-4 w-4", pct < 25 ? "text-rose-600" : "text-muted")}
      />
      <div className="w-16 shrink-0">
        <Progress
          value={pct}
          color={
            pct < 25
              ? "bg-rose-500"
              : pct < 60
                ? "bg-sol-400"
                : "bg-emerald-500"
          }
        />
      </div>
      <span
        className={clsx(
          "text-xs tabular-nums",
          pct < 25 ? "font-medium text-rose-700" : "text-muted",
        )}
      >
        {pct} %
      </span>
    </div>
  );
}

export function LocksView({
  locks,
  codes,
  settings,
  providers,
  properties,
}: {
  locks: LockRow[];
  codes: CodeRow[];
  settings: LockSettings;
  providers: { id: LockProviderId; configured: boolean }[];
  properties: { id: string; name: string; lockType: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(
    null,
  );
  const [tab, setTab] = useState<"kommende" | "alle">("kommende");
  const [shown, setShown] = useState<Set<string>>(new Set());
  const [showNew, setShowNew] = useState(false);
  const [showConnect, setShowConnect] = useState(false);

  const lockName = (id: string) =>
    locks.find((l) => l.id === id)?.name ?? "Lås";

  async function run(
    key: string,
    payload: unknown,
    ok?: (d: Record<string, unknown>) => string,
  ) {
    setBusy(key);
    setMsg(null);
    try {
      const d = await post(payload);
      if (ok) setMsg({ tone: "ok", text: ok(d) });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "err", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const now = Date.now();
  const list = useMemo(
    () =>
      codes
        .filter(
          (c) =>
            tab === "alle" ||
            (c.status !== "expired" && new Date(c.endsAt).getTime() > now),
        )
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [codes, tab, now],
  );
  const activeNow = codes.filter(
    (c) =>
      c.status === "active" &&
      new Date(c.startsAt).getTime() <= now &&
      new Date(c.endsAt).getTime() > now,
  ).length;
  const lowBattery = locks.filter(
    (l) => l.battery !== null && l.battery < 0.25,
  );
  const failed = codes.filter((c) => c.status === "failed");
  const noLock = properties.filter(
    (p) => !locks.some((l) => l.propertyId === p.id),
  );

  return (
    <div>
      <PageHeader
        title="Smartlås"
        subtitle="Hver gjest får sin egen kode som bare virker under oppholdet. Renholder får en egen kode mellom utsjekk og neste innsjekk."
        actions={
          <>
            <Button onClick={() => setShowConnect((v) => !v)}>
              <Plug className="h-4 w-4" />
              Koble til lås
            </Button>
            <Button onClick={() => setShowNew((v) => !v)}>
              <Plus className="h-4 w-4" />
              Ny kode
            </Button>
            <Button
              variant="primary"
              disabled={busy !== null}
              onClick={() =>
                run("sync", { action: "sync" }, (d) => {
                  const n =
                    (d.created as number) +
                    (d.rescheduled as number) +
                    (d.removed as number);
                  return n === 0
                    ? "Alle koder er oppdatert."
                    : `${d.created} nye, ${d.rescheduled} flyttet, ${d.removed} fjernet.`;
                })
              }
            >
              {busy === "sync" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Synk koder
            </Button>
          </>
        }
      />

      {msg && (
        <div
          className={clsx(
            "mb-4 flex items-start justify-between gap-3 rounded-md px-4 py-3 text-sm",
            msg.tone === "ok"
              ? "bg-emerald-50 text-emerald-800"
              : "bg-rose-50 text-rose-800",
          )}
          role="status"
        >
          {msg.text}
          <button
            onClick={() => setMsg(null)}
            aria-label="Lukk"
            className="cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted">Låser</p>
          <p className="mt-1 text-2xl font-semibold">
            {locks.filter((l) => l.online).length}
            <span className="text-base font-normal text-muted">
              {" "}
              / {locks.length} på nett
            </span>
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Koder som virker nå</p>
          <p className="mt-1 text-2xl font-semibold">{activeNow}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Lavt batteri</p>
          <p
            className={clsx(
              "mt-1 text-2xl font-semibold",
              lowBattery.length && "text-rose-600",
            )}
          >
            {lowBattery.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Koder med feil</p>
          <p
            className={clsx(
              "mt-1 text-2xl font-semibold",
              failed.length && "text-rose-600",
            )}
          >
            {failed.length}
          </p>
        </Card>
      </div>

      {showConnect && (
        <ConnectPanel
          providers={providers}
          busy={busy}
          onImport={(p) =>
            run(
              `import-${p}`,
              { action: "import", provider: p },
              (d) => `${d.added} nye låser, ${d.updated} oppdatert.`,
            )
          }
        />
      )}
      {showNew && (
        <NewCodeForm
          locks={locks}
          busy={busy === "code"}
          onSubmit={(v) =>
            run(
              "code",
              { action: "code", ...v },
              (d) => `Koden ${d.code || "(lages av låsen)"} er lagt inn.`,
            ).then(() => setShowNew(false))
          }
        />
      )}

      <Card className="mb-6">
        <CardHeader
          title="Koder"
          subtitle="Lages automatisk for bekreftede bookinger og fjernes ved avbestilling."
          icon={<KeyRound className="h-5 w-5 text-fjord-500" />}
          action={
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                {
                  id: "kommende",
                  label: "Kommende",
                  count: codes.filter(
                    (c) =>
                      c.status !== "expired" &&
                      new Date(c.endsAt).getTime() > now,
                  ).length,
                },
                { id: "alle", label: "Alle" },
              ]}
            />
          }
        />
        {list.length === 0 ? (
          <Empty
            icon={<KeyRound className="h-6 w-6" />}
            title="Ingen koder ennå"
            text="Koble en lås til en eiendom, så lages kodene for kommende bookinger."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-y border-sand-200 bg-sand-50 text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">Hvem</th>
                  <th className="px-3 py-2 font-medium">Lås</th>
                  <th className="px-3 py-2 font-medium">Kode</th>
                  <th className="px-3 py-2 font-medium">Gyldig</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-5 py-2" />
                </tr>
              </thead>
              <tbody>
                {list.map((c) => {
                  const [label, tone] = statusLabel[c.status];
                  const visible = shown.has(c.id);
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-sand-100 last:border-0"
                    >
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">
                          {c.booking ? c.booking.guest || c.name : c.name}
                        </p>
                        <p className="text-xs text-muted">
                          {kindLabel[c.kind]}
                          {c.booking && ` · ${c.booking.code}`}
                          {c.sentAt && " · sendt til gjest"}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {lockName(c.lockId)}
                      </td>
                      <td className="px-3 py-3">
                        {c.code ? (
                          <button
                            onClick={() =>
                              setShown(
                                (s) =>
                                  new Set(
                                    s.has(c.id)
                                      ? [...s].filter((x) => x !== c.id)
                                      : [...s, c.id],
                                  ),
                              )
                            }
                            className="inline-flex cursor-pointer items-center gap-1.5 font-mono tabular-nums tracking-wider"
                            aria-label={visible ? "Skjul kode" : "Vis kode"}
                          >
                            {visible ? c.code : "•".repeat(c.code.length)}
                            {visible ? (
                              <EyeOff className="h-3.5 w-3.5 text-muted" />
                            ) : (
                              <Eye className="h-3.5 w-3.5 text-muted" />
                            )}
                          </button>
                        ) : (
                          <span className="text-xs text-muted">
                            Lages av låsen
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-muted whitespace-nowrap">
                        {fmt(c.startsAt)} – {fmt(c.endsAt)}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={tone}>{label}</Badge>
                        {c.error && (
                          <p className="mt-1 max-w-[220px] text-xs text-rose-700">
                            {c.error}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {!["removed", "expired"].includes(c.status) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy !== null}
                            onClick={() =>
                              run(
                                `revoke-${c.id}`,
                                { action: "revoke", codeId: c.id },
                                () => "Koden er fjernet fra låsen.",
                              )
                            }
                          >
                            {busy === `revoke-${c.id}` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              "Trekk tilbake"
                            )}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {locks.map((l) => (
              <Card key={l.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-md bg-fjord-50 p-2 text-fjord-600">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium text-ink">{l.name}</p>
                      <p className="text-xs text-muted">
                        {BRAND_LABEL[l.brand]} ·{" "}
                        {l.provider === "demo"
                          ? "demo"
                          : l.provider === "seam"
                            ? "via Seam"
                            : "Nuki Web"}
                      </p>
                    </div>
                  </div>
                  {l.online ? (
                    <Badge tone="green">
                      <Wifi className="h-3 w-3" />
                      På nett
                    </Badge>
                  ) : l.offlineCodes ? (
                    <Badge tone="blue">Offline-koder</Badge>
                  ) : (
                    <Badge tone="red">
                      <WifiOff className="h-3 w-3" />
                      Frakoblet
                    </Badge>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <Battery value={l.battery} />
                  <select
                    value={l.propertyId ?? ""}
                    disabled={busy !== null}
                    onChange={(e) =>
                      run(
                        `assign-${l.id}`,
                        {
                          action: "assign",
                          lockId: l.id,
                          propertyId: e.target.value || null,
                        },
                        () =>
                          "Låsen er flyttet. Kodene oppdateres ved neste synk.",
                      )
                    }
                    className="h-8 min-w-0 max-w-[160px] rounded-lg bg-white px-2 text-xs ring-1 ring-sand-300"
                    aria-label={`Eiendom for ${l.name}`}
                  >
                    <option value="">Ikke koblet</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-3 text-xs text-muted">
                  {l.offlineCodes
                    ? "Låsen lager koden selv (algoPIN) og trenger ikke nett."
                    : l.rule}
                </p>
              </Card>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <SettingsCard
            settings={settings}
            busy={busy === "settings"}
            onSave={(s) =>
              run(
                "settings",
                { action: "settings", settings: s },
                () => "Innstillingene er lagret.",
              )
            }
          />
          {(lowBattery.length > 0 || noLock.length > 0) && (
            <Card className="p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="h-4 w-4 text-sol-500" />
                Trenger oppfølging
              </p>
              <ul className="space-y-2 text-sm">
                {lowBattery.map((l) => (
                  <li key={l.id} className="text-muted">
                    <span className="font-medium text-ink">{l.name}</span> har{" "}
                    {Math.round((l.battery ?? 0) * 100)} % batteri. Bytt før
                    neste gjest.
                  </li>
                ))}
                {noLock.map((p) => (
                  <li key={p.id} className="text-muted">
                    <span className="font-medium text-ink">{p.name}</span> har
                    ingen smartlås ({p.lockType}). Gjesten får koden fra
                    nøkkelboksen i velkomstmeldingen.
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="p-5 text-sm text-muted">
            <p className="mb-2 font-semibold text-ink">
              Slik kommer koden fram
            </p>
            <p>
              Meldingsmalen «Dørkode og guide» henter gjestens kode automatisk
              med feltet{" "}
              <code className="rounded bg-sand-100 px-1">{"{dørkode}"}</code>.
              Koden vises også i renholder-appen for renholderens egen kode,
              ikke gjestens.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SettingsCard({
  settings,
  busy,
  onSave,
}: {
  settings: LockSettings;
  busy: boolean;
  onSave: (s: Partial<LockSettings>) => void;
}) {
  const [s, setS] = useState(settings);
  const changed = JSON.stringify(s) !== JSON.stringify(settings);
  const num = (
    k: "horizonDays" | "earlyMinutes" | "lateMinutes",
    label: string,
    unit: string,
  ) => (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted">{label}</span>
      <span className="flex items-center gap-1.5">
        <input
          type="number"
          min={0}
          value={s[k]}
          onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })}
          className="h-8 w-16 rounded-lg bg-white px-2 text-right text-sm ring-1 ring-sand-300"
        />
        <span className="w-8 text-xs text-muted">{unit}</span>
      </span>
    </label>
  );
  return (
    <Card>
      <CardHeader title="Regler for koder" />
      <div className="space-y-3 px-5 pb-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span>Lag koder automatisk</span>
          <Toggle
            on={s.autoCodes}
            onChange={(v) => setS({ ...s, autoCodes: v })}
            label="Lag koder automatisk"
          />
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span>Egen kode til renholder</span>
          <Toggle
            on={s.cleanerCodes}
            onChange={(v) => setS({ ...s, cleanerCodes: v })}
            label="Egen kode til renholder"
          />
        </div>
        {num("horizonDays", "Legg inn koden", "d før")}
        {num("earlyMinutes", "Virker før innsjekk", "min")}
        {num("lateMinutes", "Virker etter utsjekk", "min")}
        <Button
          variant="primary"
          size="sm"
          className="w-full"
          disabled={!changed || busy}
          onClick={() => onSave(s)}
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Lagre"}
        </Button>
      </div>
    </Card>
  );
}

function ConnectPanel({
  providers,
  busy,
  onImport,
}: {
  providers: { id: LockProviderId; configured: boolean }[];
  busy: string | null;
  onImport: (p: LockProviderId) => void;
}) {
  const info: Record<string, { title: string; text: string; env: string }> = {
    seam: {
      title: "Seam",
      text: "Ett API for Yale Doorman, igloohome, Nuki, August, Schlage og TTLock. Utleier kobler låskontoen sin i Seam Connect.",
      env: "SEAM_API_KEY",
    },
    nuki: {
      title: "Nuki direkte",
      text: "Gratis Nuki Web API for Nuki Smart Lock med Keypad. Koden er 6 sifre uten 0.",
      env: "NUKI_API_TOKEN",
    },
  };
  return (
    <Card className="mb-6 p-5">
      <p className="mb-4 font-semibold">Koble til låser</p>
      <div className="grid gap-4 md:grid-cols-2">
        {providers.map((p) => (
          <div key={p.id} className="rounded-md p-4 ring-1 ring-sand-200">
            <div className="flex items-center justify-between">
              <p className="font-medium">{info[p.id].title}</p>
              {p.configured ? (
                <Badge tone="green">Klar</Badge>
              ) : (
                <Badge>Ikke satt opp</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted">{info[p.id].text}</p>
            {p.configured ? (
              <Button
                size="sm"
                className="mt-3"
                disabled={busy !== null}
                onClick={() => onImport(p.id)}
              >
                {busy === `import-${p.id}` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Hent låser"
                )}
              </Button>
            ) : (
              <p className="mt-3 text-xs text-muted">
                Settes opp på serveren med{" "}
                <code className="rounded bg-sand-100 px-1">
                  {info[p.id].env}
                </code>
                . Til da brukes demolåsene.
              </p>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

function NewCodeForm({
  locks,
  busy,
  onSubmit,
}: {
  locks: LockRow[];
  busy: boolean;
  onSubmit: (v: {
    lockId: string;
    name: string;
    startsAt: string;
    endsAt: string;
    code?: string;
  }) => void;
}) {
  const pad = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  const [v, setV] = useState({
    lockId: locks[0]?.id ?? "",
    name: "",
    startsAt: pad(new Date()),
    endsAt: pad(new Date(Date.now() + 8 * 3600e3)),
    code: "",
  });
  const lock = locks.find((l) => l.id === v.lockId);
  return (
    <Card className="mb-6 p-5">
      <p className="mb-1 font-semibold">
        Ny kode til håndverker, eier eller venn
      </p>
      <p className="mb-4 text-sm text-muted">
        {lock?.offlineCodes ? "Denne låsen lager koden selv." : lock?.rule}
      </p>
      <form
        className="grid gap-3 md:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            lockId: v.lockId,
            name: v.name,
            startsAt: new Date(v.startsAt).toISOString(),
            endsAt: new Date(v.endsAt).toISOString(),
            code: v.code || undefined,
          });
        }}
      >
        <select
          value={v.lockId}
          onChange={(e) => setV({ ...v, lockId: e.target.value })}
          className="h-9 rounded-md bg-white px-3 text-sm ring-1 ring-sand-300"
          aria-label="Lås"
        >
          {locks.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <input
          required
          maxLength={20}
          placeholder="Navn (f.eks. Rørlegger)"
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
          className="h-9 rounded-md bg-white px-3 text-sm ring-1 ring-sand-300"
        />
        <input
          type="datetime-local"
          value={v.startsAt}
          onChange={(e) => setV({ ...v, startsAt: e.target.value })}
          className="h-9 rounded-md bg-white px-3 text-sm ring-1 ring-sand-300"
          aria-label="Fra"
        />
        <input
          type="datetime-local"
          value={v.endsAt}
          onChange={(e) => setV({ ...v, endsAt: e.target.value })}
          className="h-9 rounded-md bg-white px-3 text-sm ring-1 ring-sand-300"
          aria-label="Til"
        />
        <div className="flex gap-2">
          <input
            inputMode="numeric"
            placeholder="Kode (valgfri)"
            disabled={lock?.offlineCodes}
            value={v.code}
            onChange={(e) =>
              setV({ ...v, code: e.target.value.replace(/\D/g, "") })
            }
            className="h-9 min-w-0 flex-1 rounded-md bg-white px-3 text-sm ring-1 ring-sand-300"
          />
          <Button variant="primary" type="submit" disabled={busy || !v.name}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lag"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
