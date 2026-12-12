"use client";
import { useEffect, useMemo, useState } from "react";
import { addDays, differenceInCalendarDays, format, isSameDay } from "date-fns";
import clsx from "clsx";
import { AlarmClock, Camera, CheckSquare, Plus, Smartphone, Sparkles, Zap, ChevronRight, ChevronLeft, X } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, PageHeader, Photo, Tabs, Progress } from "@/components/app/ui";
import { d, kr } from "@/lib/app/format";
import type { Task, TaskStatus, TaskType } from "@/lib/app/types";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { createTaskAction, updateTaskAction } from "../actions";
import { useAppT } from "@/components/app/AppI18n";
import { TaskSchedule, UNASSIGNED } from "@/components/app/tasks/TaskSchedule";

const cols: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "Å gjøre" },
  { id: "doing", label: "Pågår" },
  { id: "done", label: "Ferdig" },
];

const typeTone: Record<Task["type"], "fjord" | "amber" | "blue" | "violet" | "neutral" | "green"> = {
  Vask: "fjord",
  Vedlikehold: "amber",
  Inspeksjon: "violet",
  Brøyting: "blue",
  Påfyll: "neutral",
  Innsjekk: "green",
  Annet: "neutral",
};

export default function TasksPage() {
  const { tasks: seed } = useData();
  const [items, setItems] = useState<Task[]>(seed);
  const [creating, setCreating] = useState(false);
  useEffect(() => setItems(seed), [seed]);
  const [view, setView] = useState<"kalender" | "tavle" | "vaskeplan">("kalender");
  const [who, setWho] = useState("alle");
  const [type, setType] = useState<TaskType | "alle">("alle");
  const { a } = useAppT();
  const tx = a.tasks;

  /** Oppdaterer lokalt med en gang og lagrer i bakgrunnen; ruller tilbake ved feil. */
  const update = (id: string, patch: Partial<Pick<Task, "status" | "assignee" | "due" | "checklist">>) => {
    const before = items.find((x) => x.id === id);
    if (!before) return;
    setItems((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    void updateTaskAction(id, patch).then((r) => {
      if (!r.ok) setItems((list) => list.map((x) => (x.id === id ? before : x)));
    });
  };

  const filtered = items.filter((t) => (who === "alle" || t.assignee === who) && (type === "alle" || t.type === type));
  const assignees = Array.from(new Set(items.map((t) => t.assignee)));

  const move = (id: string, dir: 1 | -1) => {
    const t = items.find((x) => x.id === id);
    if (!t) return;
    const i = cols.findIndex((c) => c.id === t.status);
    const next = cols[Math.max(0, Math.min(2, i + dir))].id;
    if (next === t.status) return;
    update(id, { status: next });
  };

  return (
    <div>
      <PageHeader
        title="Oppgaver og renhold"
        subtitle="Vask opprettes automatisk ved hver utsjekk og sendes til renholderens mobil."
        actions={
          <>
            <Tabs value={view} onChange={setView} tabs={[{ id: "kalender", label: tx.views.calendar }, { id: "tavle", label: tx.views.board }, { id: "vaskeplan", label: tx.views.plan }]} />
            {view !== "vaskeplan" && (
              <select value={type} onChange={(e) => setType(e.target.value as TaskType | "alle")} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300">
                <option value="alle">{tx.allTypes}</option>
                {TASK_TYPES.map((ty) => <option key={ty} value={ty}>{tx.types[ty] ?? ty}</option>)}
              </select>
            )}
            {view === "tavle" && (
              <select value={who} onChange={(e) => setWho(e.target.value)} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300">
                <option value="alle">{tx.allPeople}</option>
                {assignees.map((n) => <option key={n} value={n}>{n === UNASSIGNED ? tx.unassigned : n}</option>)}
              </select>
            )}
            <Button variant="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />{tx.newTask}</Button>
          </>
        }
      />

      {view !== "kalender" && <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-muted">Åpne oppgaver</p><p className="mt-1 text-2xl font-semibold">{items.filter((t) => t.status !== "done").length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Vask neste 7 dager</p><p className="mt-1 text-2xl font-semibold">{items.filter((t) => t.type === "Vask" && t.status !== "done").length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Tette bytter (ut og inn samme dag)</p><p className="mt-1 text-2xl font-semibold text-rose-600">{items.filter((t) => t.type === "Vask" && t.priority === "høy" && t.status !== "done").length}</p></Card>
        <Card className="flex items-center gap-3 bg-fjord-900 p-4 text-white">
          <Smartphone className="h-8 w-8 text-sol-300" />
          <div className="text-sm"><p className="font-semibold">Renholder-appen</p><p className="text-xs text-fjord-100/70">Sjekklister, bilder og timer – uten innlogging</p></div>
        </Card>
      </div>}

      {creating && <NewTask onClose={() => setCreating(false)} />}

      {view === "kalender" ? (
        <TaskSchedule items={items} onUpdate={update} typeFilter={type} />
      ) : view === "tavle" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {cols.map((col) => {
            const list = filtered.filter((t) => t.status === col.id).sort((a, b) => +a.due - +b.due);
            return (
              <div key={col.id} className="rounded-2xl bg-sand-100/70 p-3 ring-1 ring-sand-200">
                <div className="mb-3 flex items-center justify-between px-1">
                  <p className="text-sm font-semibold">{col.label}</p>
                  <span className="rounded-full bg-white px-2 text-xs text-muted ring-1 ring-sand-200">{list.length}</span>
                </div>
                <div className="space-y-2.5">
                  {list.map((t) => <TaskCard key={t.id} t={t} onMove={move} />)}
                  {list.length === 0 && <p className="py-8 text-center text-xs text-muted">Tomt</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <CleaningPlan />
      )}
    </div>
  );
}

function TaskCard({ t, onMove }: { t: Task; onMove: (id: string, dir: 1 | -1) => void }) {
  const { getProperty, team, today } = useData();
  const p = getProperty(t.propertyId);
  const member = team.find((m) => m.name === t.assignee);
  const done = t.checklist.filter((c) => c.done).length;
  const due = differenceInCalendarDays(t.due, today);
  return (
    <Card className="p-3">
      <div className="flex items-start gap-3">
        <Photo src={img(p.images[0], 160)} alt="" className="h-10 w-10 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={typeTone[t.type]}>{t.type}</Badge>
            {t.priority === "høy" && t.status !== "done" && <Badge tone="red"><AlarmClock className="h-3 w-3" />Haster</Badge>}
            {t.autoCreated && <Badge tone="violet"><Zap className="h-3 w-3" />Auto</Badge>}
          </div>
          <p className="mt-1.5 text-sm font-medium leading-snug">{t.title}</p>
          <p className="text-xs text-muted">{p.nickname} · {due === 0 ? "i dag" : due === 1 ? "i morgen" : due < 0 ? "i går" : d(t.due, "EEE d. MMM")}</p>
        </div>
      </div>
      {t.checklist.length > 0 && (
        <div className="mt-3 flex items-center gap-2">
          <CheckSquare className="h-3.5 w-3.5 text-muted" />
          <Progress value={(done / t.checklist.length) * 100} className="flex-1" color="bg-emerald-500" />
          <span className="text-[11px] text-muted">{done}/{t.checklist.length}</span>
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        <Avatar name={t.assignee} color={member?.avatar ?? "#5b6b69"} size={22} />
        <span className="truncate text-xs text-muted">{t.assignee}</span>
        {t.cost && <span className="text-xs text-muted">· {kr(t.cost)}</span>}
        <div className="ml-auto flex gap-1">
          {t.status !== "todo" && <button onClick={() => onMove(t.id, -1)} className="rounded-md p-1 text-muted hover:bg-sand-100" aria-label="Flytt tilbake"><ChevronLeft className="h-3.5 w-3.5" /></button>}
          {t.status !== "done" && <button onClick={() => onMove(t.id, 1)} className="rounded-md p-1 text-muted hover:bg-sand-100" aria-label="Flytt fram"><ChevronRight className="h-3.5 w-3.5" /></button>}
        </div>
      </div>
    </Card>
  );
}

function CleaningPlan() {
  const { activeBookings, getProperty, today } = useData();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader title="Vaskeplan neste 7 dager" subtitle="Vinduet mellom utsjekk og neste innsjekk" />
        <div className="divide-y divide-sand-100">
          {days.map((day) => {
            const outs = activeBookings.filter((b) => isSameDay(b.checkOut, day));
            return (
              <div key={+day} className="flex flex-col gap-3 px-5 py-4 md:flex-row">
                <div className="w-28 shrink-0">
                  <p className="text-sm font-semibold capitalize">{d(day, "EEEE")}</p>
                  <p className="text-xs text-muted">{d(day, "d. MMMM")}</p>
                </div>
                <div className="flex-1 space-y-2">
                  {outs.length === 0 && <p className="text-sm text-muted">Ingen utvask</p>}
                  {outs.map((b) => {
                    const p = getProperty(b.propertyId);
                    const next = activeBookings.find((x) => x.propertyId === p.id && isSameDay(x.checkIn, day));
                    return (
                      <div key={b.id} className={clsx("flex flex-wrap items-center gap-3 rounded-xl p-3 ring-1", next ? "bg-rose-50/60 ring-rose-200" : "bg-sand-50 ring-sand-200")}>
                        <Photo src={img(p.images[0], 120)} alt="" className="h-9 w-9 rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-muted">Ut {p.checkOutTime}{next ? ` → inn ${p.checkInTime} (${Math.round((Number(p.checkInTime.slice(0, 2)) - Number(p.checkOutTime.slice(0, 2))))} t vindu)` : " · ingen ankomst samme dag"}</p>
                        </div>
                        <span className="text-xs text-muted">{p.cleaner}</span>
                        {next ? <Badge tone="red">Tett bytte</Badge> : <Badge tone="green">Fleksibel</Badge>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <div className="space-y-6">
        <Card className="border-violet-200 bg-[linear-gradient(180deg,#f6f3ff,white)] p-5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-violet-900"><Sparkles className="h-4 w-4" />AI-planlegger</p>
          <p className="mt-2 text-sm text-violet-950/80">Kari har tre tette bytter på samme dag i ulike byer. Jeg foreslår å flytte Hafjell til Rent & Pent AS og gi Kari kjøretid mellom Trysil og Balestrand.</p>
          <Button size="sm" variant="ai" className="mt-3">Bruk forslaget</Button>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-semibold">Siste vaskerapport</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {["1505691938895-1758d7feb511", "1513694203232-719a280e022f", "1586023492125-27b2c045efd7"].map((id) => <Photo key={id} src={img(id, 240)} alt="" className="h-20 w-full rounded-lg" />)}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><Camera className="h-3.5 w-3.5" />Kari Nilsen · Fjordhytta · i går 14:32 · 2 t 10 min</p>
          <p className="mt-2 rounded-lg bg-sol-50 p-2 text-xs text-sol-600">Merknad: Glass knust på kjøkkenet. Erstatning kan kreves fra gjesten.</p>
        </Card>
      </div>
    </div>
  );
}

const TASK_TYPES: TaskType[] = ["Vask", "Vedlikehold", "Inspeksjon", "Brøyting", "Påfyll", "Innsjekk", "Annet"];

function NewTask({ onClose }: { onClose: () => void }) {
  const { properties, team, today } = useData();
  const [form, setForm] = useState({
    title: "",
    type: "Vedlikehold" as TaskType,
    propertyId: properties[0]?.id ?? "",
    due: format(today, "yyyy-MM-dd"),
    assignee: "",
    priority: "normal" as Task["priority"],
    cost: "",
    checklist: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300";

  async function save() {
    setSaving(true);
    const r = await createTaskAction({
      title: form.title.trim(),
      type: form.type,
      propertyId: form.propertyId,
      due: form.due,
      assignee: form.assignee || undefined,
      priority: form.priority,
      cost: form.cost ? Number(form.cost) : undefined,
      checklist: form.checklist
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((label) => ({ label, done: false })),
    });
    setSaving(false);
    if (r.ok) onClose();
    else setError(r.error);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">Ny oppgave</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 p-6">
          <label className="block text-sm"><span className="text-xs font-medium text-muted">Hva skal gjøres?</span><input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="F.eks. bytt lyspære i gangen" className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Type</span>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as TaskType })} className={input}>{TASK_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Eiendom</span>
              <select value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} className={input}>{properties.map((p) => <option key={p.id} value={p.id}>{p.nickname}</option>)}</select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Frist</span><input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Prioritet</span>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Task["priority"] })} className={input}>
                <option value="lav">Lav</option><option value="normal">Normal</option><option value="høy">Høy</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Ansvarlig</span>
              <input list="team-list" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} placeholder="Navn" className={input} />
              <datalist id="team-list">{team.map((m) => <option key={m.id} value={m.name} />)}</datalist>
            </label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Kostnad (kr)</span><input type="number" min={0} value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className={input} /></label>
          </div>
          <label className="block text-sm"><span className="text-xs font-medium text-muted">Sjekkliste (én per linje)</span>
            <textarea value={form.checklist} onChange={(e) => setForm({ ...form, checklist: e.target.value })} rows={3} className="mt-1 w-full rounded-xl bg-white p-3 text-sm ring-1 ring-sand-300" />
          </label>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button variant="primary" disabled={saving || form.title.trim().length < 2 || !form.propertyId} onClick={save}>{saving ? "Lagrer …" : "Opprett oppgave"}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
