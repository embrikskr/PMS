"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, differenceInCalendarDays, format, isSameDay } from "date-fns";
import clsx from "clsx";
import { AlarmClock, CheckSquare, Plus, Zap, ChevronRight, ChevronLeft, X } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, PageHeader, Photo, Tabs, Progress } from "@/components/app/ui";
import { d, kr } from "@/lib/app/format";
import { currencySymbol } from "@/lib/accounting/format";
import { taskError, tasksText } from "@/i18n/messages/app/tasks";
import type { Task, TaskStatus, TaskType } from "@/lib/app/types";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { createTaskAction, updateTaskAction } from "../actions";
import { useAppT } from "@/components/app/AppI18n";
import { TaskSchedule, UNASSIGNED } from "@/components/app/tasks/TaskSchedule";
import { CleanersPanel, IssuesPanel, PayoutsPanel, ProofDialog, ReportsPanel, useCleaningData } from "@/components/app/tasks/CleaningPanels";
import { ChecklistsPanel, MaintenancePanel } from "@/components/app/tasks/RoutinePanels";
import { cleaningText } from "@/i18n/messages/app/cleaning";
import { notifyCleanersNowAction } from "./actions";

type View = "kalender" | "tavle" | "vaskeplan" | "rapporter" | "avvik" | "sjekklister" | "vedlikehold" | "vaskere" | "utbetaling";
const VIEWS: View[] = ["kalender", "tavle", "vaskeplan", "rapporter", "avvik", "sjekklister", "vedlikehold", "vaskere", "utbetaling"];

