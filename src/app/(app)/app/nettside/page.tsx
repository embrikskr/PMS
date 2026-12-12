"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Globe,
  ImagePlus,
  Laptop,
  Loader2,
  Smartphone,
  Sparkles,
  Upload,
} from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo, Tabs, Toggle } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { useData } from "@/lib/app/store";
import { img } from "@/lib/app/data";
import { askAi } from "@/lib/app/ai-client";
import { locales, localeNames, type Locale } from "@/i18n/config";
import { siteBuilderText } from "@/i18n/messages/app/site";
import {
  CNAME_TARGET,
  COLOR_PRESETS,
  SITES_DOMAIN,
  TEMPLATES,
  normalizeDomain,
  readWebsiteSettings,
  type SiteConfig,
  type TemplateId,
} from "@/lib/site/config";
import { checkSiteDomain, publishSite, saveSiteDraft } from "./actions";

type Tab = "design" | "content" | "units" | "pages" | "domain";
const PREVIEW_COOKIE = "fj_site_preview";
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function WebsiteBuilderPage() {
  const { org, properties } = useData();
  const { locale } = useAppT();
  const t = siteBuilderText[locale];
  const initial = useMemo(() => readWebsiteSettings(org.settings, org, properties[0]?.images[0] ?? ""), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [cfg, setCfg] = useState<SiteConfig>(initial.draft);
  const [published, setPublished] = useState<SiteConfig | null>(initial.published);
  const [tab, setTab] = useState<Tab>("design");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const first = useRef(true);
  const sitePath = `/s/${org.slug}`;
  const [ready, setReady] = useState(false);

  const set = useCallback(<K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => setCfg((c) => ({ ...c, [key]: value })), []);

  // Forhåndsvisningen viser utkastet (bare for deg, via en informasjonskapsel på /s/<slug>).
  useEffect(() => {
    document.cookie = `${PREVIEW_COOKIE}=${org.slug}; path=${sitePath}; samesite=lax`;
    setReady(true);
  }, [org.slug, sitePath]);

  // Lagre utkastet automatisk og oppdater forhåndsvisningen.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSave("saving");
    const id = setTimeout(async () => {
      const r = await saveSiteDraft(cfg);
      setSave(r.ok ? "saved" : "error");
      if (r.ok) frame.current?.contentWindow?.postMessage("fj-site-refresh", window.location.origin);
    }, 600);
    return () => clearTimeout(id);
  }, [cfg]);

  async function publish() {
    setPublishing(true);
    const r = await publishSite(cfg);
    setPublishing(false);
    if (r.ok) {
      setPublished(r.data.published);
      setNotice(t.publishedOk);
      setTimeout(() => setNotice(null), 4000);
    } else setNotice(t.error);
  }

  const dirty = !published || !same(cfg, published);
  const status = !published ? <Badge tone="amber">{t.notPublished}</Badge> : dirty ? <Badge tone="amber">{t.unpublishedChanges}</Badge> : <Badge tone="green"><Check className="h-3 w-3" />{t.upToDate}</Badge>;

  return (
    <div>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        actions={
          <>
            <span className="hidden items-center gap-2 text-xs text-muted sm:flex">
              {save === "saving" ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />{t.saving}</> : save === "saved" ? t.saved : save === "error" ? <span className="text-rose-600">{t.error}</span> : null}
            </span>
            {status}
            <a href={sitePath} target="_blank" rel="noreferrer"><Button><ExternalLink className="h-4 w-4" />{t.open}</Button></a>
            <Button variant="primary" onClick={publish} disabled={publishing || !dirty}>
              {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              {publishing ? t.publishing : t.publish}
            </Button>
          </>
        }
      />
      {notice && <div className="mb-4 rounded-xl bg-fjord-50 px-4 py-2.5 text-sm text-fjord-800 ring-1 ring-fjord-200">{notice}</div>}

      <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
        <Card className="self-start">
          <div className="border-b border-sand-200 p-3">
            <Tabs
              value={tab}
              onChange={setTab}
              className="flex w-full [&>button]:flex-1 [&>button]:justify-center"
              tabs={(Object.keys(t.tabs) as Tab[]).map((id) => ({ id, label: t.tabs[id] }))}
            />
          </div>
          <div className="max-h-[calc(100vh-230px)] space-y-6 overflow-y-auto p-5">
            {tab === "design" && <DesignPanel cfg={cfg} set={set} setCfg={setCfg} t={t} />}
            {tab === "content" && <ContentPanel cfg={cfg} set={set} setCfg={setCfg} t={t} properties={properties} org={org} />}
            {tab === "units" && <UnitsPanel cfg={cfg} set={set} t={t} properties={properties} />}
            {tab === "pages" && <PagesPanel cfg={cfg} set={set} t={t} properties={properties} />}
            {tab === "domain" && <DomainPanel cfg={cfg} set={set} t={t} slug={org.slug} />}
            <p className="border-t border-sand-200 pt-4 text-xs text-muted">{t.payNote}</p>
          </div>
        </Card>

        <Preview src={ready ? sitePath : "about:blank"} device={device} setDevice={setDevice} frame={frame} t={t} address={`${cfg.customDomain || `${org.slug}.${SITES_DOMAIN}`}`} />
      </div>
    </div>
  );
}

