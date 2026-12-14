"use client";
/**
 * Sjekklistemaler (per rom, med «bilde påkrevd») og fast vedlikehold i /app/oppgaver.
 * Data hentes og lagres med server actions i app/(app)/app/oppgaver/actions.ts.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { Camera, CalendarClock, ClipboardList, Pencil, Plus, Trash2, Wrench, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, Empty, Toggle } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { cleaningError, cleaningText } from "@/i18n/messages/app/cleaning";
import { stampLabel } from "@/lib/accounting/format";
import type { TaskType } from "@/lib/app/types";
import { useData } from "@/lib/app/store";
import type { ChecklistTemplate, IntervalUnit } from "@/lib/staff/plans";
import type { MaintenanceRow } from "@/lib/staff/routines";
import { deleteMaintenanceAction, deleteTemplateAction, loadRoutinesAction, runMaintenanceAction, saveMaintenanceAction, saveTemplateAction } from "@/app/(app)/app/oppgaver/actions";

const TASK_TYPES: TaskType[] = ["Vask", "Vedlikehold", "Inspeksjon", "Brøyting", "Påfyll", "Innsjekk", "Annet"];
const input = "h-9 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300";

type Item = { label: string; photo: boolean };
type Room = { name: string; items: Item[] };

const useC = () => cleaningText[useAppT().locale];

export function useRoutines() {
  const [data, setData] = useState<{ templates: ChecklistTemplate[]; maintenance: MaintenanceRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const r = await loadRoutinesAction();
    if (r.ok) {
      setData(r.data);
      setError(null);
    } else setError(r.error);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, reload };
}

function Feedback({ error, notice }: { error: string | null; notice?: string | null }) {
  const c = useC();
  if (error) return <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{cleaningError(c, error)}</p>;
  if (notice) return <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{notice}</p>;
  return null;
}

/** Eiendomsvelger: «Alle eiendommer» eller utvalgte. Tom liste = alle. */
function PropertyPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { properties } = useData();
  const c = useC().templates;
  const all = value.length === 0;
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" onClick={() => onChange([])} className={clsx("rounded-full px-3 py-1 text-xs ring-1", all ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white ring-sand-300")}>{c.allProperties}</button>
      {properties.map((p) => {
        const on = value.includes(p.id);
        return (
          <button key={p.id} type="button" onClick={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])} className={clsx("rounded-full px-3 py-1 text-xs ring-1", on ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white ring-sand-300")}>
            {p.nickname || p.name}
          </button>
        );
      })}
    </div>
  );
}

