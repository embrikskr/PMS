"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, Eye, EyeOff, Loader2, Plus, RefreshCw, Smartphone, Trash2, X } from "lucide-react";
import { Badge, Button, Card, CardHeader } from "@/components/app/ui";
import { GuideView } from "@/components/guide/GuideView";
import { sectionId } from "@/lib/guidebook/defaults";
import { SECTION_META, type GuideItem, type GuidebookInput, type GuideSection, type SectionKind } from "@/lib/guidebook/types";
import { regenerateLinkAction, saveGuidebookAction } from "../actions";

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
}) {
  const router = useRouter();
  const [g, setG] = useState<GuidebookInput>(props.initial);
  const [token, setToken] = useState(props.shareToken);
  const [dirty, setDirty] = useState(props.isNew);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const [mobilePreview, setMobilePreview] = useState(false);
  const ro = props.readOnly;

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
      setSaved("Lagret");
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
    />
  );

  return (
    <div className="pb-24">
      <Link href="/app/guidebok" className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" />
        Gjesteguide
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-fjord-900 sm:text-[28px]">{props.propertyName}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            {g.published ? <Badge tone="green">Publisert</Badge> : <Badge tone="amber">Ikke publisert</Badge>}
            {props.viewCount > 0 && <span>{props.viewCount} visninger</span>}
            {props.isNew && !token && <span>Forslag fylt ut fra eiendommen. Se over og lagre.</span>}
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
              Forhåndsvis
            </Button>
            <Button onClick={() => save()} disabled={pending || !dirty}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Lagre
            </Button>
            <Button variant="primary" onClick={() => save(!g.published)} disabled={pending}>
              {g.published ? "Avpubliser" : "Lagre og publiser"}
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
                <p className="text-xs font-medium text-muted">Lenke til gjestene</p>
                <p className="truncate font-mono text-sm">{fullUrl}</p>
                {!g.published && <p className="text-[11px] text-sol-600">Lenken virker først når guiden er publisert.</p>}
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
                {copied ? "Kopiert" : "Kopier"}
              </Button>
              {g.published && (
                <a href={url} target="_blank" rel="noreferrer">
                  <Button size="sm">
                    <Eye className="h-3.5 w-3.5" />
                    Åpne
                  </Button>
                </a>
              )}
              {!ro && g.id && (
                <Button
                  size="sm"
                  variant="ghost"
                  title="Lag ny lenke. Den gamle slutter å virke."
                  onClick={() =>
                    start(async () => {
                      if (!window.confirm("Lage ny lenke? Gamle lenker som er sendt til gjester slutter å virke.")) return;
                      const r = await regenerateLinkAction(g.id!);
                      if (r.ok) setToken(r.data.shareToken);
                      else setError(r.error);
                    })
                  }
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Ny lenke
                </Button>
              )}
            </Card>
          )}

          <Card>
            <CardHeader title="Forside" />
            <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <span className={label}>Tittel</span>
                <input className={input} value={g.title} disabled={ro} onChange={(e) => set({ title: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <span className={label}>Ingress</span>
                <textarea rows={2} className="w-full rounded-lg bg-white p-2.5 text-sm ring-1 ring-sand-300" value={g.intro} disabled={ro} onChange={(e) => set({ intro: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <span className={label}>Forsidebilde (URL)</span>
                <input className={input} value={g.coverImageUrl ?? ""} disabled={ro} placeholder="https://…" onChange={(e) => set({ coverImageUrl: e.target.value })} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Fakta øverst i guiden" subtitle="Det gjestene trenger oftest, ett trykk unna" />
            <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
              <Field l="Adresse" v={g.facts.address} on={(v) => setFacts({ address: v })} ro={ro} wide />
              <Field l="Wi-Fi-navn" v={g.facts.wifiName} on={(v) => setFacts({ wifiName: v })} ro={ro} />
              <Field l="Wi-Fi-passord" v={g.facts.wifiPassword} on={(v) => setFacts({ wifiPassword: v })} ro={ro} />
              <Field l="Innsjekk fra" v={g.facts.checkInTime} on={(v) => setFacts({ checkInTime: v })} ro={ro} />
              <Field l="Utsjekk innen" v={g.facts.checkOutTime} on={(v) => setFacts({ checkOutTime: v })} ro={ro} />
              <Field l="Vertens navn" v={g.facts.hostName} on={(v) => setFacts({ hostName: v })} ro={ro} />
              <Field l="Vertens telefon" v={g.facts.hostPhone} on={(v) => setFacts({ hostPhone: v })} ro={ro} />
              <Field l="Kartlenke (valgfri)" v={g.facts.mapUrl} on={(v) => setFacts({ mapUrl: v })} ro={ro} wide />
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
                  <Button key={k} size="sm" onClick={() => set({ sections: [...g.sections, { id: sectionId(), kind: k, title: SECTION_META[k].label, body: "", items: k === "tips" ? [] : undefined }] })}>
                    <Plus className="h-3.5 w-3.5" />
                    {SECTION_META[k].label}
                  </Button>
                ))}
            </div>
          )}
        </div>

        <div className="hidden xl:block">
          <div className="sticky top-20">
            <p className="mb-2 text-xs font-medium text-muted">Slik ser gjesten den</p>
            <div className="h-[760px] overflow-y-auto rounded-[2rem] border-[10px] border-fjord-950 bg-sand-50 shadow-xl">{preview}</div>
          </div>
        </div>
      </div>

      {mobilePreview && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-sand-50 xl:hidden">
          <button onClick={() => setMobilePreview(false)} className="fixed right-4 top-4 z-10 cursor-pointer rounded-full bg-white p-2 shadow ring-1 ring-sand-200" aria-label="Lukk forhåndsvisning">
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
  const setItem = (i: number, it: GuideItem | null) => onChange({ ...s, items: it ? (s.items ?? []).map((x, j) => (j === i ? it : x)) : (s.items ?? []).filter((_, j) => j !== i) });
  return (
    <Card className={s.hidden ? "opacity-60" : ""}>
      <div className="flex items-center gap-2 border-b border-sand-100 px-5 py-2.5">
        <Badge tone="fjord">{SECTION_META[s.kind].label}</Badge>
        {s.hidden && <Badge>Skjult</Badge>}
        {!ro && (
          <div className="ml-auto flex items-center gap-0.5 text-muted">
            <IconBtn label="Flytt opp" disabled={first} onClick={() => onMove(-1)}>
              <ArrowUp className="h-3.5 w-3.5" />
            </IconBtn>
            <IconBtn label="Flytt ned" disabled={last} onClick={() => onMove(1)}>
              <ArrowDown className="h-3.5 w-3.5" />
            </IconBtn>
            <IconBtn label={s.hidden ? "Vis" : "Skjul"} onClick={() => onChange({ ...s, hidden: !s.hidden })}>
              {s.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </IconBtn>
            <IconBtn label="Slett seksjon" onClick={() => onChange(null)} danger>
              <Trash2 className="h-3.5 w-3.5" />
            </IconBtn>
          </div>
        )}
      </div>
      <div className="space-y-3 p-5">
        <input className={`${input} font-semibold`} value={s.title} disabled={ro} onChange={(e) => onChange({ ...s, title: e.target.value })} />
        <textarea rows={Math.min(10, Math.max(3, s.body.split("\n").length + 1))} className="w-full rounded-lg bg-white p-3 text-sm leading-relaxed ring-1 ring-sand-300" value={s.body} disabled={ro} onChange={(e) => onChange({ ...s, body: e.target.value })} />
        {(s.kind === "tips" || (s.items && s.items.length > 0)) && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted">Steder</p>
            {(s.items ?? []).map((it, i) => (
              <div key={i} className="grid gap-2 rounded-md bg-sand-50 p-3 ring-1 ring-sand-200 sm:grid-cols-[1fr_140px_auto]">
                <input className={input} placeholder="Navn" value={it.name} disabled={ro} onChange={(e) => setItem(i, { ...it, name: e.target.value })} />
                <input className={input} placeholder="Kategori" value={it.category ?? ""} disabled={ro} onChange={(e) => setItem(i, { ...it, category: e.target.value })} />
                {!ro && (
                  <IconBtn label="Fjern sted" onClick={() => setItem(i, null)} danger>
                    <X className="h-4 w-4" />
                  </IconBtn>
                )}
                <input className={`${input} sm:col-span-2`} placeholder="Beskrivelse" value={it.description ?? ""} disabled={ro} onChange={(e) => setItem(i, { ...it, description: e.target.value })} />
                <input className={`${input} sm:col-span-2`} placeholder="Lenke (valgfri, ellers Google Maps)" value={it.url ?? ""} disabled={ro} onChange={(e) => setItem(i, { ...it, url: e.target.value })} />
              </div>
            ))}
            {!ro && (
              <Button size="sm" variant="ghost" onClick={() => onChange({ ...s, items: [...(s.items ?? []), { name: "", category: "" }] })}>
                <Plus className="h-3.5 w-3.5" />
                Legg til sted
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
