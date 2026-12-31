"use client";
/**
 * «Hva AI får gjøre»: kunden velger nivå per tema for gjestesvar og for renhold, for alle
 * eiendommer eller med egne valg per eiendom. Alt lagres med en gang.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, Check, Lock, X } from "lucide-react";
import { Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { aiText } from "@/i18n/messages/app/ai";
import { aiLevelsText } from "@/i18n/messages/app/ai-levels";
import { useData } from "@/lib/app/store";
import { allLevels, fromLevels, HOST_TOPIC, matchPreset, presetLevels, PRESETS, TOPICS, type CleaningLevels, type Level, type Topic } from "@/lib/autopilot/topics";
import type { AutopilotSettings } from "@/lib/autopilot/settings";

type Loaded = { org: AutopilotSettings; properties: Record<string, AutopilotSettings>; canEdit: boolean };

function Segments<T extends string>({ value, options, onChange, label, disabled }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-lg bg-sand-100 p-0.5 ring-1 ring-sand-200">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          disabled={disabled}
          onClick={() => value !== o.id && onChange(o.id)}
          className={clsx(
            "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed",
            value === o.id ? (o.id === "auto" ? "bg-fjord-800 text-white" : "bg-white text-ink shadow-sm ring-1 ring-sand-200") : "text-muted hover:text-ink disabled:opacity-60",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, hint, locked, children, extra }: { label: string; hint: string; locked?: boolean; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <li className="px-5 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-medium">{label}{locked && <Lock className="h-3.5 w-3.5 text-muted" aria-hidden />}</p>
          <p className="text-xs text-muted">{hint}</p>
        </div>
        {children}
      </div>
      {extra}
    </li>
  );
}

/** Tallfelt som lagrer når man forlater det, og faller tilbake ved ugyldig verdi. */
function Num({ label, value, min, max, onSave, disabled }: { label: string; value: number; min: number; max: number; onSave: (n: number) => void; disabled?: boolean }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      {label}
      <input
        inputMode="numeric"
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={() => {
          const n = Number(text);
          if (text.trim() === "" || !Number.isInteger(n) || n < min || n > max) return setText(String(value));
          if (n !== value) onSave(n);
        }}
        className="h-8 w-16 rounded-lg bg-white px-2 text-sm text-ink ring-1 ring-sand-300"
      />
    </label>
  );
}

function CopyDialog({ from, onApply, onClose }: { from: string | null; onApply: (ids: string[]) => void; onClose: () => void }) {
  const { properties } = useData();
  const t = aiLevelsText[useAppT().locale];
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const list = properties.filter((p) => p.id !== from && `${p.name} ${p.nickname} ${p.city}`.toLowerCase().includes(q.trim().toLowerCase()));
  const allPicked = list.length > 0 && list.every((p) => picked.has(p.id));
  const toggle = (ids: string[], on: boolean) =>
    setPicked((s) => {
      const n = new Set(s);
      for (const id of ids) if (on) n.add(id); else n.delete(id);
      return n;
    });
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t.copyTitle} className="flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 className="text-[15px] font-semibold">{t.copyTitle}</h2>
          <button onClick={onClose} aria-label={t.cancel} className="rounded-lg p-1.5 text-muted hover:bg-sand-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="px-5 pb-3">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} className="h-9 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300" />
        </div>
        <label className="flex cursor-pointer items-center gap-3 border-y border-sand-200 px-5 py-2 text-sm font-medium">
          <input type="checkbox" checked={allPicked} onChange={(e) => toggle(list.map((p) => p.id), e.target.checked)} />{t.selectAll}
        </label>
        <ul className="min-h-0 flex-1 overflow-y-auto py-1">
          {list.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 px-5 py-2 text-sm hover:bg-sand-50">
                <input type="checkbox" checked={picked.has(p.id)} onChange={(e) => toggle([p.id], e.target.checked)} />
                <span className="truncate">{p.nickname || p.name}</span>
                <span className="ml-auto truncate text-xs text-muted">{p.city}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2 border-t border-sand-200 px-5 py-3">
          <Button onClick={onClose}>{t.cancel}</Button>
          <Button variant="primary" disabled={picked.size === 0} onClick={() => onApply([...picked])}>{t.apply(String(picked.size))}</Button>
        </div>
      </div>
    </div>
  );
}

