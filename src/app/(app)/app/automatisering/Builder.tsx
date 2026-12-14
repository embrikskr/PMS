"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, CheckCircle2, Eye, Loader2, Plus, Sparkles, Trash2, X, XCircle, Zap, Filter, PlayCircle, Info } from "lucide-react";
import { Badge, Button, Card, CardHeader, Toggle } from "@/components/app/ui";
import { CONDITION_FIELDS } from "@/lib/automations/conditions";
import { describeTrigger } from "@/lib/automations/schedule";
import type { MessageTemplate } from "@/lib/automations/store";
import type { Action, AutomationInput, AutomationRun, Condition, ConditionField, Trigger } from "@/lib/automations/types";
import { renderTemplate, usedVariables, VARIABLES } from "@/lib/automations/variables";
import { deleteAutomationAction, previewAutomationAction, saveAutomationAction, type PreviewMatch } from "./actions";
import { DRAFT_KEY } from "./AutomationsView";
import { actionIcon, TRIGGER_OPTIONS, useAuto } from "./shared";

const CHANNELS = [
  ["airbnb", "Airbnb"],
  ["booking", "Booking.com"],
  ["vrbo", "Vrbo"],
  ["expedia", "Expedia"],
  ["google", "Google"],
] as const;
/** Gjestespråk som kan velges i betingelser. Navnene ligger i tekstfilen. */
const LANGUAGE_CODES = ["nb", "sv", "da", "fi", "en", "de", "fr", "nl"] as const;

const input = "h-9 rounded-lg bg-white px-2.5 text-sm ring-1 ring-sand-300 focus:outline-none focus:ring-2 focus:ring-fjord-400";
const label = "mb-1 block text-xs font-medium text-muted";

/** Eksempelgjest for live forhåndsvisning av tekst mens man skriver. */
const SAMPLE = {
  guest: { id: "x", firstName: "Ingrid", lastName: "Solberg", email: "ingrid@example.com", phone: "+47 912 34 567", language: "nb", stays: 1 },
  property: {
    id: "x",
    name: "Fjord View Cabin",
    address: "Fjordvegen 12, Balestrand",
    timezone: "Europe/Oslo",
    checkInTime: "16:00",
    checkOutTime: "11:00",
    wifiName: "Fjord Cabin",
    wifiPassword: "sogn2026",
    doorCode: "4721",
    accessInstructions: "Nøkkelboks til venstre for døra.",
    parkingInfo: "Gratis parkering ved hytta.",
    guidebookUrl: "https://northyhost.com/guide/demo-fjordhytta",
  },
  booking: {
    id: "x",
    code: "FJ7K2QX",
    propertyId: "x",
    channel: "airbnb" as const,
    status: "confirmed" as const,
    checkIn: "2026-12-18",
    checkOut: "2026-12-20",
    nights: 2,
    adults: 3,
    children: 1,
    total: 8400,
    paid: 6000,
    currency: "NOK",
    bookedAt: "2026-11-02T10:00:00Z",
  },
  hostName: "Embrik",
  orgName: "Northyhost Utleie",
};

