"use client";
/**
 * Eiendomssiden. Alt som kan endres her lagres via server actions til datalaget
 * (Supabase eller demo-minnet), og knappene viser ekte svar fra serveren.
 */
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays } from "date-fns";
import { ArrowDown, ArrowLeft, ArrowUp, Bath, BedDouble, BookOpen, ImagePlus, MapPin, Plus, Star, Trash2, Upload, Users, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, Photo, Tabs } from "@/components/app/ui";
import { ActionError, ConfirmDialog, InlineError, InlineNotice, SaveButton, useSave } from "@/components/app/ActionFeedback";
import { ChannelIcon, useChannelName } from "@/components/app/ChannelIcon";
import { useAppT } from "@/components/app/AppI18n";
import { propertiesText } from "@/i18n/messages/app/properties";
import { getCurrency, getNumberLocale, kr, pct, range } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import type { Property, PropertyType } from "@/lib/app/types";
import type { PropertyInput } from "@/lib/data/types";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { canEditProperties, canManageTeam } from "@/lib/data/team";
import { isImageRef, MAX_IMAGES } from "@/lib/data/validate";
import { defaultLodgingTaxRules } from "@/lib/billing/tax";
import { createClient } from "@/lib/supabase/client";
import { archivePropertyAction, updatePropertyAction } from "../../actions";

type Tab = "oversikt" | "detaljer" | "priser" | "bilder" | "kanaler";

const TYPES: PropertyType[] = ["Hytte", "Leilighet", "Hus", "Rorbu", "Lodge"];
const COUNTRIES: Property["country"][] = ["Norge", "Sverige", "Danmark", "Finland"];
const STATUS_TONE: Record<Property["status"], "green" | "amber" | "neutral"> = { aktiv: "green", pause: "amber", utkast: "neutral" };

/** Tekstene for eiendomssiden på valgt språk. */
const useT = () => propertiesText[useAppT().locale];

const field = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400 disabled:bg-sand-50 disabled:text-muted";
const area = "mt-1 w-full rounded-xl bg-white p-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400 disabled:bg-sand-50 disabled:text-muted";

