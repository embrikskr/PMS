"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Bath, BedDouble, Check, Clock, Copy, Dog, Droplets, Flame, Loader2, Minus, Plus, Sailboat, Settings2, Smartphone, Snowflake, Sparkles, Thermometer, Zap } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Photo, Toggle } from "@/components/app/ui";
import { UNIT_LABEL } from "@/lib/cabin/calc";
import { WATER_LABEL, type Addon, type AddonOrder, type CabinSettings, type MeterReading } from "@/lib/cabin/types";

interface Cabin {
  property: { id: string; name: string; type: string; city: string; image: string | null; cleaner: string };
  settings: CabinSettings;
  nextArrival: { id: string; code: string; at: string; shopLink: string } | null;
  weather: { snowCm: number | null; minTemp: number | null } | null;
  lastReading: MeterReading | null;
}

const ICONS = { flame: Flame, bed: BedDouble, bath: Bath, dog: Dog, clock: Clock, snowflake: Snowflake, sparkles: Sparkles, sailboat: Sailboat };
const when = (iso: string) => new Intl.DateTimeFormat("nb-NO", { timeZone: "Europe/Oslo", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const kr = (n: number) => new Intl.NumberFormat("nb-NO", { style: "currency", currency: "NOK", maximumFractionDigits: 0 }).format(n);

async function post(payload: unknown) {
  const res = await fetch("/api/cabin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Noe gikk galt");
  return data;
}

export function CabinView({
  cabins,
  addons,
  orders,
  staff,
  properties,
}: {
  cabins: Cabin[];
  addons: Addon[];
  orders: AddonOrder[];
  staff: { name: string; role: string; link: string }[];
  properties: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  async function act(key: string, payload: unknown, ok?: (d: unknown) => string) {
    setBusy(key);
    setMsg(null);
    try {
      const d = await post(payload);
      if (ok) setMsg({ ok: true, text: ok(d) });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }
  const copy = async (key: string, text: string) => {
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  const shown = cabins.filter((c) => showAll || c.settings.enabled);
  const propName = (id: string) => properties.find((p) => p.id === id)?.name ?? id;

  return (
    <div>
      <PageHeader
        title="Hyttedrift"
        subtitle="Brøyting når det er meldt snø før ankomst, frostvakt når hytta står tom, ved, strøm og tillegg gjesten kan kjøpe."
        actions={
          <>
            <Button onClick={() => setShowAll((v) => !v)}>{showAll ? "Bare hytter" : "Vis alle eiendommer"}</Button>
            <Button
              variant="primary"
              disabled={busy !== null}
              onClick={() =>
                act("checks", { action: "checks" }, (d) => {
                  const made = (d as { created: { title: string }[] }[]).flatMap((r) => r.created);
                  return made.length ? `Laget ${made.length} oppgaver: ${made.map((m) => m.title).join(", ")}.` : "Alt ser bra ut. Ingen nye oppgaver.";
                })
              }
            >
              {busy === "checks" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Snowflake className="h-4 w-4" />}
              Sjekk vær og lager nå
            </Button>
          </>
        }
      />
      {msg && <p className={clsx("mb-4 rounded-md px-4 py-3 text-sm", msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800")}>{msg.text}</p>}

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {shown.map((c) => {
          const s = c.settings;
          const snowy = c.weather?.snowCm !== null && c.weather?.snowCm !== undefined && c.weather.snowCm >= s.plowThresholdCm;
          return (
            <Card key={c.property.id} className="overflow-hidden">
              <div className="relative h-28">
                {c.property.image && <Photo src={c.property.image} alt={c.property.name} className="h-full w-full" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-2 left-4 right-4 flex items-end justify-between text-white">
                  <div>
                    <p className="font-semibold">{c.property.name}</p>
                    <p className="text-xs opacity-80">
                      {c.property.type} · {c.property.city}
                    </p>
                  </div>
                  {!s.enabled && <Badge>Av</Badge>}
                </div>
              </div>
              <div className="space-y-3 p-4 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <Fact icon={Snowflake} tone={snowy ? "warn" : undefined} label={c.nextArrival ? "Snø før ankomst" : "Snø neste 3 døgn"} value={c.weather?.snowCm != null ? `${c.weather.snowCm} cm` : "–"} />
                  <Fact icon={Thermometer} tone={c.weather?.minTemp != null && c.weather.minTemp <= s.frostAlertC ? "warn" : undefined} label="Kaldest neste 3 døgn" value={c.weather?.minTemp != null ? `${Math.round(c.weather.minTemp)} °C` : "–"} />
                  <Fact icon={Flame} tone={s.woodStock <= s.woodThreshold ? "warn" : undefined} label="Ved på lager" value={`${s.woodStock} sekker`} />
                  <Fact icon={Zap} label="Strøm" value={s.powerBilling === "inkludert" ? "Inkludert" : `${s.kwhPrice.toFixed(2).replace(".", ",")} kr/kWh over ${s.includedKwhPerNight}/natt`} />
                </div>
                <p className="flex items-center gap-2 text-xs text-muted">
                  <Droplets className="h-3.5 w-3.5" /> {WATER_LABEL[s.waterType]} · Brøyting: {s.plowAssignee || c.property.cleaner} ved {s.plowThresholdCm} cm
                </p>
                {c.nextArrival ? (
                  <div className="flex items-center justify-between gap-2 rounded-md bg-sand-50 px-3 py-2 ring-1 ring-sand-200">
                    <span className="text-xs">
                      Neste ankomst <span className="font-medium">{when(c.nextArrival.at)}</span> · {c.nextArrival.code}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => copy(`shop-${c.property.id}`, c.nextArrival!.shopLink)} title="Lenke der gjesten kan kjøpe ved, sengetøy, stamp m.m.">
                      {copied === `shop-${c.property.id}` ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      Tilleggslenke
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted">Ingen kommende ankomster.</p>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" aria-label="Brukt én sekk ved" disabled={busy !== null || s.woodStock === 0} onClick={() => act(`w-${c.property.id}`, { action: "wood", propertyId: c.property.id, delta: -1 })}>
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="text-xs text-muted">ved</span>
                    <Button size="sm" variant="ghost" aria-label="Fylt på én sekk ved" disabled={busy !== null} onClick={() => act(`w-${c.property.id}`, { action: "wood", propertyId: c.property.id, delta: 1 })}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <Button size="sm" onClick={() => setOpen(open === c.property.id ? null : c.property.id)}>
                    <Settings2 className="h-3.5 w-3.5" />
                    Innstillinger
                  </Button>
                </div>
                {open === c.property.id && <SettingsForm s={s} busy={busy === `s-${c.property.id}`} onSave={(patch) => act(`s-${c.property.id}`, { action: "settings", propertyId: c.property.id, settings: patch }, () => "Lagret.").then(() => setOpen(null))} />}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_380px]">
        <AddonCatalog addons={addons} propName={propName} busy={busy} act={act} />
        <div className="space-y-6">
          <Card>
            <CardHeader title="Renholder-appen" subtitle="Personlig lenke per person. Åpnes på mobilen, uten innlogging." icon={<Smartphone className="h-5 w-5 text-fjord-500" />} />
            <ul className="divide-y divide-sand-100 pb-2">
              {staff.map((p) => (
                <li key={p.name} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted">{p.role}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => copy(`staff-${p.name}`, p.link)}>
                      {copied === `staff-${p.name}` ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      Kopier
                    </Button>
                    <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-md px-3 text-xs text-muted hover:bg-sand-100">
                      Åpne
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Siste tilleggsbestillinger" />
            {orders.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted">Ingen bestillinger ennå. Send tilleggslenken i velkomstmeldingen.</p>
            ) : (
              <ul className="divide-y divide-sand-100 pb-2">
                {orders.map((o) => (
                  <li key={o.id} className="px-5 py-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{propName(o.propertyId)}</span>
                      <Badge tone={o.status === "betalt" || o.status === "levert" ? "green" : o.status === "kansellert" ? "neutral" : "amber"}>{o.status}</Badge>
                    </div>
                    <p className="text-xs text-muted">
                      {o.items.map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name)).join(", ")} · {kr(o.total)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Fact({ icon: Icon, label, value, tone }: { icon: typeof Flame; label: string; value: string; tone?: "warn" }) {
  return (
    <div className={clsx("rounded-md px-3 py-2 ring-1", tone ? "bg-sol-50 ring-sol-200" : "bg-white ring-sand-200")}>
      <p className="flex items-center gap-1.5 text-[11px] text-muted">
        <Icon className={clsx("h-3.5 w-3.5", tone && "text-sol-600")} />
        {label}
      </p>
      <p className={clsx("mt-0.5 font-medium", tone && "text-sol-600")}>{value}</p>
    </div>
  );
}

function SettingsForm({ s, busy, onSave }: { s: CabinSettings; busy: boolean; onSave: (p: Partial<CabinSettings>) => void }) {
  const [v, setV] = useState(s);
  const n = (k: keyof CabinSettings, label: string, step = 1) => (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-muted">{label}</span>
      <input type="number" step={step} value={v[k] as number} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} className="h-8 w-20 rounded-lg bg-white px-2 text-right ring-1 ring-sand-300" />
    </label>
  );
  return (
    <form
      className="space-y-2 rounded-md bg-sand-50 p-3 ring-1 ring-sand-200"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v);
      }}
    >
      <div className="flex items-center justify-between text-xs">
        <span>Følg med på denne hytta</span>
        <Toggle on={v.enabled} onChange={(on) => setV({ ...v, enabled: on })} label="Følg med på hytta" />
      </div>
      <label className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">Brøytes av</span>
        <input value={v.plowAssignee} onChange={(e) => setV({ ...v, plowAssignee: e.target.value })} className="h-8 w-40 rounded-lg bg-white px-2 ring-1 ring-sand-300" />
      </label>
      {n("plowThresholdCm", "Brøyt ved snø (cm)")}
      <label className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">Vann</span>
        <select value={v.waterType} onChange={(e) => setV({ ...v, waterType: e.target.value as CabinSettings["waterType"] })} className="h-8 rounded-lg bg-white px-2 ring-1 ring-sand-300">
          {Object.entries(WATER_LABEL).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {n("frostAlertC", "Frostvakt under (°C)")}
      <label className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">Strøm</span>
        <select value={v.powerBilling} onChange={(e) => setV({ ...v, powerBilling: e.target.value as CabinSettings["powerBilling"] })} className="h-8 rounded-lg bg-white px-2 ring-1 ring-sand-300">
          <option value="inkludert">Inkludert i leien</option>
          <option value="etter_forbruk">Etter forbruk</option>
        </select>
      </label>
      {v.powerBilling === "etter_forbruk" && (
        <>
          {n("kwhPrice", "Pris per kWh (kr)", 0.05)}
          {n("includedKwhPerNight", "Inkludert kWh per natt")}
        </>
      )}
      {n("woodThreshold", "Bestill ved når lageret er nede i")}
      {n("woodPerStay", "Sekker ved per opphold")}
      <Button variant="primary" size="sm" className="w-full" type="submit" disabled={busy}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Lagre"}
      </Button>
    </form>
  );
}

function AddonCatalog({ addons, propName, busy, act }: { addons: Addon[]; propName: (id: string) => string; busy: string | null; act: (k: string, p: unknown, ok?: (d: unknown) => string) => Promise<void> }) {
  const [draft, setDraft] = useState<{ name: string; price: string; unit: Addon["unit"]; description: string } | null>(null);
  return (
    <Card>
      <CardHeader
        title="Tillegg gjesten kan kjøpe"
        subtitle="Vises på tilleggslenken. Oppgaven til renholder lages når gjesten har betalt."
        action={
          <Button size="sm" onClick={() => setDraft({ name: "", price: "", unit: "per_opphold", description: "" })}>
            <Plus className="h-3.5 w-3.5" />
            Nytt tillegg
          </Button>
        }
      />
      {draft && (
        <form
          className="mx-5 mb-4 grid gap-2 rounded-md bg-sand-50 p-3 ring-1 ring-sand-200 md:grid-cols-[1fr_100px_140px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            act("addon-new", { action: "addon", addon: { name: draft.name, price: Number(draft.price.replace(",", ".")), unit: draft.unit, description: draft.description } }, () => "Tillegget er lagt til.").then(() => setDraft(null));
          }}
        >
          <input required placeholder="Navn, f.eks. Elbillading" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="h-9 rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300" />
          <input required inputMode="decimal" placeholder="Pris" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className="h-9 rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300" />
          <select value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value as Addon["unit"] })} className="h-9 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300">
            {Object.entries(UNIT_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <Button variant="primary" type="submit" disabled={busy !== null}>
            Lagre
          </Button>
          <input placeholder="Kort beskrivelse til gjesten" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="h-9 rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300 md:col-span-4" />
        </form>
      )}
      <ul className="divide-y divide-sand-100 pb-2">
        {addons.map((a) => {
          const Icon = ICONS[a.icon] ?? Sparkles;
          return (
            <li key={a.id} className={clsx("flex items-center gap-3 px-5 py-3", !a.active && "opacity-50")}>
              <div className="rounded-md bg-fjord-50 p-2 text-fjord-600">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {a.name} <span className="font-normal text-muted">· {kr(a.price)} {UNIT_LABEL[a.unit]}</span>
                </p>
                <p className="truncate text-xs text-muted">
                  {a.propertyIds ? a.propertyIds.map(propName).join(", ") : "Alle eiendommer"}
                  {a.task && ` · lager oppgaven «${a.task.title}»`}
                </p>
              </div>
              <Toggle on={a.active} onChange={(on) => act(`a-${a.id}`, { action: "addon", addon: { ...a, active: on } })} label={`${a.name} aktiv`} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