type T = (typeof siteBuilderText)["nb"];
type Setter = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => void;
type Prop = ReturnType<typeof useData>["properties"][number];

const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-fjord-400";
const area = "mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-fjord-400";

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

/** Liten skisse av malen i valgte farger. */
function TemplateSketch({ id, primary, accent }: { id: TemplateId; primary: string; accent: string }) {
  const dark = id === "kveld";
  return (
    <div className={clsx("relative h-24 overflow-hidden rounded-lg ring-1 ring-sand-200", dark ? "bg-[#14120f]" : id === "studio" ? "bg-white" : "bg-[#f7f4ee]")}>
      <div className={clsx("flex h-3 items-center justify-between px-1.5", dark ? "bg-[#1e1b17]" : "bg-white/80")}>
        <span className="h-1 w-6 rounded-sm" style={{ background: dark ? "#f2ece1" : primary }} />
        <span className="h-1.5 w-4 rounded-sm" style={{ background: primary }} />
      </div>
      {id === "fjord" && (
        <div className="relative h-14 bg-[linear-gradient(160deg,#7aa6a1,#2f5752)] px-1.5 pt-5">
          <span className="block h-1.5 w-14 rounded-sm bg-white" />
          <span className="mt-1 block h-1 w-10 rounded-sm bg-white/70" />
          <span className="absolute inset-x-1.5 bottom-1 h-2.5 rounded-sm bg-white" />
        </div>
      )}
      {id === "studio" && (
        <div className="grid h-14 grid-cols-2 gap-1.5 px-1.5 pt-2">
          <div className="pt-1">
            <span className="block h-1.5 w-full rounded-sm" style={{ background: "#15171a" }} />
            <span className="mt-1 block h-1.5 w-3/4 rounded-sm" style={{ background: "#15171a" }} />
            <span className="mt-1.5 block h-1 w-2/3 rounded-sm bg-sand-300" />
          </div>
          <div className="rounded-sm bg-[linear-gradient(160deg,#c9b9a0,#7d6a52)]" />
        </div>
      )}
      {id === "kveld" && (
        <div className="flex h-14 flex-col items-center justify-center bg-[linear-gradient(160deg,#3a342c,#1a1714)]">
          <span className="h-px w-4" style={{ background: accent }} />
          <span className="mt-1 h-1.5 w-14 rounded-sm bg-[#f2ece1]" />
          <span className="mt-1 h-1 w-10 rounded-sm bg-white/50" />
        </div>
      )}
      <div className="flex gap-1 px-1.5 pt-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className={clsx("h-4 flex-1", id === "fjord" ? "rounded-sm" : "", dark ? "bg-[#2f2a24]" : "bg-sand-200")} />
        ))}
      </div>
    </div>
  );
}

