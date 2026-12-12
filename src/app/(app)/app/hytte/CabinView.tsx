"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Bath, BedDouble, Check, Clock, Copy, Dog, Droplets, Flame, Loader2, Minus, Plus, Sailboat, Settings2, Snowflake, Sparkles, Thermometer, Zap } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Photo, Toggle } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { currencyUnit } from "@/components/payments/format";
import { getCurrency, getNumberLocale, kr, money } from "@/lib/app/format";
import { cabinErrorText, cabinText, type CabinText } from "@/i18n/messages/app/cabin";
import type { Addon, AddonOrder, AddonUnit, CabinSettings, MeterReading, WaterType } from "@/lib/cabin/types";

interface Cabin {
  property: { id: string; name: string; type: string; city: string; image: string | null; cleaner: string };
  settings: CabinSettings;
  nextArrival: { id: string; code: string; at: string; shopLink: string | null } | null;
  weather: { snowCm: number | null; minTemp: number | null } | null;
  lastReading: MeterReading | null;
}

const ICONS = { flame: Flame, bed: BedDouble, bath: Bath, dog: Dog, clock: Clock, snowflake: Snowflake, sparkles: Sparkles, sailboat: Sailboat };
/** Ankomsttid i norsk tid, skrevet på brukerens språk. */
const when = (iso: string) => new Intl.DateTimeFormat(getNumberLocale(), { timeZone: "Europe/Oslo", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const WATER_TYPES: WaterType[] = ["helår", "sommervann", "brønn", "bæres"];
const ADDON_UNITS: AddonUnit[] = ["per_opphold", "per_natt", "per_person", "per_stk"];

async function post(payload: unknown, fallback: string) {
  const res = await fetch("/api/cabin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? fallback);
  return data;
}

export function CabinView({
  cabins,
  addons,
  orders,
  shopEnabled,
  properties,
}: {
  cabins: Cabin[];
  addons: Addon[];
  orders: AddonOrder[];
  /** Kan gjester betale tillegg (kortbetaling satt opp)? */
  shopEnabled: boolean;
  properties: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { locale } = useAppT();
  const t = cabinText[locale];
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  async function act(key: string, payload: unknown, ok?: (d: unknown) => string) {
    setBusy(key);
    setMsg(null);
    try {
      const d = await post(payload, t.genericError);
      if (ok) setMsg({ ok: true, text: ok(d) });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: cabinErrorText(locale, (e as Error).message) });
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
        title={t.title}
        translated
        actions={
          <>
            <Button onClick={() => setShowAll((v) => !v)}>{showAll ? t.onlyCabins : t.showAll}</Button>
            <Button
              variant="primary"
              disabled={busy !== null}
              onClick={() =>
                act("checks", { action: "checks" }, (d) => {
                  const made = (d as { created: { title: string }[] }[]).flatMap((r) => r.created);
                  return made.length ? t.tasksMade(made.length, made.map((m) => m.title).join(", ")) : t.allGood;
                })
              }
            >
              {busy === "checks" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Snowflake className="h-4 w-4" />}
              {t.checkNow}
            </Button>
          </>
        }
      />
      {msg && <p className={clsx("mb-4 rounded-xl px-4 py-3 text-sm", msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800")}>{msg.text}</p>}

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
                  {!s.enabled && <Badge>{t.off}</Badge>}
                </div>
              </div>
              <div className="space-y-3 p-4 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <Fact icon={Snowflake} tone={snowy ? "warn" : undefined} label={c.nextArrival ? t.snowBeforeArrival : t.snowNext3} value={c.weather?.snowCm != null ? `${c.weather.snowCm} cm` : "–"} />
                  <Fact icon={Thermometer} tone={c.weather?.minTemp != null && c.weather.minTemp <= s.frostAlertC ? "warn" : undefined} label={t.coldestNext3} value={c.weather?.minTemp != null ? `${Math.round(c.weather.minTemp)} °C` : "–"} />
                  <Fact icon={Flame} tone={s.woodStock <= s.woodThreshold ? "warn" : undefined} label={t.woodStock} value={t.bags(s.woodStock)} />
                  <Fact icon={Zap} label={t.power} value={s.powerBilling === "inkludert" ? t.powerIncluded : t.powerMetered(money(s.kwhPrice, undefined, undefined, { decimals: true }), s.includedKwhPerNight)} />
                </div>
                <p className="flex items-center gap-2 text-xs text-muted">
                  <Droplets className="h-3.5 w-3.5" /> {t.water[s.waterType]} · {t.plowing(s.plowAssignee || c.property.cleaner, s.plowThresholdCm)}
                </p>
                {c.nextArrival ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-sand-50 px-3 py-2 ring-1 ring-sand-200">
                    <span className="text-xs">
                      {t.nextArrival} <span className="font-medium">{when(c.nextArrival.at)}</span> · {c.nextArrival.code}
                    </span>
                    {c.nextArrival.shopLink && (
                      <Button size="sm" variant="ghost" onClick={() => copy(`shop-${c.property.id}`, c.nextArrival!.shopLink!)} title={t.shopLinkTitle}>
                        {copied === `shop-${c.property.id}` ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {t.shopLink}
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted">{t.noArrivals}</p>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" aria-label={t.woodUsed} disabled={busy !== null || s.woodStock === 0} onClick={() => act(`w-${c.property.id}`, { action: "wood", propertyId: c.property.id, delta: -1 })}>
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="text-xs text-muted">{t.wood}</span>
                    <Button size="sm" variant="ghost" aria-label={t.woodAdded} disabled={busy !== null} onClick={() => act(`w-${c.property.id}`, { action: "wood", propertyId: c.property.id, delta: 1 })}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <Button size="sm" onClick={() => setOpen(open === c.property.id ? null : c.property.id)}>
                    <Settings2 className="h-3.5 w-3.5" />
                    {t.settings}
                  </Button>
                </div>
                {open === c.property.id && <SettingsForm s={s} t={t} busy={busy === `s-${c.property.id}`} onSave={(patch) => act(`s-${c.property.id}`, { action: "settings", propertyId: c.property.id, settings: patch }, () => t.saved).then(() => setOpen(null))} />}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_380px]">
        <AddonCatalog t={t} addons={addons} propName={propName} busy={busy} act={act} shopEnabled={shopEnabled} />
        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-sm font-semibold">{t.cleanerApp}</p>
            <p className="mt-1 text-sm text-muted">{t.cleanerAppText}</p>
            <Link href="/app/oppgaver?vis=vaskere" className="mt-3 inline-flex h-8 items-center rounded-xl bg-sand-100 px-3 text-xs font-medium ring-1 ring-sand-300 hover:bg-sand-200">
              {t.goToCleaners}
            </Link>
          </Card>
          <Card>
            <CardHeader title={t.lastOrders} />
            {orders.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted">{shopEnabled ? t.noOrdersOpen : t.noOrdersClosed}</p>
            ) : (
              <ul className="divide-y divide-sand-100 pb-2">
                {orders.map((o) => (
                  <li key={o.id} className="px-5 py-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{propName(o.propertyId)}</span>
                      <Badge tone={o.status === "betalt" || o.status === "levert" ? "green" : o.status === "kansellert" ? "neutral" : "amber"}>{t.orderStatus[o.status] ?? o.status}</Badge>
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
    <div className={clsx("rounded-xl px-3 py-2 ring-1", tone ? "bg-sol-50 ring-sol-200" : "bg-white ring-sand-200")}>
      <p className="flex items-center gap-1.5 text-[11px] text-muted">
        <Icon className={clsx("h-3.5 w-3.5", tone && "text-sol-600")} />
        {label}
      </p>
      <p className={clsx("mt-0.5 font-medium", tone && "text-sol-600")}>{value}</p>
    </div>
  );
}

function SettingsForm({ s, t, busy, onSave }: { s: CabinSettings; t: CabinText; busy: boolean; onSave: (p: Partial<CabinSettings>) => void }) {
  const [v, setV] = useState(s);
  const n = (k: keyof CabinSettings, label: string, step = 1) => (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-muted">{label}</span>
      <input type="number" step={step} value={v[k] as number} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} className="h-8 w-20 rounded-lg bg-white px-2 text-right ring-1 ring-sand-300" />
    </label>
  );
  return (
    <form
      className="space-y-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v);
      }}
    >
      <div className="flex items-center justify-between text-xs">
        <span>{t.follow}</span>
        <Toggle on={v.enabled} onChange={(on) => setV({ ...v, enabled: on })} label={t.followAria} />
      </div>
      <label className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">{t.plowedBy}</span>
        <input value={v.plowAssignee} onChange={(e) => setV({ ...v, plowAssignee: e.target.value })} className="h-8 w-40 rounded-lg bg-white px-2 ring-1 ring-sand-300" />
      </label>
      {n("plowThresholdCm", t.plowAt)}
      <label className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">{t.waterLabel}</span>
        <select value={v.waterType} onChange={(e) => setV({ ...v, waterType: e.target.value as CabinSettings["waterType"] })} className="h-8 rounded-lg bg-white px-2 ring-1 ring-sand-300">
          {WATER_TYPES.map((k) => (
            <option key={k} value={k}>
              {t.water[k]}
            </option>
          ))}
        </select>
      </label>
      {n("frostAlertC", t.frostBelow)}
      <label className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">{t.power}</span>
        <select value={v.powerBilling} onChange={(e) => setV({ ...v, powerBilling: e.target.value as CabinSettings["powerBilling"] })} className="h-8 rounded-lg bg-white px-2 ring-1 ring-sand-300">
          <option value="inkludert">{t.powerInRent}</option>
          <option value="etter_forbruk">{t.powerByUse}</option>
        </select>
      </label>
      {v.powerBilling === "etter_forbruk" && (
        <>
          {n("kwhPrice", t.kwhPrice(currencyUnit(getCurrency())), 0.05)}
          {n("includedKwhPerNight", t.includedKwh)}
        </>
      )}
      {n("woodThreshold", t.woodThreshold)}
      {n("woodPerStay", t.woodPerStay)}
      <Button variant="primary" size="sm" className="w-full" type="submit" disabled={busy}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t.save}
      </Button>
    </form>
  );
}

function AddonCatalog({ t, addons, propName, busy, act, shopEnabled }: { t: CabinText; addons: Addon[]; propName: (id: string) => string; busy: string | null; act: (k: string, p: unknown, ok?: (d: unknown) => string) => Promise<void>; shopEnabled: boolean }) {
  const [draft, setDraft] = useState<{ name: string; price: string; unit: Addon["unit"]; description: string } | null>(null);
  return (
    <Card>
      <CardHeader
        title={shopEnabled ? t.addonsTitle : t.addonsTitleSoon}
        subtitle={shopEnabled ? t.addonsSubtitle : t.addonsSubtitleSoon}
        action={
          <Button size="sm" onClick={() => setDraft({ name: "", price: "", unit: "per_opphold", description: "" })}>
            <Plus className="h-3.5 w-3.5" />
            {t.newAddon}
          </Button>
        }
      />
      {draft && (
        <form
          className="mx-5 mb-4 grid gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200 md:grid-cols-[1fr_100px_140px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            act("addon-new", { action: "addon", addon: { name: draft.name, price: Number(draft.price.replace(",", ".")), unit: draft.unit, description: draft.description } }, () => t.addonAdded).then(() => setDraft(null));
          }}
        >
          <input required placeholder={t.addonNamePh} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="h-9 rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300" />
          <input required inputMode="decimal" placeholder={t.pricePh} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className="h-9 rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300" />
          <select value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value as Addon["unit"] })} className="h-9 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300">
            {ADDON_UNITS.map((k) => (
              <option key={k} value={k}>
                {t.unit[k]}
              </option>
            ))}
          </select>
          <Button variant="primary" type="submit" disabled={busy !== null}>
            {t.save}
          </Button>
          <input placeholder={t.descriptionPh} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="h-9 rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300 md:col-span-4" />
        </form>
      )}
      <ul className="divide-y divide-sand-100 pb-2">
        {addons.map((a) => {
          const Icon = ICONS[a.icon] ?? Sparkles;
          return (
            <li key={a.id} className={clsx("flex items-center gap-3 px-5 py-3", !a.active && "opacity-50")}>
              <div className="rounded-xl bg-fjord-50 p-2 text-fjord-600">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {a.name} <span className="font-normal text-muted">· {kr(a.price)} {t.unit[a.unit]}</span>
                </p>
                <p className="truncate text-xs text-muted">
                  {a.propertyIds ? a.propertyIds.map(propName).join(", ") : t.allProperties}
                  {a.task && ` · ${t.makesTask(a.task.title)}`}
                </p>
              </div>
              <Toggle on={a.active} onChange={(on) => act(`a-${a.id}`, { action: "addon", addon: { ...a, active: on } })} label={t.addonActive(a.name)} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
