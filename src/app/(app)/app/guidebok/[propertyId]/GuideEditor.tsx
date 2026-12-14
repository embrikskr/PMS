"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, Eye, EyeOff, ImagePlus, Languages, Loader2, MessageCircle, Plus, Printer, QrCode, RefreshCw, ShoppingBag, Smartphone, Trash2, Upload, X } from "lucide-react";
import QRCode from "qrcode";
import { useAppT } from "@/components/app/AppI18n";
import { Badge, Button, Card, CardHeader } from "@/components/app/ui";
import { guidebookText } from "@/i18n/messages/app/guidebook";
import { GuideView } from "@/components/guide/GuideView";
import { sectionId } from "@/lib/guidebook/defaults";
import { SECTION_META, type GuideItem, type GuidebookInput, type GuideSection, type SectionKind } from "@/lib/guidebook/types";
import { removeTranslationAction, regenerateLinkAction, saveGuidebookAction, translateGuideAction } from "../actions";
import { uploadSiteImage } from "@/components/site/upload-image";
import { GUEST_LANGS, GUEST_LANG_NAMES } from "@/lib/guest-lang";
import { isStale } from "@/lib/guidebook/translate";
import type { GuideTranslations } from "@/lib/guidebook/types";

const input = "h-9 w-full rounded-lg bg-white px-2.5 text-sm ring-1 ring-sand-300 focus:outline-none focus:ring-2 focus:ring-fjord-400";
const label = "mb-1 block text-xs font-medium text-muted";