function DesignPanel({ cfg, set, setCfg, t }: { cfg: SiteConfig; set: Setter; setCfg: React.Dispatch<React.SetStateAction<SiteConfig>>; t: T }) {
  const [logoError, setLogoError] = useState<string | null>(null);
  function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 250_000) return setLogoError(t.logoTooBig);
    setLogoError(null);
    const reader = new FileReader();
    reader.onload = () => set("logo", String(reader.result));
    reader.readAsDataURL(file);
  }
  return (
    <>
      <Section title={t.template}>
        <div className="grid grid-cols-3 gap-2">
          {TEMPLATES.map((tpl) => {
            const on = cfg.template === tpl.id;
            return (
              <button
                key={tpl.id}
                onClick={() => setCfg((c) => ({ ...c, template: tpl.id, font: tpl.font, ...(c.template !== tpl.id ? { primary: tpl.primary, accent: tpl.accent } : {}) }))}
                className={clsx("cursor-pointer rounded-xl p-1.5 text-left ring-2 transition", on ? "ring-fjord-500" : "ring-transparent hover:ring-sand-300")}
              >
                <TemplateSketch id={tpl.id} primary={on ? cfg.primary : tpl.primary} accent={on ? cfg.accent : tpl.accent} />
                <p className="mt-1.5 text-xs font-semibold">{t.templates[tpl.id].name}</p>
                <p className="text-[11px] leading-tight text-muted">{t.templates[tpl.id].text}</p>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={t.colors}>
        <div className="flex flex-wrap gap-2">
          {COLOR_PRESETS.map((p) => {
            const on = p.primary === cfg.primary && p.accent === cfg.accent;
            return (
              <button
                key={p.primary + p.accent}
                onClick={() => setCfg((c) => ({ ...c, ...p }))}
                aria-label={`${p.primary} ${p.accent}`}
                className={clsx("flex h-9 w-9 cursor-pointer overflow-hidden rounded-full ring-2 ring-offset-2", on ? "ring-fjord-500" : "ring-transparent")}
              >
                <span className="h-full w-1/2" style={{ background: p.primary }} />
                <span className="h-full w-1/2" style={{ background: p.accent }} />
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(["primary", "accent"] as const).map((k) => (
            <label key={k} className="flex items-center gap-2 rounded-xl px-2 py-1.5 ring-1 ring-sand-300">
              <input type="color" value={cfg[k]} onChange={(e) => set(k, e.target.value)} className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0" />
              <span className="text-xs">
                <span className="block font-medium">{t[k]}</span>
                <span className="font-mono text-muted">{cfg[k]}</span>
              </span>
            </label>
          ))}
        </div>
      </Section>

      <Section title={t.font}>
        <div className="grid grid-cols-2 gap-2">
          {(["serif", "sans"] as const).map((f) => (
            <button
              key={f}
              onClick={() => set("font", f)}
              className={clsx("cursor-pointer rounded-xl px-3 py-2.5 text-left ring-1", cfg.font === f ? "bg-fjord-50 ring-fjord-400" : "ring-sand-300 hover:bg-sand-50")}
            >
              <span className={clsx("block text-lg", f === "serif" ? "font-display" : "font-sans font-bold")}>Aa</span>
              <span className="text-xs text-muted">{f === "serif" ? t.serif : t.sans}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title={t.logo}>
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-24 items-center justify-center rounded-xl bg-sand-50 ring-1 ring-sand-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {cfg.logo ? <img src={cfg.logo} alt="" className="max-h-10 max-w-20 object-contain" /> : <ImagePlus className="h-5 w-5 text-muted" />}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-medium ring-1 ring-sand-300 hover:bg-sand-100">
              <Upload className="h-3.5 w-3.5" />{t.uploadLogo}
              <input type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" className="hidden" onChange={onLogo} />
            </label>
            {cfg.logo && <button onClick={() => set("logo", "")} className="cursor-pointer text-left text-xs text-muted hover:text-ink">{t.remove}</button>}
          </div>
        </div>
        <p className={clsx("mt-2 text-xs", logoError ? "text-rose-600" : "text-muted")}>{logoError ?? t.logoHint}</p>
      </Section>

      <Field label={t.siteName}>
        <input value={cfg.name} onChange={(e) => set("name", e.target.value)} className={input} maxLength={60} />
      </Field>
    </>
  );
}

function ImagePicker({ value, onChange, properties, t }: { value: string; onChange: (v: string) => void; properties: Prop[]; t: T }) {
  const all = [...new Set(properties.flatMap((p) => p.images))].slice(0, 15);
  const [url, setUrl] = useState(/^https:/.test(value) ? value : "");
  return (
    <div>
      <div className="mt-1 grid grid-cols-5 gap-1.5">
        {all.map((id) => (
          <button key={id} onClick={() => onChange(id)} className={clsx("cursor-pointer overflow-hidden rounded-lg ring-2", value === id ? "ring-fjord-500" : "ring-transparent")}>
            <Photo src={img(id, 200)} alt="" className="aspect-square w-full" />
          </button>
        ))}
      </div>
      <input
        value={url}
        placeholder={t.pasteUrl}
        onChange={(e) => {
          setUrl(e.target.value);
          if (/^https:\/\/\S+\.\S+/.test(e.target.value)) onChange(e.target.value.trim());
        }}
        className={clsx(input, "mt-2")}
      />
    </div>
  );
}

function ContentPanel({
  cfg,
  set,
  setCfg,
  t,
  properties,
  org,
}: {
  cfg: SiteConfig;
  set: Setter;
  setCfg: React.Dispatch<React.SetStateAction<SiteConfig>>;
  t: T;
  properties: Prop[];
  org: { name: string };
}) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function writeWithLos() {
    setBusy(true);
    setDone(false);
    const shown = properties.filter((p) => p.status === "aktiv" && (!cfg.units || cfg.units.includes(p.id)));
    const r = await askAi("website", {
      business: { name: cfg.name || org.name },
      units: shown.map((p) => ({ name: p.name, type: p.type, city: p.city, region: p.region, maxGuests: p.maxGuests, bedrooms: p.bedrooms, amenities: p.amenities.slice(0, 8), description: p.description.slice(0, 400) })),
      notes: notes || null,
      language: cfg.language,
    });
    const d = (r.data ?? {}) as Partial<Pick<SiteConfig, "heroTitle" | "heroSubtitle" | "highlights" | "aboutText" | "seoDescription">>;
    setCfg((c) => ({
      ...c,
      heroTitle: d.heroTitle || c.heroTitle,
      heroSubtitle: d.heroSubtitle || r.text || c.heroSubtitle,
      highlights: d.highlights?.length ? d.highlights.slice(0, 3) : c.highlights,
      aboutText: d.aboutText || c.aboutText,
      seoDescription: d.seoDescription || c.seoDescription,
    }));
    setBusy(false);
    setDone(true);
  }
  return (
    <>
      <div className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
        <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-fjord-600" />{t.writeWithLos}</p>
        <Field label={t.losNotes}>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.losNotesPh} rows={2} className={area} maxLength={600} />
        </Field>
        <Button variant="ai" size="sm" className="mt-2" onClick={writeWithLos} disabled={busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {busy ? t.losWorking : t.writeWithLos}
        </Button>
        {done && <p className="mt-2 text-xs text-fjord-700">{t.losDone}</p>}
      </div>
      <Field label={t.heroTitle}>
        <input value={cfg.heroTitle} onChange={(e) => set("heroTitle", e.target.value)} className={input} maxLength={90} />
      </Field>
      <Field label={t.heroSubtitle}>
        <textarea value={cfg.heroSubtitle} onChange={(e) => set("heroSubtitle", e.target.value)} rows={3} className={area} maxLength={240} />
      </Field>
      <div>
        <span className="text-xs font-medium text-muted">{t.heroImage}</span>
        <ImagePicker value={cfg.heroImage} onChange={(v) => set("heroImage", v)} properties={properties} t={t} />
      </div>
      <div>
        <span className="text-xs font-medium text-muted">{t.highlights}</span>
        {[0, 1, 2].map((i) => (
          <input
            key={i}
            value={cfg.highlights[i] ?? ""}
            onChange={(e) => {
              const h = [...cfg.highlights];
              h[i] = e.target.value;
              set("highlights", h);
            }}
            className={input}
            maxLength={60}
          />
        ))}
      </div>
    </>
  );
}

function UnitsPanel({ cfg, set, t, properties }: { cfg: SiteConfig; set: Setter; t: T; properties: Prop[] }) {
  const active = properties.filter((p) => p.status === "aktiv");
  const all = cfg.units === null;
  const chosen = cfg.units ?? active.map((p) => p.id);
  const ordered = [...chosen.map((id) => active.find((p) => p.id === id)).filter((p): p is Prop => !!p), ...active.filter((p) => !chosen.includes(p.id))];
  function toggle(id: string) {
    set("units", chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  }
  function move(id: string, dir: -1 | 1) {
    const list = [...chosen];
    const i = list.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set("units", list);
  }
  return (
    <Section title={t.unitsTitle}>
      <div className="flex items-center justify-between rounded-xl bg-sand-50 px-3 py-2.5 ring-1 ring-sand-200">
        <span className="text-sm">{t.unitsAll}</span>
        <Toggle on={all} onChange={(v) => set("units", v ? null : active.map((p) => p.id))} label={t.unitsAll} />
      </div>
      <p className="mt-1.5 text-xs text-muted">{t.unitsHint}</p>
      <ul className="mt-3 space-y-1.5">
        {ordered.map((p) => {
          const on = chosen.includes(p.id);
          return (
            <li key={p.id} className={clsx("flex items-center gap-3 rounded-xl p-1.5 ring-1", on ? "ring-sand-300" : "opacity-55 ring-sand-200")}>
              <input type="checkbox" checked={on} disabled={all} onChange={() => toggle(p.id)} className="ml-1 h-4 w-4 accent-fjord-600" aria-label={p.name} />
              <Photo src={img(p.images[0], 160)} alt="" className="h-10 w-14 rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.name}</span>
                <span className="block text-xs text-muted">{p.city}</span>
              </span>
              {!all && on && (
                <span className="flex">
                  <button onClick={() => move(p.id, -1)} className="cursor-pointer rounded p-1 text-muted hover:bg-sand-100" aria-label={t.moveUp}><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button onClick={() => move(p.id, 1)} className="cursor-pointer rounded p-1 text-muted hover:bg-sand-100" aria-label={t.moveDown}><ArrowDown className="h-3.5 w-3.5" /></button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function PagesPanel({ cfg, set, t, properties }: { cfg: SiteConfig; set: Setter; t: T; properties: Prop[] }) {
  return (
    <>
      <Section title={t.about} action={<Toggle on={cfg.showAbout} onChange={(v) => set("showAbout", v)} label={t.showAbout} />}>
        {cfg.showAbout && (
          <div className="space-y-3">
            <Field label={t.aboutTitle}><input value={cfg.aboutTitle} onChange={(e) => set("aboutTitle", e.target.value)} className={input} maxLength={60} /></Field>
            <Field label={t.aboutText}><textarea value={cfg.aboutText} onChange={(e) => set("aboutText", e.target.value)} rows={6} className={area} maxLength={3000} /></Field>
            <div>
              <span className="text-xs font-medium text-muted">{t.aboutImage}</span>
              <ImagePicker value={cfg.aboutImage} onChange={(v) => set("aboutImage", v)} properties={properties} t={t} />
            </div>
          </div>
        )}
      </Section>
      <Section title={t.contact} action={<Toggle on={cfg.showContact} onChange={(v) => set("showContact", v)} label={t.showContact} />}>
        <div className="space-y-3">
          <Field label={t.email}><input type="email" value={cfg.email} onChange={(e) => set("email", e.target.value)} className={input} /></Field>
          <Field label={t.phone}><input value={cfg.phone} onChange={(e) => set("phone", e.target.value)} className={input} /></Field>
          <Field label={t.address}><textarea value={cfg.address} onChange={(e) => set("address", e.target.value)} rows={2} className={area} /></Field>
        </div>
      </Section>
      <Field label={t.language}>
        <select value={cfg.language} onChange={(e) => set("language", e.target.value as Locale)} className={input}>
          {locales.map((l) => <option key={l} value={l}>{localeNames[l]}</option>)}
        </select>
      </Field>
      <Section title={t.seo}>
        <div className="space-y-3">
          <Field label={t.seoTitle}><input value={cfg.seoTitle} placeholder={cfg.name} onChange={(e) => set("seoTitle", e.target.value)} className={input} maxLength={70} /></Field>
          <Field label={t.seoDescription}><textarea value={cfg.seoDescription} placeholder={cfg.heroSubtitle} onChange={(e) => set("seoDescription", e.target.value)} rows={3} className={area} maxLength={170} /></Field>
        </div>
      </Section>
    </>
  );
}

function DomainPanel({ cfg, set, t, slug }: { cfg: SiteConfig; set: Setter; t: T; slug: string }) {
  const sub = `${slug}.${SITES_DOMAIN}`;
  const [copied, setCopied] = useState(false);
  const [raw, setRaw] = useState(cfg.customDomain);
  const [check, setCheck] = useState<{ status: "ok" | "wrong" | "missing"; found: string[] } | null>(null);
  const [checking, setChecking] = useState(false);
  const domain = normalizeDomain(raw);
  const host = domain.split(".").length > 2 ? domain.split(".")[0] : "@";
  async function runCheck() {
    setChecking(true);
    const r = await checkSiteDomain(domain);
    setChecking(false);
    setCheck(r.ok ? r.data : null);
  }
  return (
    <>
      <Section title={t.subdomain}>
        <div className="flex items-center gap-2 rounded-xl bg-sand-50 px-3 py-2.5 ring-1 ring-sand-200">
          <Globe className="h-4 w-4 text-fjord-600" />
          <span className="flex-1 truncate font-mono text-sm">{sub}</span>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(`https://${sub}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="flex cursor-pointer items-center gap-1 text-xs text-muted hover:text-ink"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? t.copied : t.copy}
          </button>
        </div>
        <p className="mt-1.5 text-xs text-muted">{t.subdomainHint}</p>
      </Section>

      <Section title={t.customDomain}>
        <input
          value={raw}
          placeholder="book.dittnavn.no"
          onChange={(e) => {
            setRaw(e.target.value);
            setCheck(null);
            const d = normalizeDomain(e.target.value);
            if (d || !e.target.value.trim()) set("customDomain", d);
          }}
          className={input}
        />
        <p className="mt-1.5 text-xs text-muted">{t.customDomainHint}</p>
      </Section>

      {domain && (
        <div className="rounded-2xl bg-sand-50 p-4 text-sm ring-1 ring-sand-200">
          <p className="font-semibold">{t.dnsTitle}</p>
          <ol className="mt-2 list-decimal space-y-2 pl-4 text-xs text-muted">
            <li>{t.dnsStep1}</li>
            <li>
              {t.dnsStep2}
              <table className="mt-2 w-full overflow-hidden rounded-lg bg-white text-left font-mono text-[11px] text-ink ring-1 ring-sand-200">
                <thead className="bg-sand-100 font-sans text-muted">
                  <tr><th className="px-2 py-1">{t.type}</th><th className="px-2 py-1">{t.name}</th><th className="px-2 py-1">{t.value}</th></tr>
                </thead>
                <tbody>
                  {host === "@" ? (
                    <tr><td className="px-2 py-1.5">A</td><td className="px-2 py-1.5">@</td><td className="px-2 py-1.5">76.76.21.21</td></tr>
                  ) : (
                    <tr><td className="px-2 py-1.5">CNAME</td><td className="px-2 py-1.5">{host}</td><td className="px-2 py-1.5 break-all">{CNAME_TARGET}</td></tr>
                  )}
                </tbody>
              </table>
              {host !== "@" && <p className="mt-1.5">{t.dnsRoot} <span className="font-mono">76.76.21.21</span>.</p>}
            </li>
            <li>{t.dnsStep3}</li>
          </ol>
          <div className="mt-3 flex items-center gap-3">
            <Button size="sm" onClick={runCheck} disabled={checking}>
              {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {checking ? t.checking : t.check}
            </Button>
            {check && (
              <span className={clsx("text-xs", check.status === "ok" ? "text-emerald-700" : "text-sol-600")}>
                {check.status === "ok" ? t.dnsOk : check.status === "wrong" ? t.dnsWrong(check.found.join(", ")) : t.dnsMissing}
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Preview({
  src,
  device,
  setDevice,
  frame,
  t,
  address,
}: {
  src: string;
  device: "desktop" | "mobile";
  setDevice: (d: "desktop" | "mobile") => void;
  frame: React.RefObject<HTMLIFrameElement | null>;
  t: T;
  address: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 700 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const DESKTOP = 1280;
  const scale = device === "desktop" ? Math.min(1, size.w / DESKTOP) : 1;

  return (
    <Card className="flex flex-col overflow-hidden xl:sticky xl:top-4 xl:h-[calc(100vh-150px)]">
      <div className="flex items-center gap-3 border-b border-sand-200 bg-sand-50 px-4 py-2">
        <span className="flex-1 truncate rounded-lg bg-white px-3 py-1 text-xs text-muted ring-1 ring-sand-200">{address}</span>
        <Tabs
          value={device}
          onChange={setDevice}
          tabs={[
            { id: "desktop", label: <><Laptop className="h-3.5 w-3.5" />{t.desktop}</> },
            { id: "mobile", label: <><Smartphone className="h-3.5 w-3.5" />{t.mobile}</> },
          ]}
        />
      </div>
      <div ref={box} className="relative h-[70vh] flex-1 overflow-hidden bg-sand-100 xl:h-auto">
        {device === "desktop" ? (
          <iframe
            ref={frame}
            src={src}
            title="preview"
            className="absolute top-0 left-0 origin-top-left border-0 bg-white"
            style={{ width: DESKTOP, height: size.h / scale, transform: `scale(${scale})` }}
          />
        ) : (
          <div className="flex h-full justify-center overflow-hidden py-4">
            <iframe ref={frame} src={src} title="preview" className="h-full w-[390px] rounded-[28px] border-[6px] border-ink bg-white shadow-xl" />
          </div>
        )}
      </div>
    </Card>
  );
}