const cols: { id: TaskStatus }[] = [{ id: "todo" }, { id: "doing" }, { id: "done" }];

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
  const { tasks: seed, team } = useData();
  const [items, setItems] = useState<Task[]>(seed);
  const [creating, setCreating] = useState(false);
  useEffect(() => setItems(seed), [seed]);
  const [view, setView] = useState<View>("kalender");
  const [proof, setProof] = useState<{ taskId: string } | { bookingId: string } | null>(null);
  const cleaning = useCleaningData();
  const notifyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Lenker som /app/oppgaver?vis=avvik åpner riktig fane.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("vis") as View | null;
    if (v && VIEWS.includes(v)) setView(v);
  }, []);
  useEffect(() => () => {
    if (notifyTimer.current) clearTimeout(notifyTimer.current);
  }, []);
  /** Vaskeren får e-post litt etter siste endring (samlet), uten å vente på neste cron-kjøring. */
  const notifySoon = () => {
    if (notifyTimer.current) clearTimeout(notifyTimer.current);
    notifyTimer.current = setTimeout(() => void notifyCleanersNowAction(), 20_000);
  };
  const [who, setWho] = useState("alle");
  const [type, setType] = useState<TaskType | "alle">("alle");
  const { a, locale } = useAppT();
  const tx = a.tasks;
  const t = tasksText[locale];
  const ct = cleaningText[locale];
  const people = useMemo(() => [...new Set([...team.map((m) => m.name), ...(cleaning.data?.cleaners.filter((c) => c.active).map((c) => c.name) ?? [])])], [team, cleaning.data]);

  /** Oppdaterer lokalt med en gang og lagrer i bakgrunnen; ruller tilbake ved feil. */
  const update = (id: string, patch: Partial<Pick<Task, "status" | "assignee" | "due" | "checklist">>) => {
    const before = items.find((x) => x.id === id);
    if (!before) return;
    setItems((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    void updateTaskAction(id, patch).then((r) => {
      if (!r.ok) setItems((list) => list.map((x) => (x.id === id ? before : x)));
      else if (patch.assignee !== undefined || patch.due !== undefined) notifySoon();
    });
  };

  const filtered = items.filter((x) => (who === "alle" || x.assignee === who) && (type === "alle" || x.type === type));
  const assignees = Array.from(new Set(items.map((x) => x.assignee)));

  const move = (id: string, dir: 1 | -1) => {
    const item = items.find((x) => x.id === id);
    if (!item) return;
    const i = cols.findIndex((c) => c.id === item.status);
    const next = cols[Math.max(0, Math.min(2, i + dir))].id;
    if (next === item.status) return;
    update(id, { status: next });
  };

  return (
    <div>
      <PageHeader
        title={t.title}
        translated
        actions={
          <>
            <Tabs value={view} onChange={setView} tabs={[
              { id: "kalender", label: tx.views.calendar },
              { id: "tavle", label: tx.views.board },
              { id: "vaskeplan", label: tx.views.plan },
              { id: "rapporter", label: t.tabs.reports },
              { id: "avvik", label: t.tabs.issues, count: cleaning.data?.issues.filter((i) => i.status === "open").length || undefined },
              { id: "sjekklister", label: ct.tabs.checklists },
              { id: "vedlikehold", label: ct.tabs.maintenance },
              { id: "vaskere", label: t.tabs.cleaners },
              { id: "utbetaling", label: t.tabs.payouts },
            ]} />
            {(view === "kalender" || view === "tavle") && (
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

      {(view === "tavle" || view === "vaskeplan") && <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-muted">{t.stats.openTasks}</p><p className="mt-1 text-2xl font-semibold">{items.filter((x) => x.status !== "done").length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{t.stats.unfinishedCleaning}</p><p className="mt-1 text-2xl font-semibold">{items.filter((x) => x.type === "Vask" && x.status !== "done").length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{t.stats.openIssues}</p><p className="mt-1 text-2xl font-semibold">{cleaning.data ? cleaning.data.issues.filter((i) => i.status === "open").length : "–"}</p></Card>
      </div>}

      {creating && <NewTask onClose={() => setCreating(false)} />}

      {view === "kalender" ? (
        <TaskSchedule items={items} onUpdate={update} typeFilter={type} extraPeople={cleaning.data?.cleaners.filter((c) => c.active).map((c) => c.name)} onShowReport={(taskId) => setProof({ taskId })} />
      ) : view === "tavle" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {cols.map((col) => {
            const list = filtered.filter((x) => x.status === col.id).sort((x, y) => +x.due - +y.due);
            return (
              <div key={col.id} className="rounded-2xl bg-sand-100/70 p-3 ring-1 ring-sand-200">
                <div className="mb-3 flex items-center justify-between px-1">
                  <p className="text-sm font-semibold">{tx.status[col.id]}</p>
                  <span className="rounded-full bg-white px-2 text-xs text-muted ring-1 ring-sand-200">{list.length}</span>
                </div>
                <div className="space-y-2.5">
                  {list.map((x) => <TaskCard key={x.id} t={x} onMove={move} onReport={(id) => setProof({ taskId: id })} />)}
                  {list.length === 0 && <p className="py-8 text-center text-xs text-muted">{t.empty}</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "vaskeplan" ? (
        <CleaningPlan />
      ) : view === "utbetaling" ? (
        <PayoutsPanel />
      ) : view === "sjekklister" ? (
        <ChecklistsPanel />
      ) : view === "vedlikehold" ? (
        <MaintenancePanel people={people} />
      ) : cleaning.error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{taskError(t, cleaning.error)}</p>
      ) : !cleaning.data ? (
        <p className="text-sm text-muted">{t.loading}</p>
      ) : view === "rapporter" ? (
        <ReportsPanel data={cleaning.data} onOpenProof={(taskId) => setProof({ taskId })} onOpenBooking={(bookingId) => setProof({ bookingId })} />
      ) : view === "avvik" ? (
        <IssuesPanel data={cleaning.data} reload={cleaning.reload} onOpenProof={(taskId) => setProof({ taskId })} />
      ) : (
        <CleanersPanel data={cleaning.data} reload={cleaning.reload} />
      )}
      {proof && <ProofDialog target={proof} onClose={() => setProof(null)} />}
    </div>
  );
}

function TaskCard({ t, onMove, onReport }: { t: Task; onMove: (id: string, dir: 1 | -1) => void; onReport: (id: string) => void }) {
  const { getProperty, team, today } = useData();
  const { a, locale } = useAppT();
  const tt = tasksText[locale];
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
            <Badge tone={typeTone[t.type]}>{a.tasks.types[t.type] ?? t.type}</Badge>
            {t.priority === "høy" && t.status !== "done" && <Badge tone="red"><AlarmClock className="h-3 w-3" />{tt.card.urgent}</Badge>}
            {t.autoCreated && <Badge tone="violet"><Zap className="h-3 w-3" />{tt.card.auto}</Badge>}
          </div>
          <p className="mt-1.5 text-sm font-medium leading-snug">{t.title}</p>
          <p className="text-xs text-muted">{p.nickname} · {due === 0 ? tt.card.today : due === 1 ? tt.card.tomorrow : due < 0 ? tt.card.yesterday : d(t.due, "EEE d. MMM")}</p>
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
        <div className="ml-auto flex items-center gap-1">
          {t.status !== "todo" && <button onClick={() => onReport(t.id)} className="rounded-md px-1.5 py-1 text-[11px] text-fjord-700 hover:bg-sand-100">{tt.card.report}</button>}
          {t.status !== "todo" && <button onClick={() => onMove(t.id, -1)} className="rounded-md p-1 text-muted hover:bg-sand-100" aria-label={tt.card.moveBack}><ChevronLeft className="h-3.5 w-3.5" /></button>}
          {t.status !== "done" && <button onClick={() => onMove(t.id, 1)} className="rounded-md p-1 text-muted hover:bg-sand-100" aria-label={tt.card.moveForward}><ChevronRight className="h-3.5 w-3.5" /></button>}
        </div>
      </div>
    </Card>
  );
}

function CleaningPlan() {
  const { activeBookings, getProperty, today } = useData();
  const { locale } = useAppT();
  const t = tasksText[locale];
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  return (
    <div>
      <Card>
        <CardHeader title={t.plan.title} subtitle={t.plan.subtitle} />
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
                  {outs.length === 0 && <p className="text-sm text-muted">{t.plan.none}</p>}
                  {outs.map((b) => {
                    const p = getProperty(b.propertyId);
                    const next = activeBookings.find((x) => x.propertyId === p.id && isSameDay(x.checkIn, day));
                    return (
                      <div key={b.id} className={clsx("flex flex-wrap items-center gap-3 rounded-xl p-3 ring-1", next ? "bg-rose-50/60 ring-rose-200" : "bg-sand-50 ring-sand-200")}>
                        <Photo src={img(p.images[0], 120)} alt="" className="h-9 w-9 rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-muted">{t.plan.line(p.checkOutTime, next ? p.checkInTime : null, Math.round(Number(p.checkInTime.slice(0, 2)) - Number(p.checkOutTime.slice(0, 2))))}</p>
                        </div>
                        {p.cleaner && <span className="text-xs text-muted">{p.cleaner}</span>}
                        {next ? <Badge tone="red">{t.plan.tight}</Badge> : <Badge tone="green">{t.plan.flexible}</Badge>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

const TASK_TYPES: TaskType[] = ["Vask", "Vedlikehold", "Inspeksjon", "Brøyting", "Påfyll", "Innsjekk", "Annet"];

function NewTask({ onClose }: { onClose: () => void }) {
  const { properties, team, today } = useData();
  const { a, locale } = useAppT();
  const t = tasksText[locale].newTask;
  const common = tasksText[locale];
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
          <h2 className="font-display text-xl font-semibold">{t.title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={common.close}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 p-6">
          <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.what}</span><input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t.whatPh} className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.type}</span>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as TaskType })} className={input}>{TASK_TYPES.map((ty) => <option key={ty} value={ty}>{a.tasks.types[ty] ?? ty}</option>)}</select>
            </label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.property}</span>
              <select value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} className={input}>{properties.map((p) => <option key={p.id} value={p.id}>{p.nickname}</option>)}</select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.due}</span><input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.priority}</span>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Task["priority"] })} className={input}>
                <option value="lav">{t.low}</option><option value="normal">{t.normal}</option><option value="høy">{t.high}</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.assignee}</span>
              <input list="team-list" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} placeholder={t.namePh} className={input} />
              <datalist id="team-list">{team.map((m) => <option key={m.id} value={m.name} />)}</datalist>
            </label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.cost(currencySymbol())}</span><input type="number" min={0} value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className={input} /></label>
          </div>
          <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.checklist}</span>
            <textarea value={form.checklist} onChange={(e) => setForm({ ...form, checklist: e.target.value })} rows={3} className="mt-1 w-full rounded-xl bg-white p-3 text-sm ring-1 ring-sand-300" />
          </label>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>{common.cancel}</Button>
            <Button variant="primary" disabled={saving || form.title.trim().length < 2 || !form.propertyId} onClick={save}>{saving ? t.saving : t.create}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