export function GuideEditor(props: {
  initial: GuidebookInput;
  shareToken: string | null;
  viewCount: number;
  shareBase: string;
  propertyName: string;
  city: string | null;
  readOnly: boolean;
  isNew: boolean;
  translations: GuideTranslations;
}) {
  const router = useRouter();
  const [translations, setTranslations] = useState<GuideTranslations>(props.translations);
  const [g, setG] = useState<GuidebookInput>(props.initial);
  const [token, setToken] = useState(props.shareToken);
  const [dirty, setDirty] = useState(props.isNew);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const [mobilePreview, setMobilePreview] = useState(false);
  const ro = props.readOnly;
  const { locale } = useAppT();
  const t = guidebookText[locale];

  const set = (patch: Partial<GuidebookInput>) => {
    setG((x) => ({ ...x, ...patch }));
    setDirty(true);
    setSaved(null);
  };
  const setFacts = (patch: Partial<GuidebookInput["facts"]>) => set({ facts: { ...g.facts, ...patch } });
  const setSection = (i: number, s: GuideSection | null) => set({ sections: s ? g.sections.map((x, j) => (j === i ? s : x)) : g.sections.filter((_, j) => j !== i) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= g.sections.length) return;
    const next = [...g.sections];
    [next[i], next[j]] = [next[j], next[i]];
    set({ sections: next });
  };

  const save = (publish?: boolean) =>
    start(async () => {
      setError(null);
      const body = publish === undefined ? g : { ...g, published: publish };
      const r = await saveGuidebookAction(body);
      if (!r.ok) return setError(r.error);
      if (publish !== undefined) setG(body);
      setToken(r.data.shareToken);
      setDirty(false);
      setSaved(t.saved);
      router.refresh();
    });

  const url = token ? `${props.shareBase}/${token}` : null;
  const fullUrl = url && (url.startsWith("http") ? url : typeof window !== "undefined" ? `${window.location.origin}${url}` : url);

  const preview = (
    <GuideView
      compact
      guide={{
        title: g.title,
        intro: g.intro,
        coverImageUrl: g.coverImageUrl,
        language: g.language,
        facts: g.facts,
        sections: g.sections,
        propertyName: props.propertyName,
        city: props.city,
        orgName: g.facts.hostName ?? "",
        updatedAt: new Date().toISOString(),
      }}
      access={
        g.facts.doorCode
          ? {
              phase: "during",
              daysUntilCheckIn: 0,
              checkInDay: new Date().toISOString().slice(0, 10),
              unlocked: true,
              verifyUrl: null,
              doorCodes: [{ lock: "", code: g.facts.doorCode }],
              hasDoorCode: true,
              wifiPassword: g.facts.wifiPassword ?? null,
              wifiGated: false,
              addonUrl: null,
              addons: [],
              guestFirstName: "",
            }
          : null
      }
    />
  );

  return (
    <div className="pb-24">
      <Link href="/app/guidebok" className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" />
        {t.title}
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-fjord-900 sm:text-[28px]">{props.propertyName}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            {g.published ? <Badge tone="green">{t.published}</Badge> : <Badge tone="amber">{t.notPublished}</Badge>}
            {props.viewCount > 0 && <span>{t.views(props.viewCount)}</span>}
            {props.isNew && !token && <span>{t.suggested}</span>}
          </p>
        </div>
        {!ro && (
          <div className="flex flex-wrap items-center gap-2">
            {saved && !dirty && (
              <span className="flex items-center gap-1 text-xs text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                {saved}
              </span>
            )}
            <Button className="xl:hidden" onClick={() => setMobilePreview(true)}>
              <Smartphone className="h-4 w-4" />
              {t.preview}
            </Button>
            <Button onClick={() => save()} disabled={pending || !dirty}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.save}
            </Button>
            <Button variant="primary" onClick={() => save(!g.published)} disabled={pending}>
              {g.published ? t.unpublish : t.saveAndPublish}
            </Button>
          </div>
        )}
      </div>
      {error && <p className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-200">{error}</p>}

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          {/* Delingslenke */}
          {url && (
            <Card className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted">{t.linkLabel}</p>
                <p className="truncate font-mono text-sm">{fullUrl}</p>
                {!g.published && <p className="text-[11px] text-sol-600">{t.linkInactive}</p>}
              </div>
              <Button
                size="sm"
                onClick={() => {
                  navigator.clipboard?.writeText(fullUrl ?? "");
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t.copied : t.copy}
              </Button>
              {g.published && (
                <a href={url} target="_blank" rel="noreferrer">
                  <Button size="sm">
                    <Eye className="h-3.5 w-3.5" />
                    {t.open}
                  </Button>
                </a>
              )}
              {!ro && g.id && (
                <Button
                  size="sm"
                  variant="ghost"
                  title={t.newLinkTitle}
                  onClick={() =>
                    start(async () => {
                      if (!window.confirm(t.confirmNewLink)) return;
                      const r = await regenerateLinkAction(g.id!);
                      if (r.ok) setToken(r.data.shareToken);
                      else setError(r.error);
                    })
                  }
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {t.newLink}
                </Button>
              )}
            </Card>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <TranslationsCard
              propertyId={g.propertyId}
              original={g.language}
              guide={g}
              translations={translations}
              dirty={dirty || !g.id}
              ro={ro}
              onChange={setTranslations}
              onError={setError}
            />
            {url && fullUrl && <QrCard url={fullUrl} printHref={`/app/guidebok/${g.propertyId}/qr`} />}
          </div>
          <Card className="grid gap-3 p-4 sm:grid-cols-2">
            <p className="flex items-start gap-2 text-xs text-muted">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-fjord-600" />
              <span>
                <span className="font-semibold text-ink">{t.plus.chatTitle}. </span>
                {t.plus.chatInfo}
              </span>
            </p>
            <p className="flex items-start gap-2 text-xs text-muted">
              <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0 text-fjord-600" />
              <span>
                {t.plus.extrasInfo}{" "}
                <Link href="/app/hytte" className="font-medium text-fjord-700 underline">
                  {t.plus.extrasLink}
                </Link>
              </span>
            </p>
          </Card>

          <Card>
            <CardHeader title={t.cover} />
            <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <span className={label}>{t.guideTitle}</span>
                <input className={input} value={g.title} disabled={ro} onChange={(e) => set({ title: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <span className={label}>{t.intro}</span>
                <textarea rows={2} className="w-full rounded-lg bg-white p-2.5 text-sm ring-1 ring-sand-300" value={g.intro} disabled={ro} onChange={(e) => set({ intro: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <span className={label}>{t.coverImage}</span>
                <div className="flex gap-2">
                  <input className={input} value={g.coverImageUrl?.startsWith("data:") ? "" : (g.coverImageUrl ?? "")} disabled={ro} placeholder="https://…" onChange={(e) => set({ coverImageUrl: e.target.value })} />
                  {!ro && <UploadButton label={t.plus.upload} onUploaded={(urls) => set({ coverImageUrl: urls[0] })} onError={setError} />}
                </div>
                {g.coverImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={g.coverImageUrl} alt="" className="mt-2 h-24 w-40 rounded-lg object-cover ring-1 ring-sand-200" />
                )}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title={t.factsTitle} subtitle={t.factsSubtitle} />
            <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
              <Field l={t.facts.address} v={g.facts.address} on={(v) => setFacts({ address: v })} ro={ro} wide />
              <Field l={t.facts.wifiName} v={g.facts.wifiName} on={(v) => setFacts({ wifiName: v })} ro={ro} />
              <Field l={t.facts.wifiPassword} v={g.facts.wifiPassword} on={(v) => setFacts({ wifiPassword: v })} ro={ro} />
              <Field l={t.facts.checkInTime} v={g.facts.checkInTime} on={(v) => setFacts({ checkInTime: v })} ro={ro} />
              <Field l={t.facts.checkOutTime} v={g.facts.checkOutTime} on={(v) => setFacts({ checkOutTime: v })} ro={ro} />
              <Field l={t.facts.hostName} v={g.facts.hostName} on={(v) => setFacts({ hostName: v })} ro={ro} />
              <Field l={t.facts.hostPhone} v={g.facts.hostPhone} on={(v) => setFacts({ hostPhone: v })} ro={ro} />
              <Field l={t.facts.mapUrl} v={g.facts.mapUrl} on={(v) => setFacts({ mapUrl: v })} ro={ro} wide />
            </div>
          </Card>

          <Card>
            <CardHeader title={t.plus.accessTitle} subtitle={t.plus.accessSubtitle} />
            <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
              <div>
                <Field l={t.plus.doorCode} v={g.facts.doorCode} on={(v) => setFacts({ doorCode: v })} ro={ro} />
                <p className="mt-1 text-[11px] text-muted">{t.plus.doorCodeHint}</p>
              </div>
              <div>
                <span className={label}>{t.plus.wifiVisibility}</span>
                <select className={input} disabled={ro} value={g.facts.wifiVisibility ?? "checkin_day"} onChange={(e) => setFacts({ wifiVisibility: e.target.value as "checkin_day" | "always" })}>
                  <option value="checkin_day">{t.plus.wifiCheckin}</option>
                  <option value="always">{t.plus.wifiAlways}</option>
                </select>
              </div>
              <p className="rounded-lg bg-fjord-50 p-3 text-xs text-fjord-800 sm:col-span-2">{t.plus.personalHint}</p>
            </div>
          </Card>

          {g.sections.map((s, i) => (
            <SectionEditor key={s.id} s={s} ro={ro} first={i === 0} last={i === g.sections.length - 1} onChange={(x) => setSection(i, x)} onMove={(d) => move(i, d)} />
          ))}

          {!ro && (
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SECTION_META) as SectionKind[])
                .filter((k) => k === "custom" || !g.sections.some((s) => s.kind === k))
                .map((k) => (
                  <Button key={k} size="sm" onClick={() => set({ sections: [...g.sections, { id: sectionId(), kind: k, title: t.sections[k], body: "", items: k === "tips" ? [] : undefined }] })}>
                    <Plus className="h-3.5 w-3.5" />
                    {t.sections[k]}
                  </Button>
                ))}
            </div>
          )}
        </div>

        <div className="hidden xl:block">
          <div className="sticky top-20">
            <p className="mb-2 text-xs font-medium text-muted">{t.asGuest}</p>
            <div className="h-[760px] overflow-y-auto rounded-[2rem] border-[10px] border-fjord-950 bg-sand-50 shadow-xl">{preview}</div>
          </div>
        </div>
      </div>

      {mobilePreview && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-sand-50 xl:hidden">
          <button onClick={() => setMobilePreview(false)} className="fixed right-4 top-4 z-10 cursor-pointer rounded-full bg-white p-2 shadow ring-1 ring-sand-200" aria-label={t.closePreview}>
            <X className="h-5 w-5" />
          </button>
          {preview}
        </div>
      )}
    </div>
  );
}

function Field({ l, v, on, ro, wide }: { l: string; v?: string; on: (v: string) => void; ro: boolean; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <span className={label}>{l}</span>
      <input className={input} value={v ?? ""} disabled={ro} onChange={(e) => on(e.target.value)} />
    </div>
  );
}

function SectionEditor({ s, ro, first, last, onChange, onMove }: { s: GuideSection; ro: boolean; first: boolean; last: boolean; onChange: (s: GuideSection | null) => void; onMove: (d: -1 | 1) => void }) {
  const { locale } = useAppT();
  const t = guidebookText[locale];
  const setItem = (i: number, it: GuideItem | null) => onChange({ ...s, items: it ? (s.items ?? []).map((x, j) => (j === i ? it : x)) : (s.items ?? []).filter((_, j) => j !== i) });
  return (
    <Card className={s.hidden ? "opacity-60" : ""}>
      <div className="flex items-center gap-2 border-b border-sand-100 px-5 py-2.5">
        <Badge tone="fjord">{t.sections[s.kind]}</Badge>
        {s.hidden && <Badge>{t.hidden}</Badge>}
        {!ro && (
          <div className="ml-auto flex items-center gap-0.5 text-muted">
            <IconBtn label={t.moveUp} disabled={first} onClick={() => onMove(-1)}>
              <ArrowUp className="h-3.5 w-3.5" />
            </IconBtn>
            <IconBtn label={t.moveDown} disabled={last} onClick={() => onMove(1)}>
              <ArrowDown className="h-3.5 w-3.5" />
            </IconBtn>
            <IconBtn label={s.hidden ? t.show : t.hide} onClick={() => onChange({ ...s, hidden: !s.hidden })}>
              {s.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </IconBtn>
            <IconBtn label={t.deleteSection} onClick={() => onChange(null)} danger>
              <Trash2 className="h-3.5 w-3.5" />
            </IconBtn>
          </div>
        )}
      </div>
      <div className="space-y-3 p-5">
        <input className={`${input} font-semibold`} value={s.title} disabled={ro} onChange={(e) => onChange({ ...s, title: e.target.value })} />
        <textarea rows={Math.min(10, Math.max(3, s.body.split("\n").length + 1))} className="w-full rounded-lg bg-white p-3 text-sm leading-relaxed ring-1 ring-sand-300" value={s.body} disabled={ro} onChange={(e) => onChange({ ...s, body: e.target.value })} />
        <SectionImages s={s} ro={ro} onChange={onChange} />
        {(s.kind === "tips" || (s.items && s.items.length > 0)) && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted">{t.places}</p>
            {(s.items ?? []).map((it, i) => (
              <div key={i} className="grid gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200 sm:grid-cols-[1fr_140px_auto]">
                <input className={input} placeholder={t.placeName} value={it.name} disabled={ro} onChange={(e) => setItem(i, { ...it, name: e.target.value })} />
                <input className={input} placeholder={t.placeCategory} value={it.category ?? ""} disabled={ro} onChange={(e) => setItem(i, { ...it, category: e.target.value })} />
                {!ro && (
                  <IconBtn label={t.removePlace} onClick={() => setItem(i, null)} danger>
                    <X className="h-4 w-4" />
                  </IconBtn>
                )}
                <input className={`${input} sm:col-span-2`} placeholder={t.placeDescription} value={it.description ?? ""} disabled={ro} onChange={(e) => setItem(i, { ...it, description: e.target.value })} />
                <input className={`${input} sm:col-span-2`} placeholder={t.placeLink} value={it.url ?? ""} disabled={ro} onChange={(e) => setItem(i, { ...it, url: e.target.value })} />
              </div>
            ))}
            {!ro && (
              <Button size="sm" variant="ghost" onClick={() => onChange({ ...s, items: [...(s.items ?? []), { name: "", category: "" }] })}>
                <Plus className="h-3.5 w-3.5" />
                {t.addPlace}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={`rounded p-1.5 enabled:cursor-pointer disabled:opacity-30 ${danger ? "hover:bg-rose-50 hover:text-rose-600" : "hover:bg-sand-100 hover:text-ink"}`}>
      {children}
    </button>
  );
}

/** Velger bilder, skalerer dem ned i nettleseren og laster dem opp (demo: små data-URL-er). */
function UploadButton({ label, multiple, onUploaded, onError, disabled }: { label: string; multiple?: boolean; onUploaded: (urls: string[]) => void; onError: (e: string | null) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { locale } = useAppT();
  const t = guidebookText[locale];
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple={multiple}
        hidden
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          onError(null);
          const urls: string[] = [];
          for (const f of files) {
            const r = await uploadSiteImage(f, "photo");
            if (r.ok) urls.push(r.url);
            else onError(t.plus.uploadFailed);
          }
          setBusy(false);
          if (urls.length) onUploaded(urls);
        }}
      />
      <Button size="sm" onClick={() => ref.current?.click()} disabled={busy || disabled}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : multiple ? <ImagePlus className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
        {busy ? t.plus.uploading : label}
      </Button>
    </>
  );
}

function SectionImages({ s, ro, onChange }: { s: GuideSection; ro: boolean; onChange: (s: GuideSection) => void }) {
  const { locale } = useAppT();
  const t = guidebookText[locale];
  const [error, setError] = useState<string | null>(null);
  const images = s.images ?? [];
  return (
    <div>
      {images.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {images.map((src, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-20 w-28 rounded-lg object-cover ring-1 ring-sand-200" />
              {!ro && (
                <button
                  type="button"
                  aria-label={t.plus.removeImage}
                  title={t.plus.removeImage}
                  onClick={() => onChange({ ...s, images: images.filter((_, j) => j !== i) })}
                  className="absolute -right-1.5 -top-1.5 cursor-pointer rounded-full bg-white p-0.5 text-rose-600 shadow ring-1 ring-sand-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {!ro && (
        <div className="flex items-center gap-2">
          <UploadButton label={t.plus.addImages} multiple disabled={images.length >= 8} onUploaded={(urls) => onChange({ ...s, images: [...images, ...urls].slice(0, 8) })} onError={setError} />
          <span className="text-[11px] text-muted">{t.plus.maxImages}</span>
        </div>
      )}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

function TranslationsCard(props: {
  propertyId: string;
  original: string;
  guide: GuidebookInput;
  translations: GuideTranslations;
  dirty: boolean;
  ro: boolean;
  onChange: (t: GuideTranslations) => void;
  onError: (e: string | null) => void;
}) {
  const { locale } = useAppT();
  const t = guidebookText[locale];
  const langs = GUEST_LANGS.filter((l) => l !== props.original);
  const [picked, setPicked] = useState<string[]>(() => langs.filter((l) => !props.translations[l] || isStale(props.translations[l], props.guide)));
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-fjord-900">
        <Languages className="h-4 w-4 text-fjord-600" />
        {t.plus.translateTitle}
      </p>
      <p className="mt-1 text-xs text-muted">{t.plus.translateSubtitle}</p>
      <ul className="mt-3 space-y-1.5">
        <li className="flex items-center gap-2 text-sm">
          <span className="w-4" />
          <span className="flex-1">{GUEST_LANG_NAMES[props.original as keyof typeof GUEST_LANG_NAMES] ?? props.original}</span>
          <Badge tone="fjord">{t.plus.original}</Badge>
        </li>
        {langs.map((l) => {
          const tr = props.translations[l];
          const stale = tr && isStale(tr, props.guide);
          return (
            <li key={l} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-fjord-600"
                disabled={props.ro || pending}
                checked={picked.includes(l)}
                onChange={(e) => setPicked((x) => (e.target.checked ? [...x, l] : x.filter((y) => y !== l)))}
                aria-label={GUEST_LANG_NAMES[l]}
              />
              <span className="flex-1">{GUEST_LANG_NAMES[l]}</span>
              {!tr ? <Badge>{t.plus.notTranslated}</Badge> : stale ? <Badge tone="amber">{t.plus.outdated}</Badge> : <Badge tone="green">{t.plus.upToDate}</Badge>}
              {tr && !props.ro && (
                <button
                  type="button"
                  className="cursor-pointer text-[11px] text-muted underline hover:text-rose-600"
                  onClick={() =>
                    start(async () => {
                      const r = await removeTranslationAction(props.propertyId, l);
                      if (!r.ok) return props.onError(r.error);
                      const next = { ...props.translations };
                      delete next[l];
                      props.onChange(next);
                    })
                  }
                >
                  {t.plus.remove}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!props.ro && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={pending || props.dirty || picked.length === 0}
            onClick={() =>
              start(async () => {
                props.onError(null);
                setDone(null);
                const r = await translateGuideAction(props.propertyId, picked);
                if (!r.ok) return props.onError(r.error);
                props.onChange(r.data.translations);
                setPicked((x) => x.filter((l) => !r.data.done.includes(l)));
                setDone(t.plus.translateDone(r.data.done.length));
              })
            }
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Languages className="h-3.5 w-3.5" />}
            {pending ? t.plus.translating : t.plus.translateButton}
          </Button>
          {done && <span className="text-xs text-emerald-700">{done}</span>}
          {props.dirty && <span className="text-[11px] text-muted">{t.plus.unsaved}</span>}
        </div>
      )}
    </Card>
  );
}

function QrCard({ url, printHref }: { url: string; printHref: string }) {
  const { locale } = useAppT();
  const t = guidebookText[locale];
  const [png, setPng] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: "M", color: { dark: "#0b2e30", light: "#ffffff" } })
      .then(setPng)
      .catch(() => setPng(null));
  }, [url]);
  return (
    <Card className="flex gap-4 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {png ? <img src={png} alt={t.plus.qrTitle} className="h-28 w-28 shrink-0 rounded-lg ring-1 ring-sand-200" /> : <div className="h-28 w-28 shrink-0 rounded-lg bg-sand-100" />}
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold text-fjord-900">
          <QrCode className="h-4 w-4 text-fjord-600" />
          {t.plus.qrTitle}
        </p>
        <p className="mt-1 text-xs text-muted">{t.plus.qrSubtitle}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {png && (
            <a href={png} download="gjesteguide-qr.png">
              <Button size="sm">{t.plus.qrDownload}</Button>
            </a>
          )}
          <a href={printHref} target="_blank" rel="noreferrer">
            <Button size="sm">
              <Printer className="h-3.5 w-3.5" />
              {t.plus.qrPrint}
            </Button>
          </a>
        </div>
      </div>
    </Card>
  );
}