/** Punktliste med «bilde påkrevd» per punkt. */
function ItemsEditor({ items, onChange }: { items: Item[]; onChange: (items: Item[]) => void }) {
  const c = useC().templates;
  return (
    <div className="space-y-1.5">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-2">
          <input value={it.label} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder={c.itemPh} className={input} />
          <button
            type="button"
            onClick={() => onChange(items.map((x, j) => (j === i ? { ...x, photo: !x.photo } : x)))}
            className={clsx("flex h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs ring-1", it.photo ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white text-muted ring-sand-300")}
            aria-pressed={it.photo}
            title={c.photo}
          >
            <Camera className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{c.photo}</span>
          </button>
          <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={c.removeItem}><X className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, { label: "", photo: false }])} className="flex items-center gap-1 text-xs font-medium text-fjord-700"><Plus className="h-3.5 w-3.5" />{c.addItem}</button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sjekklister
// ---------------------------------------------------------------------------

type TemplateForm = { id?: string; name: string; taskType: TaskType; propertyIds: string[]; rooms: Room[] };

export function ChecklistsPanel() {
  const { data, error: loadError, reload } = useRoutines();
  const { getProperty } = useData();
  const { a } = useAppT();
  const all = useC();
  const c = all.templates;
  const cancel = useCancel();
  const [form, setForm] = useState<TemplateForm | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const blank = (): TemplateForm => ({ name: "", taskType: "Vask", propertyIds: [], rooms: [{ name: "", items: [{ label: "", photo: false }] }] });
  const example = (): TemplateForm => ({ name: c.exampleName, taskType: "Vask", propertyIds: [], rooms: c.exampleRooms.map((r) => ({ name: r.name, items: r.items.map((i) => ({ label: i.label, photo: Boolean(i.photo) })) })) });

  async function save() {
    if (!form) return;
    setBusy(true);
    setError(null);
    const r = await saveTemplateAction(form);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setForm(null);
    setNotice(c.applied(r.data.applied));
    await reload();
  }

  async function remove(id: string) {
    if (!window.confirm(c.confirmDelete)) return;
    const r = await deleteTemplateAction(id);
    if (!r.ok) return setError(r.error);
    await reload();
  }

  return (
    <Card>
      <CardHeader
        title={c.title}
        action={!form && (
          <div className="flex gap-1.5">
            {data && data.templates.length === 0 && <Button size="sm" onClick={() => { setNotice(null); setForm(example()); }}>{c.example}</Button>}
            <Button size="sm" variant="primary" onClick={() => { setNotice(null); setForm(blank()); }}><Plus className="h-3.5 w-3.5" />{c.add}</Button>
          </div>
        )}
      />
      <div className="space-y-4 px-5 pb-5">
        <p className="text-sm text-muted">{c.intro}</p>
        <Feedback error={error ?? loadError} notice={notice} />
        {form && (
          <div className="space-y-4 rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-muted">{c.name}<input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={c.namePh} className={clsx(input, "mt-1")} /></label>
              <label className="block text-xs font-medium text-muted">{c.type}
                <select value={form.taskType} onChange={(e) => setForm({ ...form, taskType: e.target.value as TaskType })} className={clsx(input, "mt-1")}>
                  {TASK_TYPES.map((ty) => <option key={ty} value={ty}>{a.tasks.types[ty] ?? ty}</option>)}
                </select>
              </label>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">{c.properties}</p>
              <PropertyPicker value={form.propertyIds} onChange={(propertyIds) => setForm({ ...form, propertyIds })} />
            </div>
            <div className="space-y-3">
              {form.rooms.map((room, ri) => (
                <div key={ri} className="rounded-xl bg-white p-3 ring-1 ring-sand-200">
                  <div className="mb-2 flex items-center gap-2">
                    <input value={room.name} onChange={(e) => setForm({ ...form, rooms: form.rooms.map((x, j) => (j === ri ? { ...x, name: e.target.value } : x)) })} placeholder={c.roomPh} aria-label={c.room} className={clsx(input, "font-semibold")} />
                    <button type="button" onClick={() => setForm({ ...form, rooms: form.rooms.filter((_, j) => j !== ri) })} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={c.removeRoom}><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <ItemsEditor items={room.items} onChange={(items) => setForm({ ...form, rooms: form.rooms.map((x, j) => (j === ri ? { ...x, items } : x)) })} />
                </div>
              ))}
              <Button size="sm" onClick={() => setForm({ ...form, rooms: [...form.rooms, { name: "", items: [{ label: "", photo: false }] }] })}><Plus className="h-3.5 w-3.5" />{c.addRoom}</Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button onClick={() => { setForm(null); setError(null); }}>{cancel}</Button>
              <Button variant="primary" disabled={busy} onClick={() => void save()}>{busy ? c.saving : c.save}</Button>
            </div>
          </div>
        )}
        {!form && data && data.templates.length === 0 && <Empty icon={<ClipboardList className="h-6 w-6" />} title={c.emptyTitle} text={c.emptyText} />}
        {data && data.templates.length > 0 && (
          <ul className="grid gap-3 md:grid-cols-2">
            {data.templates.map((t) => {
              const items = t.rooms.flatMap((r) => r.items);
              return (
                <li key={t.id} className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{t.name}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Badge tone="fjord">{a.tasks.types[t.taskType] ?? t.taskType}</Badge>
                        <Badge tone={t.propertyIds.length ? "violet" : "neutral"}>{t.propertyIds.length ? t.propertyIds.map((id) => getProperty(id)?.nickname).filter(Boolean).join(", ") || c.onlySome(t.propertyIds.length) : c.allProperties}</Badge>
                      </div>
                    </div>
                    <button onClick={() => { setNotice(null); setForm({ id: t.id, name: t.name, taskType: t.taskType, propertyIds: t.propertyIds, rooms: t.rooms.map((r) => ({ name: r.name, items: r.items.map((i) => ({ ...i })) })) }); }} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={c.edit}><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => void remove(t.id)} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={c.delete}><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <p className="mt-2 text-xs text-muted">{c.summary(t.rooms.length, items.length, items.filter((i) => i.photo).length)}</p>
                  <div className="mt-2 space-y-1.5">
                    {t.rooms.map((r, i) => (
                      <div key={i} className="text-sm">
                        <span className="font-medium">{r.name || "–"}</span>
                        <span className="text-muted"> · {r.items.map((it) => it.label).join(", ")}</span>
                        {r.items.some((it) => it.photo) && <Camera className="ml-1 inline h-3.5 w-3.5 text-fjord-600" aria-label={c.photo} />}
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

function useCancel() {
  const { locale } = useAppT();
  return { nb: "Avbryt", sv: "Avbryt", da: "Annuller", fi: "Peruuta", en: "Cancel" }[locale];
}

// ---------------------------------------------------------------------------
// Fast vedlikehold
// ---------------------------------------------------------------------------

type PlanForm = { id?: string; title: string; taskType: TaskType; propertyIds: string[]; every: number; unit: IntervalUnit; startOn: string; leadDays: number; assignee: string; checklist: Item[]; active: boolean };

export function MaintenancePanel({ people }: { people: string[] }) {
  const { data, error: loadError, reload } = useRoutines();
  const { getProperty, today } = useData();
  const { a } = useAppT();
  const all = useC();
  const c = all.maintenance;
  const cancel = useCancel();
  const [form, setForm] = useState<PlanForm | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inMonth = useMemo(() => {
    const d = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, [today]);

  const blank = (): PlanForm => ({ title: "", taskType: "Vedlikehold", propertyIds: [], every: 1, unit: "år", startOn: inMonth, leadDays: 14, assignee: "", checklist: [], active: true });

  async function save() {
    if (!form) return;
    setBusy("save");
    setError(null);
    const r = await saveMaintenanceAction({ ...form, assignee: form.assignee || undefined });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    setForm(null);
    setNotice(c.created(r.data.created));
    await reload();
  }

  async function act(key: string, fn: () => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>, ok?: (d: unknown) => string) {
    setBusy(key);
    setError(null);
    const r = await fn();
    setBusy(null);
    if (!r.ok) return setError(r.error);
    if (ok) setNotice(ok(r.data));
    await reload();
  }

  const plans = data?.maintenance ?? [];
  const used = new Set(plans.map((p) => p.title.toLowerCase()));
  const presets = c.presets.filter((p) => !used.has(p.title.toLowerCase()));

  return (
    <Card>
      <CardHeader
        title={c.title}
        action={!form && (
          <div className="flex gap-1.5">
            {plans.length > 0 && <Button size="sm" disabled={busy !== null} onClick={() => void act("run", () => runMaintenanceAction(), (n) => c.created(n as number))}><CalendarClock className="h-3.5 w-3.5" />{c.runNow}</Button>}
            <Button size="sm" variant="primary" onClick={() => { setNotice(null); setForm(blank()); }}><Plus className="h-3.5 w-3.5" />{c.add}</Button>
          </div>
        )}
      />
      <div className="space-y-4 px-5 pb-5">
        <p className="text-sm text-muted">{c.intro}</p>
        <Feedback error={error ?? loadError} notice={notice} />
        {form && (
          <div className="space-y-4 rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-muted">{c.name}<input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={c.namePh} className={clsx(input, "mt-1")} /></label>
              <label className="block text-xs font-medium text-muted">{c.type}
                <select value={form.taskType} onChange={(e) => setForm({ ...form, taskType: e.target.value as TaskType })} className={clsx(input, "mt-1")}>
                  {TASK_TYPES.map((ty) => <option key={ty} value={ty}>{a.tasks.types[ty] ?? ty}</option>)}
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="block text-xs font-medium text-muted">{c.every}
                <div className="mt-1 flex gap-1.5">
                  <input type="number" min={1} max={100} value={form.every} onChange={(e) => setForm({ ...form, every: Number(e.target.value) || 1 })} className={clsx(input, "w-16")} />
                  <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as IntervalUnit })} className={input}>
                    {(["uke", "måned", "år"] as IntervalUnit[]).map((u) => <option key={u} value={u}>{c.units[u]}</option>)}
                  </select>
                </div>
              </label>
              <label className="block text-xs font-medium text-muted">{c.next}<input type="date" value={form.startOn} onChange={(e) => setForm({ ...form, startOn: e.target.value })} className={clsx(input, "mt-1")} /></label>
              <label className="block text-xs font-medium text-muted">{c.lead}<input type="number" min={0} max={90} value={form.leadDays} onChange={(e) => setForm({ ...form, leadDays: Number(e.target.value) || 0 })} className={clsx(input, "mt-1")} /></label>
              <label className="block text-xs font-medium text-muted">{c.assignee}
                <select value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className={clsx(input, "mt-1")}>
                  <option value="">{c.unassigned}</option>
                  {people.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">{c.properties}</p>
              <PropertyPicker value={form.propertyIds} onChange={(propertyIds) => setForm({ ...form, propertyIds })} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">{c.checklist}</p>
              <ItemsEditor items={form.checklist} onChange={(checklist) => setForm({ ...form, checklist })} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Toggle on={form.active} onChange={(active) => setForm({ ...form, active })} label={form.active ? c.active : c.paused} />
              <div className="flex gap-2">
                <Button onClick={() => { setForm(null); setError(null); }}>{cancel}</Button>
                <Button variant="primary" disabled={busy !== null} onClick={() => void save()}>{busy === "save" ? all.templates.saving : all.templates.save}</Button>
              </div>
            </div>
          </div>
        )}
        {!form && data && plans.length === 0 && <Empty icon={<Wrench className="h-6 w-6" />} title={c.emptyTitle} text={c.emptyText} />}
        {plans.length > 0 && (
          <ul className="divide-y divide-sand-100">
            {plans.map((p) => {
              const next = p.upcoming.slice(0, 3);
              return (
                <li key={p.id} className="flex flex-wrap items-start gap-3 py-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sol-50 text-sol-600"><Wrench className="h-4 w-4" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium">{p.title}</span>
                      <Badge tone="neutral">{c.everyLabel(p.every, p.unit)}</Badge>
                      {!p.active && <Badge tone="amber">{c.paused}</Badge>}
                      {p.checklist.some((i) => i.photo) && <Badge tone="fjord"><Camera className="h-3 w-3" />{all.templates.photo}</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {(p.propertyIds.length ? p.propertyIds.map((id) => getProperty(id)?.nickname).filter(Boolean).join(", ") : all.templates.allProperties)}
                      {" · "}
                      {p.assignee === "Ikke tildelt" ? c.unassigned : p.assignee}
                    </p>
                    {next.length > 0 && (
                      <p className="mt-1 text-xs">
                        <span className="text-muted">{c.upcoming}: </span>
                        {next.map((u) => `${getProperty(u.propertyId)?.nickname ?? ""} ${stampLabel(u.due)}`).join(" · ")}
                        {p.upcoming.length > next.length && <span className="text-muted"> {c.more(p.upcoming.length - next.length)}</span>}
                      </p>
                    )}
                  </div>
                  <Toggle on={p.active} onChange={(active) => void act(`a${p.id}`, () => saveMaintenanceAction({ ...p, active, checklist: p.checklist }))} />
                  <button onClick={() => { setNotice(null); setForm({ id: p.id, title: p.title, taskType: p.taskType, propertyIds: p.propertyIds, every: p.every, unit: p.unit, startOn: p.startOn, leadDays: p.leadDays, assignee: p.assignee === "Ikke tildelt" ? "" : p.assignee, checklist: p.checklist.map((i) => ({ ...i })), active: p.active }); }} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={all.templates.edit}><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => void act(`d${p.id}`, () => deleteMaintenanceAction(p.id))} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={all.templates.delete}><Trash2 className="h-4 w-4" /></button>
                </li>
              );
            })}
          </ul>
        )}
        {!form && presets.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{c.presetsTitle}</p>
            <div className="flex flex-wrap gap-2">
              {presets.map((pr) => (
                <button
                  key={pr.title}
                  onClick={() => { setNotice(null); setForm({ ...blank(), title: pr.title, taskType: pr.type, every: pr.every, unit: pr.unit, checklist: pr.checklist.map((i) => ({ label: i.label, photo: Boolean(i.photo) })) }); }}
                  className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-left text-sm ring-1 ring-sand-300 hover:ring-fjord-400"
                >
                  <Plus className="h-3.5 w-3.5 text-fjord-600" />
                  <span>{pr.title}</span>
                  <span className="text-xs text-muted">· {c.everyLabel(pr.every, pr.unit)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
