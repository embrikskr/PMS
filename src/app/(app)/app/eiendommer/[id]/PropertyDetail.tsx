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
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { kr, range } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import type { Property, PropertyType } from "@/lib/app/types";
import type { PropertyInput } from "@/lib/data/types";
import { channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { canEditProperties, canManageTeam } from "@/lib/data/team";
import { isImageRef, MAX_IMAGES } from "@/lib/data/validate";
import { LODGING_TAX_RULES } from "@/lib/billing/tax";
import { createClient } from "@/lib/supabase/client";
import { archivePropertyAction, updatePropertyAction } from "../../actions";

type Tab = "oversikt" | "detaljer" | "priser" | "bilder" | "kanaler";

const TYPES: PropertyType[] = ["Hytte", "Leilighet", "Hus", "Rorbu", "Lodge"];
const COUNTRIES: Property["country"][] = ["Norge", "Sverige", "Danmark", "Finland"];
const STATUS_LABEL: Record<Property["status"], string> = { aktiv: "Aktiv", pause: "Pauset", utkast: "Utkast" };
const STATUS_TONE: Record<Property["status"], "green" | "amber" | "neutral"> = { aktiv: "green", pause: "amber", utkast: "neutral" };
const AMENITY_SUGGESTIONS = ["Wifi", "Parkering", "Kjøkken", "Oppvaskmaskin", "Vaskemaskin", "Peis", "Badstue", "Badestamp", "Elbillader", "Sengetøy inkludert", "Barneseng", "Kjæledyr tillatt"];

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
  const [tab, setTab] = useState<Tab>("oversikt");
  const canEdit = canEditProperties(user.role);
  const upcoming = activeBookings.filter((b) => b.propertyId === p.id && b.checkOut > today).slice(0, 5);
  const occ = occupancy(today, 30, p.id);
  const propReviews = reviews.filter((r) => r.propertyId === p.id);
  const photos = p.images.slice(0, 3);

  return (
    <div>
      <Link href="/app/eiendommer" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Eiendommer</Link>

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
          Ingen bilder ennå. Legg til bilder.
        </button>
      )}

      <div className="my-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-semibold text-fjord-900">{p.name}</h1>
            <Badge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
            {(p.city || p.region) && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{[p.city, p.region].filter(Boolean).join(", ")}</span>}
            {p.reviewCount > 0 && <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-sol-400 text-sol-400" />{p.rating.toFixed(2)} ({p.reviewCount})</span>}
            <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{p.bedrooms} soverom · {p.beds} senger</span>
            <span className="flex items-center gap-1"><Bath className="h-3.5 w-3.5" />{p.bathrooms} bad</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{p.maxGuests} gjester</span>
          </p>
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "oversikt", label: "Oversikt" },
            { id: "detaljer", label: "Detaljer" },
            { id: "priser", label: "Priser og regler" },
            { id: "bilder", label: "Bilder", count: p.images.length },
            { id: "kanaler", label: "Kanaler" },
          ]}
        />
      </div>

      {!canEdit && <InlineNotice className="mb-4">Du kan se eiendommen, men bare eier, administrator og driftsleder kan endre den.</InlineNotice>}

      {tab === "oversikt" && (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { l: "Belegg 30 d", v: `${Math.round(occ)} %` },
                { l: "Inntekt 30 d", v: kr(revenueBetween(today, addDays(today, 30), p.id)) },
                { l: "Grunnpris", v: kr(p.baseRate) },
                { l: "Rengjøring", v: kr(p.cleaningFee) },
              ].map((x) => (
                <Card key={x.l} className="p-4"><p className="text-xs text-muted">{x.l}</p><p className="mt-1 text-xl font-semibold tabular-nums">{x.v}</p></Card>
              ))}
            </div>
            <Card>
              <CardHeader title="Kommende opphold" action={<Link href="/app/kalender" className="text-xs font-medium text-fjord-600 hover:underline">Kalender</Link>} />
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
                {upcoming.length === 0 && <li className="px-2 pb-2 text-sm text-muted">Ingen kommende opphold.</li>}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Fasiliteter" action={canEdit ? <button onClick={() => setTab("detaljer")} className="cursor-pointer text-xs font-medium text-fjord-600 hover:underline">Endre</button> : undefined} />
              <div className="flex flex-wrap gap-2 px-5 pb-5">
                {p.amenities.map((a) => <span key={a} className="rounded-full bg-sand-50 px-3 py-1 text-sm ring-1 ring-sand-200">{a}</span>)}
                {p.amenities.length === 0 && <p className="text-sm text-muted">Ingen fasiliteter lagt inn.</p>}
              </div>
            </Card>
          </div>
          <div className="space-y-6">
            <StatusCard p={p} canEdit={canEdit} canArchive={canManageTeam(user.role)} />
            <Card>
              <CardHeader title="Opphold" />
              <dl className="space-y-3 px-5 pb-5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Inn / ut</dt><dd>{p.checkInTime} / {p.checkOutTime}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Minimum netter</dt><dd>{p.minNights ?? 1}</dd></div>
                {p.owner && <div className="flex justify-between"><dt className="text-muted">Eier</dt><dd>{p.owner}</dd></div>}
                {p.cleaner && <div className="flex justify-between"><dt className="text-muted">Renhold</dt><dd>{p.cleaner}</dd></div>}
                {p.wifiName && <div className="flex justify-between"><dt className="text-muted">Wifi</dt><dd>{p.wifiName}</dd></div>}
              </dl>
              <div className="border-t border-sand-200 px-5 py-3">
                <Link href={`/app/guidebok/${p.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-fjord-600 hover:underline"><BookOpen className="h-4 w-4" />Gjesteguide</Link>
              </div>
            </Card>
            <Card>
              <CardHeader title="Siste anmeldelser" />
              <ul className="space-y-3 px-5 pb-5">
                {propReviews.slice(0, 2).map((r) => (
                  <li key={r.id} className="text-sm"><p className="text-sol-500">{"★".repeat(Math.round(r.rating))}</p><p className="text-ink/80">{r.text}</p></li>
                ))}
                {propReviews.length === 0 && <p className="text-sm text-muted">Ingen anmeldelser ennå.</p>}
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
  const save = useSave();
  const archive = useSave();
  const [confirm, setConfirm] = useState(false);
  return (
    <Card>
      <CardHeader title="Status" />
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
              {s === "aktiv" ? "Aktiv" : "Pause"}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">
          {p.status === "aktiv"
            ? "Eiendommen kan bookes på bookingsiden din."
            : p.status === "pause"
              ? "Eiendommen er skjult på bookingsiden din. Bookinger du allerede har, ligger som før."
              : "Utkast: eiendommen vises ikke på bookingsiden før du setter den til aktiv."}
          {save.status === "saving" && " Lagrer …"}
        </p>
        <ActionError state={save} />
        {canArchive && (
          <button type="button" onClick={() => { archive.reset(); setConfirm(true); }} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-rose-700 hover:underline">
            <Trash2 className="h-3.5 w-3.5" />Arkiver eiendommen
          </button>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title={`Arkivere ${p.name}?`}
          text="Eiendommen forsvinner fra dashbordet og bookingsiden. Tidligere bookinger og regnskap beholdes. Har den kommende opphold, må de flyttes eller avbestilles først."
          confirmLabel="Arkiver"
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
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [amenity, setAmenity] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const save = useSave();
  const ai = useAi("listing");
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const txt = (k: keyof typeof f) => ({ value: f[k] as string, disabled: !canEdit, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never) });
  const taxRule = LODGING_TAX_RULES.find((r) => r.municipalityCode === f.municipalityCode.trim());

  function addAmenity(v: string) {
    const a = v.trim();
    if (a && !f.amenities.some((x) => x.toLowerCase() === a.toLowerCase())) set("amenities", [...f.amenities, a]);
    setAmenity("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const n = (v: string) => Number(v.replace(",", "."));
    if (f.name.trim().length < 2) return setLocalError("Gi eiendommen et navn.");
    if ([f.maxGuests, f.bedrooms, f.beds, f.bathrooms].some((v) => v.trim() === "" || Number.isNaN(n(v)))) return setLocalError("Fyll inn gjester, soverom, senger og bad med tall.");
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
          <CardHeader title="Navn og beskrivelse" />
          <div className="space-y-4 px-5 pb-5">
            <Label text="Navn som gjestene ser"><input {...txt("name")} maxLength={120} className={field} /></Label>
            <div className="grid grid-cols-2 gap-4">
              <Label text="Kortnavn (internt)"><input {...txt("nickname")} maxLength={60} className={field} /></Label>
              <Label text="Type">
                <select {...txt("type")} className={field}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              </Label>
            </div>
            <Label text="Beskrivelse"><textarea {...txt("description")} rows={7} maxLength={6000} className={area} /></Label>
            {canEdit && (
              <div>
                <Button type="button" size="sm" disabled={ai.loading} onClick={() => ai.run({ property: { ...p, name: f.name, description: f.description, amenities: f.amenities }, language: "nb", tone: "varm", channel: "direct" })}>
                  {ai.loading ? "Skriver …" : "Foreslå tekst"}
                </Button>
                {ai.result?.source === "unavailable" && (
                  <p className="mt-2 text-sm text-rose-700" role="alert">{ai.result.error ?? "Fikk ikke laget et forslag. Prøv igjen."}</p>
                )}
                {ai.result && ai.result.source !== "unavailable" && (
                  <div className="mt-3 rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    <p className="text-xs font-medium text-muted">{ai.result.source === "ai" ? "Forslag fra Los" : "Eksempel (AI er ikke koblet til)"}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{ai.result.text}</p>
                    <div className="mt-3 flex gap-2">
                      <Button type="button" size="sm" variant="primary" onClick={() => { set("description", ai.result!.text); ai.setResult(null); }}>Bruk teksten</Button>
                      <Button type="button" size="sm" onClick={() => ai.setResult(null)}>Forkast</Button>
                    </div>
                    <p className="mt-2 text-xs text-muted">Teksten lagres først når du trykker Lagre.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Adresse og registrering" />
          <div className="grid grid-cols-2 gap-4 px-5 pb-5">
            <Label text="Gateadresse" className="col-span-2"><input {...txt("address")} maxLength={160} autoComplete="off" className={field} /></Label>
            <Label text="Postnummer"><input {...txt("postalCode")} maxLength={12} className={field} /></Label>
            <Label text="Sted"><input {...txt("city")} maxLength={80} className={field} /></Label>
            <Label text="Region / fylke"><input {...txt("region")} maxLength={80} className={field} /></Label>
            <Label text="Land">
              <select {...txt("country")} className={field}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select>
            </Label>
            <Label text="Kommune"><input {...txt("municipality")} maxLength={80} className={field} /></Label>
            <Label text="Kommunenummer" hint={taxRule ? `${taxRule.municipality} har besøksbidrag (${Math.round(taxRule.rate * 100)} %) fra ${taxRule.effectiveFrom.split("-").reverse().join(".")}.` : "Fire siffer. Brukes til å regne ut besøksbidrag der kommunen har det."}>
              <input {...txt("municipalityCode")} inputMode="numeric" maxLength={4} placeholder="f.eks. 5501" className={field} />
            </Label>
            <Label text="Registreringsnummer for utleie" hint="Fyll inn hvis kommunen eller landet krever registrering av korttidsutleie." className="col-span-2">
              <input {...txt("registrationNumber")} maxLength={60} className={field} />
            </Label>
          </div>
        </Card>

        <Card>
          <CardHeader title="Kapasitet og fasiliteter" />
          <div className="space-y-4 px-5 pb-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Label text="Maks gjester"><input {...txt("maxGuests")} inputMode="numeric" className={field} /></Label>
              <Label text="Soverom"><input {...txt("bedrooms")} inputMode="numeric" className={field} /></Label>
              <Label text="Senger"><input {...txt("beds")} inputMode="numeric" className={field} /></Label>
              <Label text="Bad"><input {...txt("bathrooms")} inputMode="decimal" className={field} /></Label>
            </div>
            <div>
              <span className="text-xs font-medium text-muted">Fasiliteter</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {f.amenities.map((a) => (
                  <span key={a} className="inline-flex items-center gap-1 rounded-full bg-sand-50 py-1 pl-3 pr-1.5 text-sm ring-1 ring-sand-200">
                    {a}
                    {canEdit && <button type="button" onClick={() => set("amenities", f.amenities.filter((x) => x !== a))} className="cursor-pointer rounded-full p-0.5 text-muted hover:bg-sand-200 hover:text-ink" aria-label={`Fjern ${a}`}><X className="h-3 w-3" /></button>}
                  </span>
                ))}
                {f.amenities.length === 0 && <span className="text-sm text-muted">Ingen lagt inn.</span>}
              </div>
              {canEdit && (
                <>
                  <div className="mt-2 flex gap-2">
                    <input value={amenity} onChange={(e) => setAmenity(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAmenity(amenity); } }} maxLength={60} placeholder="Legg til fasilitet" className="h-9 flex-1 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
                    <Button type="button" onClick={() => addAmenity(amenity)} disabled={!amenity.trim()}><Plus className="h-4 w-4" />Legg til</Button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {AMENITY_SUGGESTIONS.filter((s) => !f.amenities.some((x) => x.toLowerCase() === s.toLowerCase())).map((s) => (
                      <button type="button" key={s} onClick={() => addAmenity(s)} className="cursor-pointer rounded-full px-2.5 py-0.5 text-xs text-muted ring-1 ring-sand-200 hover:bg-sand-100 hover:text-ink">+ {s}</button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Innsjekk og praktisk" />
          <div className="grid grid-cols-2 gap-4 px-5 pb-5">
            <Label text="Innsjekk fra"><input type="time" {...txt("checkInTime")} className={field} /></Label>
            <Label text="Utsjekk innen"><input type="time" {...txt("checkOutTime")} className={field} /></Label>
            <Label text="Husregler" className="col-span-2"><textarea {...txt("houseRules")} rows={4} maxLength={4000} className={area} /></Label>
            <Label text="Wifi-navn"><input {...txt("wifiName")} maxLength={80} autoComplete="off" className={field} /></Label>
            <Label text="Wifi-passord"><input {...txt("wifiPassword")} maxLength={80} autoComplete="off" className={field} /></Label>
            <Label text="Adkomst og nøkkel" hint="Vises bare til gjester med bekreftet booking." className="col-span-2"><textarea {...txt("accessInstructions")} rows={3} maxLength={2000} className={area} /></Label>
          </div>
        </Card>
      </div>

      {canEdit && (
        <div className="sticky bottom-4 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-sand-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
          {localError && <InlineError className="mr-auto">{localError}</InlineError>}
          <ActionError state={save} className="mr-auto" />
          {dirty && save.status !== "saving" && <span className="text-xs text-muted">Du har endringer som ikke er lagret.</span>}
          {dirty && <Button type="button" onClick={() => { setF(saved); setLocalError(null); save.reset(); }}>Angre</Button>}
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
  const currency = p.currency ?? "NOK";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const n = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));
    const base = n(f.baseRate);
    if (!Number.isFinite(base) || base <= 0) return setLocalError("Sett en grunnpris per natt.");
    const weekend = f.weekendRate.trim() === "" ? null : n(f.weekendRate);
    const nums = [n(f.cleaningFee || "0"), n(f.extraGuestFee || "0"), n(f.minNights), ...(weekend === null ? [] : [weekend])];
    if (nums.some((x) => !Number.isFinite(x) || x < 0)) return setLocalError("Bruk bare tall, 0 eller høyere.");
    const patch = { baseRate: base, weekendRate: weekend, cleaningFee: nums[0], extraGuestFee: nums[1], minNights: nums[2] } as Partial<PropertyInput>;
    const snapshot = f;
    if (await save.run(() => updatePropertyAction(p.id, patch))) setSaved(snapshot);
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Grunnpriser" />
        <div className="grid grid-cols-2 gap-4 px-5 pb-5">
          <Label text={`Grunnpris per natt (${currency})`}><input {...inp("baseRate")} /></Label>
          <Label text={`Helgepris fredag og lørdag (${currency})`} hint="La stå tom for samme pris hele uka."><input {...inp("weekendRate")} /></Label>
          <Label text={`Rengjøringsgebyr (${currency})`}><input {...inp("cleaningFee")} /></Label>
          <Label text={`Tillegg per ekstra gjest per natt (${currency})`}><input {...inp("extraGuestFee")} /></Label>
          <Label text="Minimum netter"><input {...inp("minNights")} /></Label>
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
        <CardHeader title="Flere prisvalg" />
        <ul className="space-y-3 px-5 pb-5 text-sm">
          <li>
            <Link href="/app/kalender" className="font-medium text-fjord-600 hover:underline">Kalender</Link>
            <p className="text-muted">Pris, minimum netter og stengte dager for enkeltdatoer.</p>
          </li>
          <li>
            <Link href="/app/prising" className="font-medium text-fjord-600 hover:underline">Prising</Link>
            <p className="text-muted">Prisforslag og minstepris.</p>
          </li>
          <li>
            <Link href="/app/regler" className="font-medium text-fjord-600 hover:underline">Regler</Link>
            <p className="text-muted">Registrering, dagsgrenser og besøksbidrag.</p>
          </li>
        </ul>
      </Card>
    </form>
  );
}

// ---------- Bilder ----------

function ImagesTab({ p, canEdit }: { p: Property; canEdit: boolean }) {
  const { mode, org } = useData();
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
    if (!isImageRef(v) || !v.startsWith("https://")) return setLocalError("Lim inn en bildeadresse som starter med https://");
    if (images.includes(v)) return setLocalError("Dette bildet ligger allerede i listen.");
    if (images.length >= MAX_IMAGES) return setLocalError(`Maks ${MAX_IMAGES} bilder per eiendom.`);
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
        if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw new Error("Bare JPG, PNG, WebP og AVIF kan lastes opp.");
        if (file.size > 10 * 1024 * 1024) throw new Error("Bildet er for stort. Maks 10 MB per bilde.");
        const ext = file.type.split("/")[1].replace("jpeg", "jpg");
        const path = `${org.id}/${p.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("property-photos").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
        if (error) throw new Error("Opplastingen feilet. Prøv igjen, eller lim inn en bildeadresse.");
        added.push(supabase.storage.from("property-photos").getPublicUrl(path).data.publicUrl);
      }
      if (added.length) await commit([...images, ...added]);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Opplastingen feilet.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <Card>
      <CardHeader title="Bilder" subtitle={images.length ? "Første bilde er forsidebildet." : undefined} action={<span className="text-xs text-muted">{save.status === "saving" ? "Lagrer …" : save.status === "saved" ? "Lagret" : ""}</span>} />
      <div className="space-y-4 px-5 pb-5">
        {localError && <InlineError>{localError}</InlineError>}
        <ActionError state={save} />
        {images.length === 0 && <p className="text-sm text-muted">Ingen bilder ennå. Eiendommer med gode bilder får flere bookinger.</p>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {images.map((x, i) => (
            <li key={x} className="overflow-hidden rounded-2xl ring-1 ring-sand-200">
              <div className="relative">
                <Photo src={img(x, 600)} alt={`Bilde ${i + 1}`} className="h-40 w-full" />
                {i === 0 && <Badge className="absolute left-2 top-2 bg-white/90 text-ink ring-0">Forsidebilde</Badge>}
              </div>
              {canEdit && (
                <div className="flex items-center gap-1 p-2">
                  <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-ink disabled:opacity-30" aria-label="Flytt fram"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" disabled={busy || i === images.length - 1} onClick={() => move(i, 1)} className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-ink disabled:opacity-30" aria-label="Flytt bak"><ArrowDown className="h-4 w-4" /></button>
                  {i > 0 && <button type="button" disabled={busy} onClick={() => commit([x, ...images.filter((y) => y !== x)])} className="cursor-pointer rounded-lg px-2 py-1 text-xs text-muted hover:bg-sand-100 hover:text-ink disabled:opacity-30">Bruk som forside</button>}
                  <button type="button" disabled={busy} onClick={() => setConfirm(x)} className="ml-auto cursor-pointer rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30" aria-label="Slett bilde"><Trash2 className="h-4 w-4" /></button>
                </div>
              )}
            </li>
          ))}
        </ul>

        {canEdit && (
          <div className="grid gap-4 border-t border-sand-200 pt-4 md:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-muted">Last opp fra maskinen</p>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => upload(e.target.files)} />
              <Button type="button" className="mt-1" disabled={busy || mode === "demo" || images.length >= MAX_IMAGES} onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" />{uploading ? "Laster opp …" : "Velg bilder"}
              </Button>
              <p className="mt-1 text-xs text-muted">{mode === "demo" ? "Opplasting er ikke tilgjengelig i demo. Lim inn en bildeadresse i stedet." : "JPG, PNG eller WebP. Maks 10 MB per bilde."}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Eller lim inn bildeadresse</p>
              <div className="mt-1 flex gap-2">
                <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} placeholder="https://…" className="h-9 flex-1 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
                <Button type="button" disabled={busy || !url.trim()} onClick={addUrl}><Plus className="h-4 w-4" />Legg til</Button>
              </div>
            </div>
          </div>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title="Slette bildet?"
          text="Bildet fjernes fra eiendommen og bookingsiden."
          confirmLabel="Slett"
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
  return (
    <Card>
      <CardHeader title="Kanaler" action={<Link href="/app/kanaler"><Button size="sm">Åpne kanaler</Button></Link>} />
      <ul className="divide-y divide-sand-100 px-5 pb-3">
        <li className="flex items-center gap-4 py-4">
          <ChannelIcon channel="direct" size={36} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{channelName("direct")}</p>
            <p className="text-xs text-muted">{p.status === "aktiv" ? "Kan bookes på bookingsiden din." : "Skjult på bookingsiden til eiendommen er aktiv."}</p>
          </div>
        </li>
        {external.map((c) => (
          <li key={c} className="flex items-center gap-4 py-4">
            <ChannelIcon channel={c} size={36} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{channelName(c)}</p>
              <p className="text-xs text-muted">Koblet til</p>
            </div>
          </li>
        ))}
      </ul>
      {external.length === 0 && <p className="px-5 pb-5 text-sm text-muted">Ingen bookingkanaler er koblet til denne eiendommen. Koble til kalenderen fra Airbnb eller Booking.com under Kanaler.</p>}
    </Card>
  );
}