export default function AiLevelsPage() {
  const { properties } = useData();
  const { locale } = useAppT();
  const t = aiLevelsText[locale];
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [scope, setScope] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [copying, setCopying] = useState(false);
  // Lagringer går i kø, så raske klikk alltid lander i riktig rekkefølge.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);

  const load = useCallback(async () => {
    const r = await fetch("/api/autopilot/settings").catch(() => null);
    if (r?.ok) setData(await r.json());
    else setFailed(true);
  }, []);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (state !== "saved") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  const put = (body: Record<string, unknown>) => {
    pending.current++;
    queue.current = queue.current.then(async () => {
      const res = await fetch("/api/autopilot/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
      pending.current--;
      if (res?.ok) {
        const next = (await res.json()) as Loaded;
        if (pending.current === 0) setData(next);
        setState("saved");
      } else {
        setState("error");
        await load(); // vis det som faktisk gjelder
      }
    });
  };

  if (!data) {
    return (
      <div>
        <PageHeader title={t.title} translated />
        {failed ? <Card className="p-5 text-sm text-rose-700" role="alert">{t.loadFailed}</Card> : <Card className="p-5"><div className="h-3 w-2/3 animate-pulse rounded bg-sand-200" /></Card>}
      </div>
    );
  }

  const own = scope ? data.properties[scope] : undefined;
  const cur = own ?? data.org;
  const levels = allLevels(cur);
  const preset = matchPreset(cur);
  const locked = !data.canEdit;

  const save = (patch: Partial<AutopilotSettings>) => {
    const next = { ...cur, ...patch };
    setData((d) => d && (scope ? { ...d, properties: { ...d.properties, [scope]: next } } : { ...d, org: next }));
    put(scope ? { propertyId: scope, ...patch } : patch);
  };
  const setLevels = (l: Record<Topic, Level>) => save(fromLevels(l));
  const setCleaning = (patch: Partial<CleaningLevels>) => save({ cleaning: { ...cur.cleaning, ...patch } });

  const three = (["off", "draft", "auto"] as const).map((id) => ({ id, label: t.levels[id] }));
  const threeCleaning = (["off", "draft", "auto"] as const).map((id) => ({ id, label: t.cleaningLevels[id] }));
  const sendsItself = Object.values(levels).includes("auto");
  const time = (v?: string | null) => (v ? v.slice(0, 5) : "");
  const field = "h-8 rounded-lg bg-white px-2 text-sm text-ink ring-1 ring-sand-300";

  return (
    <div className="max-w-3xl">
      <Link href="/app/ai" className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-fjord-600 hover:underline"><ArrowLeft className="h-3.5 w-3.5" />Polaris AI</Link>
      <PageHeader
        title={t.title}
        translated
        actions={
          <span role="status" className={clsx("text-xs", state === "error" ? "text-rose-700" : "text-muted")}>
            {state === "saved" && <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" />{t.saved}</span>}
            {state === "error" && t.saveFailed}
          </span>
        }
      />

      {locked && <p className="mb-4 rounded-xl bg-sand-100 px-4 py-2.5 text-sm text-muted">{t.readOnly}</p>}

      <Card className="mb-5 space-y-2 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            {t.scopeLabel}
            <select value={scope ?? ""} onChange={(e) => setScope(e.target.value || null)} className="h-9 max-w-64 rounded-xl bg-white px-3 text-sm font-normal ring-1 ring-sand-300">
              <option value="">{t.scopeAll}</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.nickname || p.name}{data.properties[p.id] ? ` (${t.ownMark})` : ""}</option>)}
            </select>
          </label>
          {!locked && own && scope && (
            <Button
              size="sm"
              onClick={() => {
                setData((d) => {
                  if (!d) return d;
                  const rest = { ...d.properties };
                  delete rest[scope];
                  return { ...d, properties: rest };
                });
                put({ propertyId: scope, inherit: true });
              }}
            >
              {t.useDefault}
            </Button>
          )}
          {!locked && own && properties.length > 1 && <Button size="sm" onClick={() => setCopying(true)}>{t.copy}</Button>}
        </div>
        {scope && <p className="text-xs text-muted">{own ? t.hasOwn : t.usesDefault}</p>}
      </Card>

      <Card className="mb-5">
        <CardHeader title={t.guests} />
        <div className="flex flex-wrap items-center gap-2 px-5 pb-4" role="group" aria-label={t.presetLabel}>
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              disabled={locked}
              aria-pressed={preset === p}
              onClick={() => preset !== p && setLevels(presetLevels(p))}
              className={clsx("cursor-pointer rounded-xl px-3 py-2 text-xs font-medium ring-1 transition disabled:cursor-not-allowed", preset === p ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white text-ink ring-sand-300 hover:bg-sand-50")}
            >
              {t.presets[p]}
            </button>
          ))}
          {!preset && <span className="text-xs text-muted">{t.custom}</span>}
        </div>
        <ul className="divide-y divide-sand-100 border-t border-sand-200">
          {TOPICS.map((topic) => (
            <Row key={topic} label={t.topics[topic].label} hint={t.topics[topic].hint} locked={topic === HOST_TOPIC}>
              <Segments value={levels[topic]} options={topic === HOST_TOPIC ? three.slice(0, 2) : three} label={t.topics[topic].label} disabled={locked} onChange={(v) => setLevels({ ...levels, [topic]: v })} />
            </Row>
          ))}
        </ul>
        {sendsItself && (
          <div className="space-y-3 border-t border-sand-200 px-5 py-4">
            <p className="text-sm font-medium">{t.timing}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Num label={t.delay} value={cur.replyDelayMinutes} min={0} max={240} disabled={locked} onSave={(n) => save({ replyDelayMinutes: n })} />
              <Num label={t.maxPerDay} value={cur.maxAutoRepliesPerDay} min={1} max={50} disabled={locked} onSave={(n) => save({ maxAutoRepliesPerDay: n })} />
              <span className="flex items-center gap-2 text-xs text-muted">
                <label className="flex items-center gap-2">{t.quietFrom}<input type="time" value={time(cur.quietHoursStart)} disabled={locked} onChange={(e) => save({ quietHoursStart: e.target.value || null })} className={field} /></label>
                <label className="flex items-center gap-2">{t.quietTo}<input type="time" value={time(cur.quietHoursEnd)} disabled={locked} onChange={(e) => save({ quietHoursEnd: e.target.value || null })} className={field} /></label>
              </span>
            </div>
            <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted">
              {aiText[locale].semiRules.slice(1, 4).map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title={t.cleaning} />
        <ul className="divide-y divide-sand-100 border-t border-sand-200">
          <Row label={t.questions.label} hint={t.questions.hint}>
            <Segments value={cur.cleaning.questions} options={threeCleaning} label={t.questions.label} disabled={locked} onChange={(v) => setCleaning({ questions: v })} />
          </Row>
          <Row
            label={t.remind.label}
            hint={t.remind.hint}
            extra={cur.cleaning.remind !== "off" && <div className="mt-2"><Num label={t.remindAfter} value={cur.cleaning.remindAfterMinutes} min={0} max={480} disabled={locked} onSave={(n) => setCleaning({ remindAfterMinutes: n })} /></div>}
          >
            <Segments value={cur.cleaning.remind} options={threeCleaning} label={t.remind.label} disabled={locked} onChange={(v) => setCleaning({ remind: v })} />
          </Row>
          <Row
            label={t.late.label}
            hint={t.late.hint}
            extra={cur.cleaning.delay !== "off" && <div className="mt-2"><Num label={t.lateBefore} value={cur.cleaning.delayBeforeMinutes} min={0} max={480} disabled={locked} onSave={(n) => setCleaning({ delayBeforeMinutes: n })} /></div>}
          >
            <Segments value={cur.cleaning.delay} options={[{ id: "off", label: t.levels.off }, { id: "auto", label: t.on }]} label={t.late.label} disabled={locked} onChange={(v) => setCleaning({ delay: v })} />
          </Row>
        </ul>
      </Card>

      {copying && (
        <CopyDialog
          from={scope}
          onClose={() => setCopying(false)}
          onApply={(ids) => {
            setCopying(false);
            put({ propertyIds: ids, ...cur });
          }}
        />
      )}
    </div>
  );
}