export function Builder(props: {
  initial: AutomationInput;
  properties: { id: string; name: string }[];
  templates: MessageTemplate[];
  runs?: AutomationRun[];
  isNew?: boolean;
  readOnly?: boolean;
  fromText?: "ai" | "regler" | null;
  stats?: { runCount: number; lastRunAt: string | null };
}) {
  const router = useRouter();
  const [a, setA] = useState<AutomationInput>(props.initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [previewing, startPreview] = useTransition();
  const [preview, setPreview] = useState<{ total: number; matches: PreviewMatch[] } | null>(null);
  const { t, locale, describeAction, fmtDateTime } = useAuto();
  const b = t.builder;

  useEffect(() => {
    if (!props.fromText) return;
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) {
      try {
        setA(JSON.parse(raw));
      } catch {
        /* ignorer */
      }
      sessionStorage.removeItem(DRAFT_KEY);
    }
  }, [props.fromText]);

  const set = (patch: Partial<AutomationInput>) => {
    setA((x) => ({ ...x, ...patch }));
    setPreview(null);
  };
  const setTrigger = (t: Trigger) => set({ trigger: t });
  const setCondition = (i: number, c: Condition | null) => set({ conditions: c ? a.conditions.map((x, j) => (j === i ? c : x)) : a.conditions.filter((_, j) => j !== i) });
  const setAction = (i: number, act: Action | null) => set({ actions: act ? a.actions.map((x, j) => (j === i ? act : x)) : a.actions.filter((_, j) => j !== i) });

  const save = () =>
    startSave(async () => {
      setError(null);
      const r = await saveAutomationAction(a);
      if (!r.ok) return setError(r.error);
      router.push("/app/automatisering");
      router.refresh();
    });

  const runPreview = () =>
    startPreview(async () => {
      setError(null);
      const r = await previewAutomationAction(a);
      if (!r.ok) return setError(r.error);
      setPreview(r.data);
    });

  const ro = !!props.readOnly;

  return (
    <div className="pb-24">
      <Link href="/app/automatisering" className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" />
        {b.back}
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          value={a.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder={b.namePh}
          disabled={ro}
          className="min-w-0 flex-1 bg-transparent font-display text-2xl font-semibold text-fjord-900 placeholder:text-sand-300 focus:outline-none sm:text-[28px]"
        />
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted">{a.enabled ? b.active : b.off}</span>
          <Toggle on={a.enabled} onChange={ro ? undefined : (v) => set({ enabled: v })} label={b.active} />
        </div>
      </div>

      {props.fromText && (
        <div className="mb-4 flex items-start gap-2 rounded-xl bg-violet-50 p-3 text-sm text-violet-900 ring-1 ring-violet-200">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{b.fromText(props.fromText === "ai")}</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {/* NÅR */}
          <Step n={1} title={b.when} icon={<Zap className="h-4 w-4" />} summary={describeTrigger(a.trigger, locale)}>
            <TriggerEditor trigger={a.trigger} onChange={setTrigger} disabled={ro} />
            <div className="mt-4">
              <span className={label}>{b.appliesTo}</span>
              <PropertyPicker value={a.propertyIds ?? null} options={props.properties} onChange={(v) => set({ propertyIds: v })} disabled={ro} />
            </div>
          </Step>

          {/* HVIS */}
          <Step n={2} title={b.ifStep} icon={<Filter className="h-4 w-4" />} summary={a.conditions.length ? b.conditions(a.conditions.length) : b.always}>
            {a.conditions.length === 0 && <p className="text-sm text-muted">{b.noConditions}</p>}
            <div className="space-y-2">
              {a.conditions.map((c, i) => (
                <ConditionRow key={i} c={c} properties={props.properties} onChange={(x) => setCondition(i, x)} disabled={ro} />
              ))}
            </div>
            {!ro && (
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => set({ conditions: [...a.conditions, { field: "channel", op: "in", value: [] }] })}>
                <Plus className="h-3.5 w-3.5" />
                {b.addCondition}
              </Button>
            )}
          </Step>

          {/* GJØR */}
          <Step n={3} title={b.doStep} icon={<PlayCircle className="h-4 w-4" />} summary={a.actions.map(describeAction).join(" · ")}>
            <div className="space-y-3">
              {a.actions.map((act, i) => (
                <ActionEditor key={i} action={act} templates={props.templates} onChange={(x) => setAction(i, x)} disabled={ro} canRemove={a.actions.length > 1} />
              ))}
            </div>
            {!ro && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => set({ actions: [...a.actions, { type: "send_message", medium: "channel", body: `${t.greeting}\n\n`, aiPersonalize: true }] })}>
                  {actionIcon({ type: "send_message", medium: "channel" }, "h-3.5 w-3.5")}
                  {b.addMessage}
                </Button>
                <Button size="sm" onClick={() => set({ actions: [...a.actions, { type: "create_task", taskType: "cleaning", title: b.defaultTaskTitle, assignee: "property_cleaner", dueRelativeTo: "check_out", dueOffsetHours: 3, priority: "normal", checklist: [] }] })}>
                  {actionIcon({ type: "create_task" }, "h-3.5 w-3.5")}
                  {b.addTask}
                </Button>
                <Button size="sm" onClick={() => set({ actions: [...a.actions, { type: "notify", to: "owner", via: "app", message: "" }] })}>
                  {actionIcon({ type: "notify" }, "h-3.5 w-3.5")}
                  {b.addNotify}
                </Button>
                <Button size="sm" onClick={() => set({ actions: [...a.actions, { type: "add_tag", target: "guest", tag: "" }] })}>
                  {actionIcon({ type: "add_tag" }, "h-3.5 w-3.5")}
                  {b.addTag}
                </Button>
              </div>
            )}
          </Step>
        </div>

        {/* Sidekolonne */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="p-5">
            <p className="text-sm font-semibold">{b.summary}</p>
            <ol className="mt-3 space-y-2 text-sm">
              <li className="flex gap-2">
                <Badge tone="blue">{b.when}</Badge>
                <span>{describeTrigger(a.trigger, locale)}</span>
              </li>
              {a.conditions.length > 0 && (
                <li className="flex gap-2">
                  <Badge>{b.ifStep}</Badge>
                  <span>{b.conditionsMet(a.conditions.length)}</span>
                </li>
              )}
              <li className="flex gap-2">
                <Badge tone="fjord">{b.doStep}</Badge>
                <span>{a.actions.map(describeAction).join(", ")}</span>
              </li>
            </ol>
            {props.stats && (
              <p className="mt-3 text-xs text-muted">
                {b.runStats(props.stats.runCount, props.stats.lastRunAt ? fmtDateTime(props.stats.lastRunAt) : null)}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <Button onClick={runPreview} disabled={previewing}>
                {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                {b.preview}
              </Button>
              {!ro && (
                <Button variant="primary" onClick={save} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {props.isNew ? b.saveNew : b.saveChanges}
                </Button>
              )}
              {error && <p className="text-xs text-rose-600">{error}</p>}
            </div>
          </Card>

          {preview && <PreviewCard preview={preview} trigger={a.trigger} />}

          {props.runs && props.runs.length > 0 && (
            <Card>
              <CardHeader title={b.lastRuns} />
              <ul className="divide-y divide-sand-100">
                {props.runs.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex items-start gap-2 px-5 py-2.5 text-xs">
                    {r.status === "success" ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600" /> : r.status === "failed" ? <XCircle className="mt-0.5 h-3.5 w-3.5 text-rose-600" /> : <Info className="mt-0.5 h-3.5 w-3.5 text-muted" />}
                    <div className="min-w-0">
                      <p className="text-ink/80">{fmtDateTime(r.dueAt)}</p>
                      {r.reason && <p className="text-muted">{r.reason}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {!props.isNew && !ro && a.id && (
            <button
              className="flex cursor-pointer items-center gap-1.5 text-xs text-muted hover:text-rose-600"
              onClick={() =>
                startSave(async () => {
                  if (!window.confirm(b.confirmRemove)) return;
                  const r = await deleteAutomationAction(a.id!);
                  if (!r.ok) return setError(r.error);
                  router.push("/app/automatisering");
                  router.refresh();
                })
              }
            >
              <Trash2 className="h-3.5 w-3.5" />
              {b.remove}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, icon, summary, children }: { n: number; title: string; icon: React.ReactNode; summary: string; children: React.ReactNode }) {
  return (
    <Card>
      <div className="flex items-center gap-3 border-b border-sand-100 px-5 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-fjord-800 text-xs font-semibold text-white">{n}</span>
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          {icon}
          {title}
        </span>
        <span className="ml-auto truncate text-xs text-muted">{summary}</span>
      </div>
      <div className="p-5">{children}</div>
    </Card>
  );
}

function TriggerEditor({ trigger, onChange, disabled }: { trigger: Trigger; onChange: (t: Trigger) => void; disabled?: boolean }) {
  const timeBased = trigger.type === "check_in" || trigger.type === "check_out";
  const off = trigger.offsetDays ?? 0;
  const dir = off < 0 ? "før" : off > 0 ? "etter" : "samme";
  const { t } = useAuto();
  const b = t.builder;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <span className={label}>{b.triggerLabel}</span>
        <select
          className={input}
          value={trigger.type}
          disabled={disabled}
          onChange={(e) => {
            const type = e.target.value as Trigger["type"];
            onChange(type === "check_in" || type === "check_out" ? { type, offsetDays: type === "check_in" ? -1 : 0, at: type === "check_in" ? "18:00" : null } : { type });
          }}
        >
          {(["time", "event"] as const).map((g) => (
            <optgroup key={g} label={g === "time" ? t.trigger.groupTime : t.trigger.groupEvent}>
              {TRIGGER_OPTIONS.filter((o) => o.group === g).map((o) => (
                <option key={o.value} value={o.value}>
                  {t.trigger.labels[o.value]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      {timeBased ? (
        <>
          <div>
            <span className={label}>{b.day}</span>
            <div className="flex gap-1.5">
              {dir !== "samme" && (
                <input
                  type="number"
                  min={1}
                  max={365}
                  className={`${input} w-16`}
                  value={Math.abs(off)}
                  disabled={disabled}
                  onChange={(e) => onChange({ ...trigger, offsetDays: (dir === "før" ? -1 : 1) * Math.max(1, Number(e.target.value) || 1) })}
                />
              )}
              <select
                className={input}
                value={dir}
                disabled={disabled}
                onChange={(e) => {
                  const d = e.target.value;
                  const n = Math.max(1, Math.abs(off) || 1);
                  onChange({ ...trigger, offsetDays: d === "samme" ? 0 : d === "før" ? -n : n });
                }}
              >
                <option value="før">{b.daysBefore}</option>
                <option value="samme">{b.sameDay}</option>
                <option value="etter">{b.daysAfter}</option>
              </select>
            </div>
          </div>
          <div>
            <span className={label}>{b.time}</span>
            <div className="flex items-center gap-1.5">
              <input type="time" className={input} value={trigger.at ?? ""} disabled={disabled} onChange={(e) => onChange({ ...trigger, at: e.target.value || null })} />
              {trigger.at && !disabled && (
                <button className="cursor-pointer text-muted hover:text-ink" onClick={() => onChange({ ...trigger, at: null })} aria-label={b.useDefaultTime}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {!trigger.at && <p className="mt-1 text-[11px] text-muted">{b.emptyTime(trigger.type === "check_in")}</p>}
          </div>
        </>
      ) : (
        <div>
          <span className={label}>{b.wait}</span>
          <select className={input} value={trigger.delayMinutes ?? 0} disabled={disabled} onChange={(e) => onChange({ ...trigger, delayMinutes: Number(e.target.value) })}>
            <option value={0}>{b.delays.now}</option>
            <option value={5}>{b.delays.m5}</option>
            <option value={30}>{b.delays.m30}</option>
            <option value={60}>{b.delays.h1}</option>
            <option value={180}>{b.delays.h3}</option>
            <option value={1440}>{b.delays.d1}</option>
            <option value={4320}>{b.delays.d3}</option>
          </select>
        </div>
      )}
    </div>
  );
}

function Chips<T extends string>({ options, value, onChange, disabled }: { options: readonly (readonly [T, string])[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(([id, name]) => {
        const on = value.includes(id);
        return (
          <button
            key={id}
            type="button"
            disabled={disabled}
            onClick={() => onChange(on ? value.filter((x) => x !== id) : [...value, id])}
            className={`rounded-full px-2.5 py-1 text-xs ring-1 enabled:cursor-pointer ${on ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white text-ink/80 ring-sand-300 hover:bg-sand-100"}`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

function PropertyPicker({ value, options, onChange, disabled }: { value: string[] | null; options: { id: string; name: string }[]; onChange: (v: string[] | null) => void; disabled?: boolean }) {
  const all = !value || value.length === 0;
  const { t } = useAuto();
  return (
    <div className="flex flex-wrap gap-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(null)}
        className={`rounded-full px-2.5 py-1 text-xs ring-1 enabled:cursor-pointer ${all ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white ring-sand-300"}`}
      >
        {t.builder.allProperties}
      </button>
      {options.map((p) => {
        const on = !all && value!.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            onClick={() => {
              const cur = all ? [] : value!;
              const next = on ? cur.filter((x) => x !== p.id) : [...cur, p.id];
              onChange(next.length ? next : null);
            }}
            className={`rounded-full px-2.5 py-1 text-xs ring-1 enabled:cursor-pointer ${on ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white text-ink/80 ring-sand-300 hover:bg-sand-100"}`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}

function ConditionRow({ c, properties, onChange, disabled }: { c: Condition; properties: { id: string; name: string }[]; onChange: (c: Condition | null) => void; disabled?: boolean }) {
  const def = CONDITION_FIELDS.find((f) => f.field === c.field)!;
  const list = Array.isArray(c.value) ? c.value : typeof c.value === "string" && c.value ? c.value.split(",").map((s) => s.trim()) : [];
  const { t, currency } = useAuto();
  const fieldLabel = (f: ConditionField) => {
    const l = t.fields[f];
    return typeof l === "function" ? l(currency) : l;
  };
  const hint = (t.fieldHints as Partial<Record<ConditionField, string>>)[c.field];
  return (
    <div className="flex flex-wrap items-start gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
      <select
        className={input}
        value={c.field}
        disabled={disabled}
        onChange={(e) => {
          const f = CONDITION_FIELDS.find((x) => x.field === (e.target.value as ConditionField))!;
          onChange({ field: f.field, op: f.ops[0], value: f.kind === "number" ? 1 : f.kind === "bool" ? null : f.kind === "text" ? "" : [] });
        }}
      >
        {CONDITION_FIELDS.map((f) => (
          <option key={f.field} value={f.field}>
            {fieldLabel(f.field)}
          </option>
        ))}
      </select>
      <select className={input} value={c.op} disabled={disabled} onChange={(e) => onChange({ ...c, op: e.target.value as Condition["op"] })}>
        {def.ops.map((op) => (
          <option key={op} value={op}>
            {t.ops[op]}
          </option>
        ))}
      </select>
      <div className="min-w-[160px] flex-1">
        {def.kind === "channel" && <Chips options={[...CHANNELS, ["direct", t.channelDirect] as const]} value={list} onChange={(v) => onChange({ ...c, value: v })} disabled={disabled} />}
        {def.kind === "language" && <Chips options={LANGUAGE_CODES.map((code) => [code, t.languages[code]] as const)} value={list} onChange={(v) => onChange({ ...c, value: v })} disabled={disabled} />}
        {def.kind === "task_type" && <Chips options={Object.entries(t.taskKinds) as [string, string][]} value={list} onChange={(v) => onChange({ ...c, value: v })} disabled={disabled} />}
        {def.kind === "property" && <Chips options={properties.map((p) => [p.id, p.name] as const)} value={list} onChange={(v) => onChange({ ...c, value: v })} disabled={disabled} />}
        {def.kind === "number" && <input type="number" className={`${input} w-28`} value={Number(c.value ?? 0)} disabled={disabled} onChange={(e) => onChange({ ...c, value: Number(e.target.value) })} />}
        {def.kind === "text" && (
          <input className={`${input} w-full`} value={String(c.value ?? "")} disabled={disabled} placeholder={hint} onChange={(e) => onChange({ ...c, value: e.target.value })} />
        )}
        {hint && def.kind !== "text" && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
      </div>
      {!disabled && (
        <button className="cursor-pointer rounded p-1.5 text-muted hover:bg-white hover:text-rose-600" onClick={() => onChange(null)} aria-label={t.builder.removeCondition}>
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function VariableBar({ onInsert }: { onInsert: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const common = ["guest.first_name", "booking.check_in", "booking.check_in_time", "property.name", "property.guidebook_url", "property.wifi_password"];
  const { t } = useAuto();
  const varLabels = t.vars as Record<string, string>;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-[11px] text-muted">{t.builder.insert}</span>
      {(open ? VARIABLES.map((v) => v.key) : common).map((k) => (
        <button key={k} type="button" onClick={() => onInsert(k)} className="cursor-pointer rounded-md bg-sand-100 px-1.5 py-0.5 text-[11px] text-ink/80 ring-1 ring-sand-200 hover:bg-fjord-50">
          {varLabels[k] ?? VARIABLES.find((v) => v.key === k)?.label}
        </button>
      ))}
      <button type="button" onClick={() => setOpen(!open)} className="cursor-pointer px-1 text-[11px] font-medium text-fjord-600 hover:underline">
        {open ? t.builder.fewer : t.builder.more}
      </button>
    </div>
  );
}

function TemplateText({ value, onChange, disabled, rows = 6 }: { value: string; onChange: (v: string) => void; disabled?: boolean; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const insert = (key: string) => {
    const el = ref.current;
    const token = `{{${key}}}`;
    if (!el) return onChange(value + token);
    const s = el.selectionStart ?? value.length;
    const e = el.selectionEnd ?? value.length;
    onChange(value.slice(0, s) + token + value.slice(e));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + token.length, s + token.length);
    });
  };
  const unknown = usedVariables(value).filter((k) => !VARIABLES.some((v) => v.key === k));
  const { t } = useAuto();
  return (
    <div>
      <textarea ref={ref} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} disabled={disabled} className="w-full rounded-lg bg-white p-3 text-sm leading-relaxed ring-1 ring-sand-300 focus:outline-none focus:ring-2 focus:ring-fjord-400" />
      {!disabled && <VariableBar onInsert={insert} />}
      {unknown.length > 0 && <p className="mt-1 text-xs text-rose-600">{t.builder.unknownVariable(unknown.map((k) => `{{${k}}}`).join(", "))}</p>}
    </div>
  );
}

function ActionEditor({ action, templates, onChange, disabled, canRemove }: { action: Action; templates: MessageTemplate[]; onChange: (a: Action | null) => void; disabled?: boolean; canRemove: boolean }) {
  const { t } = useAuto();
  const b = t.builder;
  return (
    <div className="rounded-xl ring-1 ring-sand-200">
      <div className="flex items-center gap-2 border-b border-sand-100 bg-sand-50 px-4 py-2 text-sm font-medium">
        <span className="text-fjord-600">{actionIcon(action)}</span>
        {action.type === "send_message" ? b.headMessage : action.type === "create_task" ? b.headTask : action.type === "notify" ? b.headNotify : b.headTag}
        {!disabled && canRemove && (
          <button className="ml-auto cursor-pointer rounded p-1 text-muted hover:text-rose-600" onClick={() => onChange(null)} aria-label={b.removeAction}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="space-y-3 p-4">
        {action.type === "send_message" && <MessageEditor action={action} templates={templates} onChange={onChange} disabled={disabled} />}
        {action.type === "create_task" && (
          <>
            <div className="flex flex-wrap gap-3">
              <div>
                <span className={label}>{b.type}</span>
                <select className={input} value={action.taskType} disabled={disabled} onChange={(e) => onChange({ ...action, taskType: e.target.value as typeof action.taskType })}>
                  {Object.entries(t.taskKinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-[200px] flex-1">
                <span className={label}>{b.taskTitle}</span>
                <input className={`${input} w-full`} value={action.title} disabled={disabled} onChange={(e) => onChange({ ...action, title: e.target.value })} />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <div>
                <span className={label}>{b.assignee}</span>
                <select
                  className={input}
                  value={action.assignee === "property_cleaner" || action.assignee === "property_owner" || !action.assignee ? action.assignee ?? "" : "__custom"}
                  disabled={disabled}
                  onChange={(e) => onChange({ ...action, assignee: e.target.value === "__custom" ? "" : e.target.value || null })}
                >
                  <option value="property_cleaner">{b.assigneeCleaner}</option>
                  <option value="property_owner">{b.assigneeOwner}</option>
                  <option value="">{b.assigneeNone}</option>
                  <option value="__custom">{b.assigneeCustom}</option>
                </select>
              </div>
              {action.assignee !== null && action.assignee !== undefined && !["property_cleaner", "property_owner"].includes(action.assignee) && (
                <div>
                  <span className={label}>{b.name}</span>
                  <input className={input} value={action.assignee} disabled={disabled} placeholder={b.namePersonPh} onChange={(e) => onChange({ ...action, assignee: e.target.value })} />
                </div>
              )}
              <div>
                <span className={label}>{b.due}</span>
                <div className="flex gap-1.5">
                  <input type="number" className={`${input} w-20`} value={action.dueOffsetHours ?? 0} disabled={disabled} onChange={(e) => onChange({ ...action, dueOffsetHours: Number(e.target.value) })} />
                  <select className={input} value={action.dueRelativeTo} disabled={disabled} onChange={(e) => onChange({ ...action, dueRelativeTo: e.target.value as typeof action.dueRelativeTo })}>
                    <option value="check_out">{b.hoursAfterCheckOut}</option>
                    <option value="check_in">{b.hoursAfterCheckIn}</option>
                    <option value="trigger">{b.hoursAfterTrigger}</option>
                  </select>
                </div>
              </div>
              <div>
                <span className={label}>{b.priority}</span>
                <select className={input} value={action.priority ?? "normal"} disabled={disabled} onChange={(e) => onChange({ ...action, priority: e.target.value as typeof action.priority })}>
                  <option value="low">{b.priorities.low}</option>
                  <option value="normal">{b.priorities.normal}</option>
                  <option value="high">{b.priorities.high}</option>
                  <option value="urgent">{b.priorities.urgent}</option>
                </select>
              </div>
            </div>
            <div>
              <span className={label}>{b.checklist}</span>
              <textarea
                rows={4}
                className="w-full rounded-lg bg-white p-3 text-sm ring-1 ring-sand-300"
                value={(action.checklist ?? []).join("\n")}
                disabled={disabled}
                onChange={(e) => onChange({ ...action, checklist: e.target.value.split("\n") })}
                onBlur={(e) => onChange({ ...action, checklist: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
              />
            </div>
          </>
        )}
        {action.type === "notify" && (
          <>
            <div className="flex flex-wrap gap-3">
              <div>
                <span className={label}>{b.to}</span>
                <select className={input} value={action.to} disabled={disabled} onChange={(e) => onChange({ ...action, to: e.target.value })}>
                  {Object.entries(t.recipients).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.charAt(0).toUpperCase() + v.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className={label}>{b.how}</span>
                <select className={input} value={action.via} disabled={disabled} onChange={(e) => onChange({ ...action, via: e.target.value as typeof action.via })}>
                  <option value="app">{b.inApp}</option>
                  <option value="sms">{b.sms}</option>
                  <option value="email">{b.email}</option>
                </select>
              </div>
            </div>
            <TemplateText value={action.message} onChange={(v) => onChange({ ...action, message: v })} disabled={disabled} rows={2} />
          </>
        )}
        {action.type === "add_tag" && (
          <div className="flex flex-wrap gap-3">
            <div>
              <span className={label}>{b.what}</span>
              <select className={input} value={action.target} disabled={disabled} onChange={(e) => onChange({ ...action, target: e.target.value as "guest" | "booking" })}>
                <option value="guest">{b.theGuest}</option>
                <option value="booking">{b.theBooking}</option>
              </select>
            </div>
            <div>
              <span className={label}>{b.tag}</span>
              <input className={input} value={action.tag} disabled={disabled} placeholder={b.tagPh} onChange={(e) => onChange({ ...action, tag: e.target.value })} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MessageEditor({ action, templates, onChange, disabled }: { action: Extract<Action, { type: "send_message" }>; templates: MessageTemplate[]; onChange: (a: Action) => void; disabled?: boolean }) {
  const [showPreview, setShowPreview] = useState(false);
  const rendered = renderTemplate(action.body, SAMPLE);
  const { t } = useAuto();
  const b = t.builder;
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div>
          <span className={label}>{b.send}</span>
          <select className={input} value={action.medium} disabled={disabled} onChange={(e) => onChange({ ...action, medium: e.target.value as typeof action.medium })}>
            <option value="channel">{b.inChannelThread}</option>
            <option value="email">{b.email}</option>
            <option value="sms">{b.sms}</option>
          </select>
        </div>
        {templates.length > 0 && !disabled && (
          <div>
            <span className={label}>{b.startFromTemplate}</span>
            <select
              className={input}
              value=""
              onChange={(e) => {
                const t = templates.find((x) => x.id === e.target.value);
                if (t) onChange({ ...action, body: t.body, subject: t.subject ?? action.subject, templateId: t.id });
              }}
            >
              <option value="">{b.chooseTemplate}</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {action.medium === "email" && (
        <div>
          <span className={label}>{b.subject}</span>
          <input className={`${input} w-full`} value={action.subject ?? ""} disabled={disabled} onChange={(e) => onChange({ ...action, subject: e.target.value })} />
        </div>
      )}
      <div>
        <div className="mb-1 flex items-center">
          <span className={label}>{b.text}</span>
          <button type="button" onClick={() => setShowPreview(!showPreview)} className="mb-1 ml-auto cursor-pointer text-[11px] font-medium text-fjord-600 hover:underline">
            {showPreview ? b.edit : b.seeAsGuest}
          </button>
        </div>
        {showPreview ? (
          <div className="whitespace-pre-line rounded-lg bg-fjord-50 p-3 text-sm text-ink ring-1 ring-fjord-100">{rendered.text}</div>
        ) : (
          <TemplateText value={action.body} onChange={(v) => onChange({ ...action, body: v })} disabled={disabled} />
        )}
        {action.medium === "sms" && <p className="mt-1 text-[11px] text-muted">{b.smsLength(rendered.text.length, Math.max(1, Math.ceil(rendered.text.length / 153)))}</p>}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <Toggle on={!!action.aiPersonalize} onChange={disabled ? undefined : (v) => onChange({ ...action, aiPersonalize: v })} label={b.aiToggle} />
          <span>
            {b.aiText} <span className="text-xs text-muted">{b.aiHint}</span>
          </span>
        </label>
        <label className="flex items-center gap-2">
          <Toggle on={!!action.requireApproval} onChange={disabled ? undefined : (v) => onChange({ ...action, requireApproval: v })} label={b.approvalToggle} />
          <span>{b.approvalText}</span>
        </label>
      </div>
    </>
  );
}

function PreviewCard({ preview, trigger }: { preview: { total: number; matches: PreviewMatch[] }; trigger: Trigger }) {
  const timeBased = trigger.type === "check_in" || trigger.type === "check_out";
  const { t, fmtDateTime } = useAuto();
  const b = t.builder;
  return (
    <Card>
      <CardHeader
        title={preview.total ? b.hits(preview.total) : b.noHits}
        subtitle={timeBased ? b.next30 : b.last30}
      />
      {preview.matches.length === 0 ? (
        <p className="px-5 pb-4 text-xs text-muted">{b.noMatch}</p>
      ) : (
        <ul className="divide-y divide-sand-100">
          {preview.matches.map((m, i) => (
            <li key={i} className="px-5 py-3">
              <p className="text-xs font-semibold">
                {fmtDateTime(m.dueAt)} · {m.guestName ?? b.guest}
              </p>
              <p className="text-[11px] text-muted">
                {m.propertyName} {m.bookingCode && `· ${m.bookingCode}`}
              </p>
              {m.results.map((r, j) => (
                <div key={j} className={`mt-1.5 whitespace-pre-line rounded-lg p-2 text-xs ${r.ok ? "bg-sand-50 text-ink/80" : "bg-rose-50 text-rose-700"}`}>
                  {r.detail.length > 400 ? `${r.detail.slice(0, 400)}…` : r.detail}
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