function Label({ text, hint, children, className }: { text: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="text-xs font-medium text-muted">{text}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function PropertyDetail({ id }: { id: string }) {
  const { guestFor, activeBookings, getProperty, reviews, today, occupancy, revenueBetween, user } = useData();
  const p = getProperty(id);
  const t = useT();
  const [tab, setTab] = useState<Tab>("oversikt");
  const canEdit = canEditProperties(user.role);
  const upcoming = activeBookings.filter((b) => b.propertyId === p.id && b.checkOut > today).slice(0, 5);
  const occ = occupancy(today, 30, p.id);
  const propReviews = reviews.filter((r) => r.propertyId === p.id);
  const photos = p.images.slice(0, 3);

  return (
    <div>
      <Link href="/app/eiendommer" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />{t.detail.back}</Link>

      {photos.length > 0 ? (
        <div className={`grid h-[300px] gap-2 overflow-hidden rounded-3xl ${photos.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3"}`}>
          <Photo src={img(photos[0], 1400)} alt={p.name} className={`h-full w-full ${photos.length > 1 ? "md:col-span-2" : ""}`} />
          {photos.length > 1 && (
            <div className={`hidden gap-2 md:grid ${photos.length > 2 ? "grid-rows-2" : ""}`}>
              {photos.slice(1).map((x) => <Photo key={x} src={img(x, 700)} alt="" className="h-full min-h-0 w-full" />)}
            </div>
          )}
        </div>
      ) : (
        <button type="button" onClick={() => setTab("bilder")} className="flex h-40 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-sand-300 text-sm text-muted hover:border-fjord-300 hover:text-fjord-700">
          <ImagePlus className="h-6 w-6" />
          {t.detail.noPhotos}
        </button>
      )}

      <div className="my-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-semibold text-fjord-900">{p.name}</h1>
            <Badge tone={STATUS_TONE[p.status]}>{t.status[p.status]}</Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
            {(p.city || p.region) && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{[p.city, p.region].filter(Boolean).join(", ")}</span>}
            {p.reviewCount > 0 && <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-sol-400 text-sol-400" />{p.rating.toFixed(2)} ({p.reviewCount})</span>}
            <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{t.detail.bedsLine(p.bedrooms, p.beds)}</span>
            <span className="flex items-center gap-1"><Bath className="h-3.5 w-3.5" />{t.detail.baths(p.bathrooms)}</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{t.detail.guests(p.maxGuests)}</span>
          </p>
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "oversikt", label: t.detail.tabs.oversikt },
            { id: "detaljer", label: t.detail.tabs.detaljer },
            { id: "priser", label: t.detail.tabs.priser },
            { id: "bilder", label: t.detail.tabs.bilder, count: p.images.length },
            { id: "kanaler", label: t.detail.tabs.kanaler },
          ]}
        />
      </div>

      {!canEdit && <InlineNotice className="mb-4">{t.detail.readOnly}</InlineNotice>}

      {tab === "oversikt" && (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { l: t.detail.statOccupancy, v: pct(occ) },
                { l: t.detail.statRevenue, v: kr(revenueBetween(today, addDays(today, 30), p.id)) },
                { l: t.detail.statBaseRate, v: kr(p.baseRate) },
                { l: t.detail.statCleaning, v: kr(p.cleaningFee) },
              ].map((x) => (
                <Card key={x.l} className="p-4"><p className="text-xs text-muted">{x.l}</p><p className="mt-1 text-xl font-semibold tabular-nums">{x.v}</p></Card>
              ))}
            </div>
            <Card>
              <CardHeader title={t.detail.upcoming} action={<Link href="/app/kalender" className="text-xs font-medium text-fjord-600 hover:underline">{t.detail.calendar}</Link>} />
              <ul className="px-3 pb-3">
                {upcoming.map((b) => {
                  const g = guestFor(b);
                  return (
                    <li key={b.id}>
                      <Link href={`/app/bookinger/${b.id}`} className="flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-sand-50">
                        <ChannelIcon channel={b.channel} size={24} />
                        <span className="flex-1 font-medium">{g.name}</span>
                        <span className="text-muted">{range(b.checkIn, b.checkOut)}</span>
                        <span className="w-24 text-right font-medium tabular-nums">{kr(b.total)}</span>
                      </Link>
                    </li>
                  );
                })}
                {upcoming.length === 0 && <li className="px-2 pb-2 text-sm text-muted">{t.detail.noUpcoming}</li>}
              </ul>
            </Card>
            <Card>
              <CardHeader title={t.detail.amenities} action={canEdit ? <button onClick={() => setTab("detaljer")} className="cursor-pointer text-xs font-medium text-fjord-600 hover:underline">{t.detail.edit}</button> : undefined} />
              <div className="flex flex-wrap gap-2 px-5 pb-5">
                {p.amenities.map((a) => <span key={a} className="rounded-full bg-sand-50 px-3 py-1 text-sm ring-1 ring-sand-200">{a}</span>)}
                {p.amenities.length === 0 && <p className="text-sm text-muted">{t.detail.noAmenities}</p>}
              </div>
            </Card>
          </div>
          <div className="space-y-6">
            <StatusCard p={p} canEdit={canEdit} canArchive={canManageTeam(user.role)} />
            <Card>
              <CardHeader title={t.detail.stay} />
              <dl className="space-y-3 px-5 pb-5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">{t.detail.inOut}</dt><dd>{p.checkInTime} / {p.checkOutTime}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{t.detail.minNights}</dt><dd>{p.minNights ?? 1}</dd></div>
                {p.owner && <div className="flex justify-between"><dt className="text-muted">{t.detail.owner}</dt><dd>{p.owner}</dd></div>}
                {p.cleaner && <div className="flex justify-between"><dt className="text-muted">{t.detail.cleaner}</dt><dd>{p.cleaner}</dd></div>}
                {p.wifiName && <div className="flex justify-between"><dt className="text-muted">{t.detail.wifi}</dt><dd>{p.wifiName}</dd></div>}
              </dl>
              <div className="border-t border-sand-200 px-5 py-3">
                <Link href={`/app/guidebok/${p.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-fjord-600 hover:underline"><BookOpen className="h-4 w-4" />{t.detail.guide}</Link>
              </div>
            </Card>
            <Card>
              <CardHeader title={t.detail.latestReviews} />
              <ul className="space-y-3 px-5 pb-5">
                {propReviews.slice(0, 2).map((r) => (
                  <li key={r.id} className="text-sm"><p className="text-sol-500">{"★".repeat(Math.round(r.rating))}</p><p className="text-ink/80">{r.text}</p></li>
                ))}
                {propReviews.length === 0 && <p className="text-sm text-muted">{t.detail.noReviews}</p>}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {tab === "detaljer" && <DetailsForm key={p.id} p={p} canEdit={canEdit} />}
      {tab === "priser" && <PricingForm key={p.id} p={p} canEdit={canEdit} />}
      {tab === "bilder" && <ImagesTab key={p.id} p={p} canEdit={canEdit} />}
      {tab === "kanaler" && <ChannelsTab p={p} />}
    </div>
  );
}

// ---------- Status og arkivering ----------

function StatusCard({ p, canEdit, canArchive }: { p: Property; canEdit: boolean; canArchive: boolean }) {
  const router = useRouter();
  const t = useT().statusCard;
  const save = useSave();
  const archive = useSave();
  const [confirm, setConfirm] = useState(false);
  return (
    <Card>
      <CardHeader title={t.title} />
      <div className="space-y-3 px-5 pb-5 text-sm">
        <div className="flex gap-1.5">
          {(["aktiv", "pause"] as const).map((s) => (
            <button
              key={s}
              type="button"
              disabled={!canEdit || save.status === "saving" || p.status === s}
              onClick={() => save.run(() => updatePropertyAction(p.id, { status: s }))}
              className={`h-9 flex-1 cursor-pointer rounded-xl text-sm font-medium ring-1 disabled:cursor-default ${p.status === s ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white text-ink ring-sand-300 hover:bg-sand-100 disabled:opacity-50"}`}
            >
              {s === "aktiv" ? t.active : t.pause}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">
          {p.status === "aktiv"
            ? t.textActive
            : p.status === "pause"
              ? t.textPaused
              : t.textDraft}
          {save.status === "saving" && t.saving}
        </p>
        <ActionError state={save} />
        {canArchive && (
          <button type="button" onClick={() => { archive.reset(); setConfirm(true); }} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-rose-700 hover:underline">
            <Trash2 className="h-3.5 w-3.5" />{t.archive}
          </button>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title={t.archiveTitle(p.name)}
          text={t.archiveText}
          confirmLabel={t.archiveConfirm}
          busy={archive.status === "saving"}
          error={archive.error}
          onCancel={() => setConfirm(false)}
          onConfirm={async () => {
            const ok = await archive.run(() => archivePropertyAction(p.id), { refresh: false });
            if (ok) {
              router.push("/app/eiendommer");
              router.refresh();
            }
          }}
        />
      )}
    </Card>
  );
}

// ---------- Detaljer ----------

function DetailsForm({ p, canEdit }: { p: Property; canEdit: boolean }) {
  const initial = useMemo(
    () => ({
      name: p.name,
      nickname: p.nickname ?? "",
      type: p.type,
      address: p.address ?? "",
      postalCode: p.postalCode ?? "",
      city: p.city ?? "",
      region: p.region ?? "",
      country: p.country,
      municipality: p.municipality ?? "",
      municipalityCode: p.municipalityCode ?? "",
      registrationNumber: p.registrationNumber ?? "",
      description: p.description ?? "",
      maxGuests: String(p.maxGuests),
      bedrooms: String(p.bedrooms),
      beds: String(p.beds),
      bathrooms: String(p.bathrooms),
      amenities: p.amenities ?? [],
      checkInTime: p.checkInTime,
      checkOutTime: p.checkOutTime,
      houseRules: p.houseRules ?? "",
      wifiName: p.wifiName ?? "",
      wifiPassword: p.wifiPassword ?? "",
      accessInstructions: p.accessInstructions ?? "",
    }),
    // Nullstilles bare når en annen eiendom åpnes (key), ikke ved hver oppfrisking.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.id],
  );
  const { locale } = useAppT();
  const pt = propertiesText[locale];
  const t = pt.form;
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [amenity, setAmenity] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const save = useSave();
  const ai = useAi("listing");
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const txt = (k: keyof typeof f) => ({ value: f[k] as string, disabled: !canEdit, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never) });
  // Kommuneregisteret (alle kommuner med vedtatt besøksbidrag), ikke den gamle faste listen.
  const taxRules = useMemo(() => defaultLodgingTaxRules(), []);
  const taxRule = taxRules.find((r) => r.municipalityCode === f.municipalityCode.trim());
  const taxFrom = (iso: string) => {
    const [y, m, dd] = iso.split("-").map(Number);
    return y && m && dd ? new Date(y, m - 1, dd).toLocaleDateString(getNumberLocale(), { day: "2-digit", month: "2-digit", year: "numeric" }) : iso;
  };

  function addAmenity(v: string) {
    const a = v.trim();
    if (a && !f.amenities.some((x) => x.toLowerCase() === a.toLowerCase())) set("amenities", [...f.amenities, a]);
    setAmenity("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const n = (v: string) => Number(v.replace(",", "."));
    if (f.name.trim().length < 2) return setLocalError(t.errName);
    if ([f.maxGuests, f.bedrooms, f.beds, f.bathrooms].some((v) => v.trim() === "" || Number.isNaN(n(v)))) return setLocalError(t.errNumbers);
    const patch: Partial<PropertyInput> = {
      ...f,
      maxGuests: n(f.maxGuests),
      bedrooms: n(f.bedrooms),
      beds: n(f.beds),
      bathrooms: n(f.bathrooms),
    };
    const snapshot = f;
    if (await save.run(() => updatePropertyAction(p.id, patch))) setSaved(snapshot);
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t.cardName} />
          <div className="space-y-4 px-5 pb-5">
            <Label text={t.name}><input {...txt("name")} maxLength={120} className={field} /></Label>
            <div className="grid grid-cols-2 gap-4">
              <Label text={t.nickname}><input {...txt("nickname")} maxLength={60} className={field} /></Label>
              <Label text={t.type}>
                <select {...txt("type")} className={field}>{TYPES.map((x) => <option key={x} value={x}>{pt.types[x]}</option>)}</select>
              </Label>
            </div>
            <Label text={t.description}><textarea {...txt("description")} rows={7} maxLength={6000} className={area} /></Label>
            {canEdit && (
              <div>
                <Button type="button" size="sm" disabled={ai.loading} onClick={() => ai.run({ property: { ...p, name: f.name, description: f.description, amenities: f.amenities }, language: locale, tone: "varm", channel: "direct" })}>
                  {ai.loading ? t.suggesting : t.suggest}
                </Button>
                {ai.result?.source === "unavailable" && (
                  <p className="mt-2 text-sm text-rose-700" role="alert">{ai.result.error ?? t.suggestFailed}</p>
                )}
                {ai.result && ai.result.source !== "unavailable" && (
                  <div className="mt-3 rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    <p className="text-xs font-medium text-muted">{ai.result.source === "ai" ? t.fromLos : t.example}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{ai.result.text}</p>
                    <div className="mt-3 flex gap-2">
                      <Button type="button" size="sm" variant="primary" onClick={() => { set("description", ai.result!.text); ai.setResult(null); }}>{t.useText}</Button>
                      <Button type="button" size="sm" onClick={() => ai.setResult(null)}>{t.discard}</Button>
                    </div>
                    <p className="mt-2 text-xs text-muted">{t.savedOnSave}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title={t.cardAddress} />
          <div className="grid grid-cols-2 gap-4 px-5 pb-5">
            <Label text={t.street} className="col-span-2"><input {...txt("address")} maxLength={160} autoComplete="off" className={field} /></Label>
            <Label text={t.postalCode}><input {...txt("postalCode")} maxLength={12} className={field} /></Label>
            <Label text={t.city}><input {...txt("city")} maxLength={80} className={field} /></Label>
            <Label text={t.region}><input {...txt("region")} maxLength={80} className={field} /></Label>
            <Label text={t.country}>
              <select {...txt("country")} className={field}>{COUNTRIES.map((c) => <option key={c} value={c}>{pt.countries[c]}</option>)}</select>
            </Label>
            <Label text={t.municipality}><input {...txt("municipality")} maxLength={80} className={field} /></Label>
            <Label text={t.municipalityCode} hint={taxRule ? t.taxHint(taxRule.municipality, Math.round(taxRule.rate * 100), taxFrom(taxRule.effectiveFrom)) : t.municipalityCodeHint}>
              <input {...txt("municipalityCode")} inputMode="numeric" maxLength={4} placeholder={t.municipalityCodePh} className={field} />
            </Label>
            <Label text={t.registration} hint={t.registrationHint} className="col-span-2">
              <input {...txt("registrationNumber")} maxLength={60} className={field} />
            </Label>
          </div>
        </Card>

        <Card>
          <CardHeader title={t.cardCapacity} />
          <div className="space-y-4 px-5 pb-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Label text={t.maxGuests}><input {...txt("maxGuests")} inputMode="numeric" className={field} /></Label>
              <Label text={t.bedrooms}><input {...txt("bedrooms")} inputMode="numeric" className={field} /></Label>
              <Label text={t.beds}><input {...txt("beds")} inputMode="numeric" className={field} /></Label>
              <Label text={t.bathrooms}><input {...txt("bathrooms")} inputMode="decimal" className={field} /></Label>
            </div>
            <div>
              <span className="text-xs font-medium text-muted">{t.amenities}</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {f.amenities.map((a) => (
                  <span key={a} className="inline-flex items-center gap-1 rounded-full bg-sand-50 py-1 pl-3 pr-1.5 text-sm ring-1 ring-sand-200">
                    {a}
                    {canEdit && <button type="button" onClick={() => set("amenities", f.amenities.filter((x) => x !== a))} className="cursor-pointer rounded-full p-0.5 text-muted hover:bg-sand-200 hover:text-ink" aria-label={t.removeAmenity(a)}><X className="h-3 w-3" /></button>}
                  </span>
                ))}
                {f.amenities.length === 0 && <span className="text-sm text-muted">{t.noneAdded}</span>}
              </div>
              {canEdit && (
                <>
                  <div className="mt-2 flex gap-2">
                    <input value={amenity} onChange={(e) => setAmenity(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAmenity(amenity); } }} maxLength={60} placeholder={t.amenityPh} className="h-9 flex-1 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
                    <Button type="button" onClick={() => addAmenity(amenity)} disabled={!amenity.trim()}><Plus className="h-4 w-4" />{t.addShort}</Button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {t.amenitySuggestions.filter((s) => !f.amenities.some((x) => x.toLowerCase() === s.toLowerCase())).map((s) => (
                      <button type="button" key={s} onClick={() => addAmenity(s)} className="cursor-pointer rounded-full px-2.5 py-0.5 text-xs text-muted ring-1 ring-sand-200 hover:bg-sand-100 hover:text-ink">+ {s}</button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title={t.cardPractical} />
          <div className="grid grid-cols-2 gap-4 px-5 pb-5">
            <Label text={t.checkInFrom}><input type="time" {...txt("checkInTime")} className={field} /></Label>
            <Label text={t.checkOutBy}><input type="time" {...txt("checkOutTime")} className={field} /></Label>
            <Label text={t.houseRules} className="col-span-2"><textarea {...txt("houseRules")} rows={4} maxLength={4000} className={area} /></Label>
            <Label text={t.wifiName}><input {...txt("wifiName")} maxLength={80} autoComplete="off" className={field} /></Label>
            <Label text={t.wifiPassword}><input {...txt("wifiPassword")} maxLength={80} autoComplete="off" className={field} /></Label>
            <Label text={t.access} hint={t.accessHint} className="col-span-2"><textarea {...txt("accessInstructions")} rows={3} maxLength={2000} className={area} /></Label>
          </div>
        </Card>
      </div>

      {canEdit && (
        <div className="sticky bottom-4 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-sand-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
          {localError && <InlineError className="mr-auto">{localError}</InlineError>}
          <ActionError state={save} className="mr-auto" />
          {dirty && save.status !== "saving" && <span className="text-xs text-muted">{t.unsaved}</span>}
          {dirty && <Button type="button" onClick={() => { setF(saved); setLocalError(null); save.reset(); }}>{t.undo}</Button>}
          <SaveButton type="submit" state={save} dirty={dirty} disabled={!dirty} />
        </div>
      )}
    </form>
  );
}

// ---------- Priser og regler ----------

function PricingForm({ p, canEdit }: { p: Property; canEdit: boolean }) {
  const initial = { baseRate: String(p.baseRate), weekendRate: p.weekendRate ? String(p.weekendRate) : "", cleaningFee: String(p.cleaningFee), extraGuestFee: String(p.extraGuestFee ?? 0), minNights: String(p.minNights ?? 1) };
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [localError, setLocalError] = useState<string | null>(null);
  const save = useSave();
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const inp = (k: keyof typeof f) => ({ value: f[k], disabled: !canEdit, inputMode: "numeric" as const, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }), className: field });
  const currency = p.currency ?? getCurrency();
  const t = useT().pricing;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const n = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));
    const base = n(f.baseRate);
    if (!Number.isFinite(base) || base <= 0) return setLocalError(t.errBase);
    const weekend = f.weekendRate.trim() === "" ? null : n(f.weekendRate);
    const nums = [n(f.cleaningFee || "0"), n(f.extraGuestFee || "0"), n(f.minNights), ...(weekend === null ? [] : [weekend])];
    if (nums.some((x) => !Number.isFinite(x) || x < 0)) return setLocalError(t.errNumbers);
    const patch = { baseRate: base, weekendRate: weekend, cleaningFee: nums[0], extraGuestFee: nums[1], minNights: nums[2] } as Partial<PropertyInput>;
    const snapshot = f;
    if (await save.run(() => updatePropertyAction(p.id, patch))) setSaved(snapshot);
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title={t.card} />
        <div className="grid grid-cols-2 gap-4 px-5 pb-5">
          <Label text={t.baseRate(currency)}><input {...inp("baseRate")} /></Label>
          <Label text={t.weekendRate(currency)} hint={t.weekendHint}><input {...inp("weekendRate")} /></Label>
          <Label text={t.cleaningFee(currency)}><input {...inp("cleaningFee")} /></Label>
          <Label text={t.extraGuest(currency)}><input {...inp("extraGuestFee")} /></Label>
          <Label text={t.minNights}><input {...inp("minNights")} /></Label>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-sand-200 px-5 py-3">
            {localError && <InlineError className="mr-auto">{localError}</InlineError>}
            <ActionError state={save} className="mr-auto" />
            <SaveButton type="submit" state={save} dirty={dirty} disabled={!dirty} />
          </div>
        )}
      </Card>
      <Card>
        <CardHeader title={t.more} />
        <ul className="space-y-3 px-5 pb-5 text-sm">
          <li>
            <Link href="/app/kalender" className="font-medium text-fjord-600 hover:underline">{t.calendar}</Link>
            <p className="text-muted">{t.calendarText}</p>
          </li>
          <li>
            <Link href="/app/prising" className="font-medium text-fjord-600 hover:underline">{t.pricing}</Link>
            <p className="text-muted">{t.pricingText}</p>
          </li>
          <li>
            <Link href="/app/regler" className="font-medium text-fjord-600 hover:underline">{t.rules}</Link>
            <p className="text-muted">{t.rulesText}</p>
          </li>
        </ul>
      </Card>
    </form>
  );
}

// ---------- Bilder ----------

function ImagesTab({ p, canEdit }: { p: Property; canEdit: boolean }) {
  const { mode, org } = useData();
  const t = useT().images;
  const [images, setImages] = useState(p.images);
  const [url, setUrl] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const save = useSave();
  const busy = save.status === "saving" || uploading;

  /** Lagrer hele bildelisten. Går tilbake til forrige liste hvis lagringen feiler. */
  async function commit(next: string[]) {
    const prev = images;
    setLocalError(null);
    setImages(next);
    if (!(await save.run(() => updatePropertyAction(p.id, { images: next })))) setImages(prev);
  }
  const move = (i: number, by: number) => {
    const next = [...images];
    const j = i + by;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    void commit(next);
  };

  function addUrl() {
    const v = url.trim();
    if (!isImageRef(v) || !v.startsWith("https://")) return setLocalError(t.errUrl);
    if (images.includes(v)) return setLocalError(t.errDuplicate);
    if (images.length >= MAX_IMAGES) return setLocalError(t.errMax(MAX_IMAGES));
    setUrl("");
    void commit([...images, v]);
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setLocalError(null);
    setUploading(true);
    try {
      const supabase = createClient();
      const added: string[] = [];
      for (const file of [...files].slice(0, MAX_IMAGES - images.length)) {
        if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw new Error(t.errType);
        if (file.size > 10 * 1024 * 1024) throw new Error(t.errSize);
        const ext = file.type.split("/")[1].replace("jpeg", "jpg");
        const path = `${org.id}/${p.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("property-photos").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
        if (error) throw new Error(t.errUpload);
        added.push(supabase.storage.from("property-photos").getPublicUrl(path).data.publicUrl);
      }
      if (added.length) await commit([...images, ...added]);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t.errUploadShort);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <Card>
      <CardHeader title={t.title} subtitle={images.length ? t.coverHint : undefined} action={<span className="text-xs text-muted">{save.status === "saving" ? t.saving : save.status === "saved" ? t.saved : ""}</span>} />
      <div className="space-y-4 px-5 pb-5">
        {localError && <InlineError>{localError}</InlineError>}
        <ActionError state={save} />
        {images.length === 0 && <p className="text-sm text-muted">{t.empty}</p>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {images.map((x, i) => (
            <li key={x} className="overflow-hidden rounded-2xl ring-1 ring-sand-200">
              <div className="relative">
                <Photo src={img(x, 600)} alt={t.alt(i + 1)} className="h-40 w-full" />
                {i === 0 && <Badge className="absolute left-2 top-2 bg-white/90 text-ink ring-0">{t.cover}</Badge>}
              </div>
              {canEdit && (
                <div className="flex items-center gap-1 p-2">
                  <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-ink disabled:opacity-30" aria-label={t.moveForward}><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" disabled={busy || i === images.length - 1} onClick={() => move(i, 1)} className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-ink disabled:opacity-30" aria-label={t.moveBack}><ArrowDown className="h-4 w-4" /></button>
                  {i > 0 && <button type="button" disabled={busy} onClick={() => commit([x, ...images.filter((y) => y !== x)])} className="cursor-pointer rounded-lg px-2 py-1 text-xs text-muted hover:bg-sand-100 hover:text-ink disabled:opacity-30">{t.useAsCover}</button>}
                  <button type="button" disabled={busy} onClick={() => setConfirm(x)} className="ml-auto cursor-pointer rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30" aria-label={t.remove}><Trash2 className="h-4 w-4" /></button>
                </div>
              )}
            </li>
          ))}
        </ul>

        {canEdit && (
          <div className="grid gap-4 border-t border-sand-200 pt-4 md:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-muted">{t.uploadLabel}</p>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => upload(e.target.files)} />
              <Button type="button" className="mt-1" disabled={busy || mode === "demo" || images.length >= MAX_IMAGES} onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" />{uploading ? t.uploading : t.choose}
              </Button>
              <p className="mt-1 text-xs text-muted">{mode === "demo" ? t.demoHint : t.formatHint}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted">{t.pasteLabel}</p>
              <div className="mt-1 flex gap-2">
                <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} placeholder="https://…" className="h-9 flex-1 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
                <Button type="button" disabled={busy || !url.trim()} onClick={addUrl}><Plus className="h-4 w-4" />{t.addShort}</Button>
              </div>
            </div>
          </div>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title={t.confirmTitle}
          text={t.confirmText}
          confirmLabel={t.confirmCta}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const x = confirm;
            setConfirm(null);
            void commit(images.filter((y) => y !== x));
          }}
        />
      )}
    </Card>
  );
}

// ---------- Kanaler ----------

function ChannelsTab({ p }: { p: Property }) {
  const external = p.channels.filter((c) => c !== "direct");
  const t = useT().channels;
  const channelName = useChannelName();
  return (
    <Card>
      <CardHeader title={t.title} action={<Link href="/app/kanaler"><Button size="sm">{t.open}</Button></Link>} />
      <ul className="divide-y divide-sand-100 px-5 pb-3">
        <li className="flex items-center gap-4 py-4">
          <ChannelIcon channel="direct" size={36} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{channelName("direct")}</p>
            <p className="text-xs text-muted">{p.status === "aktiv" ? t.directActive : t.directHidden}</p>
          </div>
        </li>
        {external.map((c) => (
          <li key={c} className="flex items-center gap-4 py-4">
            <ChannelIcon channel={c} size={36} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{channelName(c)}</p>
              <p className="text-xs text-muted">{t.connected}</p>
            </div>
          </li>
        ))}
      </ul>
      {external.length === 0 && <p className="px-5 pb-5 text-sm text-muted">{t.none}</p>}
    </Card>
  );
}
