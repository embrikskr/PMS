"use client";
/**
 * Renholds- og oppgavekalender: hvem gjør hva, hvor og når.
 * Rader = personer (eller eiendommer), kolonner = dager. Oppgaver kan dras
 * mellom personer og dager, og «Fordel automatisk» gir ufordelte oppgaver til
 * den passende personen med minst å gjøre den dagen.
 */
import { useMemo, useState } from "react";
import { addDays, format, isSameDay } from "date-fns";
import clsx from "clsx";
import { AlarmClock, Check, ChevronLeft, ChevronRight, Clock, Wand2, X } from "lucide-react";
import { Avatar, Badge, Button, Card, Photo, Tabs } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { d } from "@/lib/app/format";
import { numLabel } from "@/lib/accounting/format";
import { tasksText } from "@/i18n/messages/app/tasks";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import type { Booking, Property, Task, TaskStatus, TaskType } from "@/lib/app/types";

export const UNASSIGNED = "Ikke tildelt";

type Patch = Partial<Pick<Task, "status" | "assignee" | "due" | "checklist">>;

const typeColor: Record<TaskType, string> = {
  Vask: "border-l-fjord-500 bg-fjord-50/70",
  Vedlikehold: "border-l-amber-500 bg-amber-50/70",
  Inspeksjon: "border-l-violet-500 bg-violet-50/70",
  Brøyting: "border-l-sky-500 bg-sky-50/70",
  Påfyll: "border-l-stone-400 bg-stone-50",
  Innsjekk: "border-l-emerald-500 bg-emerald-50/70",
  Annet: "border-l-stone-400 bg-stone-50",
};

/** Roller som passer for hver oppgavetype når vi fordeler automatisk. */
const roleFor = (type: TaskType) =>
  type === "Vask" || type === "Påfyll" ? /renhold|vask/i : type === "Innsjekk" ? /gjest|vert/i : type === "Inspeksjon" ? /eier|vaktmester/i : /vaktmester|drift/i;

/** Timer med én desimal og språkets desimaltegn. */
const fmtH = (h: number) => numLabel(Math.round(h * 10) / 10, 1);

/** Anslått tid i timer. Vask: 1,5 t + 0,5 t per soverom. */
export function estimateHours(t: Task, p: Property) {
  if (t.type === "Vask") return 1.5 + 0.5 * (p.bedrooms || 1);
  if (t.type === "Inspeksjon") return 1.5;
  if (t.type === "Innsjekk" || t.type === "Påfyll") return 0.5;
  return 1;
}

export function TaskSchedule({
  items,
  onUpdate,
  typeFilter,
  extraPeople,
  onShowReport,
}: {
  items: Task[];
  onUpdate: (id: string, patch: Patch) => void;
  typeFilter: TaskType | "alle";
  /** Vaskere fra vaskerlisten som ikke er i teamet (eksterne uten konto). */
  extraPeople?: string[];
  /** Åpner vaskerapporten (bilder, tid, avvik) for en oppgave. */
  onShowReport?: (taskId: string) => void;
}) {
  const { a } = useAppT();
  const tx = a.tasks;
  const { team, properties, activeBookings, getProperty, today } = useData();
  const [start, setStart] = useState(today);
  const [group, setGroup] = useState<"person" | "property">("person");
  const [open, setOpen] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCell, setOverCell] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const visible = items.filter((t) => (typeFilter === "alle" || t.type === typeFilter) && t.due >= days[0] && t.due < addDays(days[6], 1));

  /** Neste ankomst på samme eiendom samme dag → tett bytte med fast vindu. */
  const windowFor = (t: Task, p: Property) => {
    if (t.type !== "Vask") return null;
    const next = activeBookings.find((b: Booking) => b.propertyId === p.id && isSameDay(b.checkIn, t.due));
    return { from: p.checkOutTime, to: next ? p.checkInTime : null };
  };

  const people = useMemo(() => {
    const names = new Set(team.map((m) => m.name));
    const extra = Array.from(new Set([...(extraPeople ?? []), ...items.map((t) => t.assignee)])).filter((n) => n && n !== UNASSIGNED && !names.has(n));
    return [
      { key: UNASSIGNED, name: tx.unassigned, role: "", color: "#c2410c" },
      ...team.map((m) => ({ key: m.name, name: m.name, role: m.role, color: m.avatar })),
      ...extra.map((n) => ({ key: n, name: n, role: "", color: "#5b6b69" })),
    ];
  }, [team, items, tx.unassigned, extraPeople]);

  const rows: { key: string; name: string; role: string; color: string; photo?: string; tasks: Task[] }[] =
    group === "person"
      ? people.map((r) => ({ ...r, tasks: visible.filter((t) => (t.assignee || UNASSIGNED) === r.key) }))
      : properties.map((p) => ({ key: p.id, name: p.nickname, role: p.city, color: "", photo: p.images[0], tasks: visible.filter((t) => t.propertyId === p.id) }));

  const hoursFor = (list: Task[]) => list.reduce((s, t) => s + estimateHours(t, getProperty(t.propertyId)), 0);

  const drop = (rowKey: string, day: Date) => {
    const t = items.find((x) => x.id === dragId);
    setDragId(null);
    setOverCell(null);
    if (!t) return;
    const patch: Patch = {};
    if (!isSameDay(t.due, day)) patch.due = day;
    if (group === "person" && rowKey !== (t.assignee || UNASSIGNED)) patch.assignee = rowKey;
    if (group === "property" && rowKey !== t.propertyId) return; // en oppgave hører til sin eiendom
    if (Object.keys(patch).length) onUpdate(t.id, patch);
  };

  const autoAssign = () => {
    const load = new Map<string, number>();
    const key = (name: string, day: Date) => `${name}|${format(day, "yyyy-MM-dd")}`;
    for (const t of items) if (t.assignee && t.assignee !== UNASSIGNED) load.set(key(t.assignee, t.due), (load.get(key(t.assignee, t.due)) ?? 0) + estimateHours(t, getProperty(t.propertyId)));
    let n = 0;
    for (const t of visible.filter((x) => (x.assignee || UNASSIGNED) === UNASSIGNED && x.status !== "done")) {
      const p = getProperty(t.propertyId);
      const fits = team.filter((m) => roleFor(t.type).test(m.role));
      const pool = fits.length ? fits : team;
      // Fast renholder for eiendommen først, hvis den ikke er full.
      const preferred = pool.find((m) => m.name === p.cleaner && (load.get(key(m.name, t.due)) ?? 0) < 6);
      const pick = preferred ?? [...pool].sort((x, y) => (load.get(key(x.name, t.due)) ?? 0) - (load.get(key(y.name, t.due)) ?? 0))[0];
      if (!pick) continue;
      load.set(key(pick.name, t.due), (load.get(key(pick.name, t.due)) ?? 0) + estimateHours(t, p));
      onUpdate(t.id, { assignee: pick.name });
      n++;
    }
    setNotice(tx.autoAssigned(n));
    setTimeout(() => setNotice(null), 3500);
  };

  const unassignedCount = visible.filter((t) => (t.assignee || UNASSIGNED) === UNASSIGNED && t.status !== "done").length;
  const turnovers = visible.filter((t) => windowFor(t, getProperty(t.propertyId))?.to).length;
  const opened = items.find((t) => t.id === open);

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-muted">{tx.stats.open}</p><p className="mt-1 text-2xl font-semibold">{visible.filter((t) => t.status !== "done").length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{tx.stats.unassigned}</p><p className={clsx("mt-1 text-2xl font-semibold", unassignedCount > 0 && "text-orange-700")}>{unassignedCount}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{tx.stats.turnovers}</p><p className="mt-1 text-2xl font-semibold text-rose-600">{turnovers}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">{tx.stats.hours}</p><p className="mt-1 text-2xl font-semibold">{fmtH(hoursFor(visible))}</p></Card>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button onClick={() => setStart(addDays(start, -7))} className="rounded-lg p-2 text-muted ring-1 ring-sand-300 hover:bg-sand-100" aria-label={tx.prevWeek}><ChevronLeft className="h-4 w-4" /></button>
          <Button size="sm" onClick={() => setStart(today)}>{tx.today}</Button>
          <button onClick={() => setStart(addDays(start, 7))} className="rounded-lg p-2 text-muted ring-1 ring-sand-300 hover:bg-sand-100" aria-label={tx.nextWeek}><ChevronRight className="h-4 w-4" /></button>
        </div>
        <p className="text-sm font-semibold">{d(days[0], "d. MMM")} – {d(days[6], "d. MMM yyyy")}</p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {notice && <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 ring-1 ring-emerald-200">{notice}</span>}
          <Tabs value={group} onChange={setGroup} tabs={[{ id: "person", label: tx.byPerson }, { id: "property", label: tx.byProperty }]} />
          <Button size="sm" variant="primary" onClick={autoAssign} disabled={unassignedCount === 0}><Wand2 className="h-4 w-4" />{tx.autoAssign}</Button>
        </div>
      </div>

      <Card className="overflow-x-auto p-0">
        <div className="min-w-[980px]">
          <div className="grid grid-cols-[200px_repeat(7,minmax(0,1fr))] border-b border-sand-200 bg-sand-50/80">
            <div className="px-4 py-2.5 text-xs font-medium text-muted">{group === "person" ? tx.person : tx.property}</div>
            {days.map((day) => (
              <div key={+day} className={clsx("border-l border-sand-200 px-2 py-2.5 text-center", isSameDay(day, today) && "bg-fjord-50")}>
                <p className={clsx("text-[11px] uppercase tracking-wide", isSameDay(day, today) ? "font-semibold text-fjord-700" : "text-muted")}>{d(day, "EEE")}</p>
                <p className={clsx("text-sm font-semibold", isSameDay(day, today) && "text-fjord-800")}>{d(day, "d. MMM")}</p>
              </div>
            ))}
          </div>

          {rows.map((r) => {
            const isUnassigned = group === "person" && r.key === UNASSIGNED;
            return (
              <div key={r.key} className={clsx("grid grid-cols-[200px_repeat(7,minmax(0,1fr))] border-b border-sand-100 last:border-b-0", isUnassigned && "bg-orange-50/40")}>
                <div className="flex items-center gap-2.5 px-4 py-3">
                  {r.photo ? (
                    <Photo src={img(r.photo, 120)} alt="" className="h-8 w-8 shrink-0 rounded-lg" />
                  ) : isUnassigned ? (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-orange-100 text-orange-700"><AlarmClock className="h-4 w-4" /></span>
                  ) : (
                    <Avatar name={r.name} color={r.color} size={32} />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.name}</p>
                    <p className="truncate text-[11px] text-muted">{r.tasks.length ? tx.weekLoad(r.tasks.length, fmtH(hoursFor(r.tasks))) : r.role}</p>
                  </div>
                </div>
                {days.map((day) => {
                  const cell = r.tasks.filter((t) => isSameDay(t.due, day)).sort((x, y) => (x.type === "Vask" ? 0 : 1) - (y.type === "Vask" ? 0 : 1));
                  const h = hoursFor(cell);
                  const cellKey = `${r.key}|${+day}`;
                  const over = group === "person" && !isUnassigned && h > 8;
                  const moves = group === "property" ? propertyMoves(activeBookings, getProperty(r.key), day) : null;
                  return (
                    <div
                      key={+day}
                      onDragOver={(e) => {
                        if (!dragId) return;
                        e.preventDefault();
                        setOverCell(cellKey);
                      }}
                      onDragLeave={() => setOverCell((c) => (c === cellKey ? null : c))}
                      onDrop={(e) => {
                        e.preventDefault();
                        drop(r.key, day);
                      }}
                      className={clsx(
                        "min-h-[76px] space-y-1.5 border-l border-sand-100 p-1.5 transition",
                        isSameDay(day, today) && "bg-fjord-50/40",
                        overCell === cellKey && "bg-fjord-100/70 ring-2 ring-inset ring-fjord-300",
                        over && "bg-rose-50/60",
                      )}
                    >
                      {moves && (moves.out || moves.in) && (
                        <div className="flex flex-wrap gap-1 px-0.5 text-[10px] text-muted">
                          {moves.out && <span>{tx.out(moves.out)}</span>}
                          {moves.in && <span className="text-fjord-700">{tx.in(moves.in)}</span>}
                        </div>
                      )}
                      {cell.map((t) => {
                        const p = getProperty(t.propertyId);
                        const w = windowFor(t, p);
                        return (
                          <button
                            key={t.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData("text/plain", t.id);
                              setDragId(t.id);
                            }}
                            onDragEnd={() => {
                              setDragId(null);
                              setOverCell(null);
                            }}
                            onClick={() => setOpen(t.id)}
                            className={clsx(
                              "block w-full cursor-grab rounded-lg border-l-[3px] px-2 py-1.5 text-left ring-1 ring-sand-200 transition hover:shadow-sm active:cursor-grabbing",
                              typeColor[t.type],
                              t.status === "done" && "opacity-55",
                              dragId === t.id && "opacity-40",
                            )}
                          >
                            <div className="flex items-center gap-1">
                              {t.status === "done" && <Check className="h-3 w-3 shrink-0 text-emerald-600" />}
                              <span className="truncate text-xs font-semibold">{group === "person" ? p.nickname : tx.types[t.type] ?? t.type}</span>
                            </div>
                            <p className="truncate text-[11px] text-muted">{group === "person" ? tx.types[t.type] ?? t.type : t.assignee === UNASSIGNED ? tx.unassigned : t.assignee}</p>
                            {w && (
                              <p className={clsx("mt-0.5 flex items-center gap-1 text-[10px] font-medium", w.to ? "text-rose-600" : "text-muted")}>
                                <Clock className="h-2.5 w-2.5" />
                                {w.to ? tx.window(w.from, w.to) : tx.from(w.from)}
                              </p>
                            )}
                          </button>
                        );
                      })}
                      {over && <p className="px-0.5 text-[10px] font-medium text-rose-600" title={tx.overload}>{tx.hours(fmtH(h))} ⚠</p>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
        <span>{tx.dropHint}</span>
        {(["Vask", "Vedlikehold", "Inspeksjon", "Brøyting", "Innsjekk"] as TaskType[]).map((ty) => (
          <span key={ty} className="flex items-center gap-1.5"><span className={clsx("h-2.5 w-2.5 rounded-sm border-l-[3px]", typeColor[ty])} />{tx.types[ty]}</span>
        ))}
        <span className="flex items-center gap-1 text-rose-600"><Clock className="h-3 w-3" />{tx.turnover}</span>
      </div>

      {opened && <TaskDetail t={opened} people={people} onClose={() => setOpen(null)} onUpdate={onUpdate} window={windowFor(opened, getProperty(opened.propertyId))} onShowReport={onShowReport} />}
    </div>
  );
}

function propertyMoves(bookings: Booking[], p: Property, day: Date) {
  const out = bookings.some((b) => b.propertyId === p.id && isSameDay(b.checkOut, day));
  const inn = bookings.some((b) => b.propertyId === p.id && isSameDay(b.checkIn, day));
  return { out: out ? p.checkOutTime : null, in: inn ? p.checkInTime : null };
}

function TaskDetail({
  t,
  people,
  onClose,
  onUpdate,
  window: w,
  onShowReport,
}: {
  onShowReport?: (taskId: string) => void;
  t: Task;
  people: { key: string; name: string }[];
  onClose: () => void;
  onUpdate: (id: string, patch: Patch) => void;
  window: { from: string; to: string | null } | null;
}) {
  const { a, locale } = useAppT();
  const tx = a.tasks;
  const { getProperty, getBooking } = useData();
  const p = getProperty(t.propertyId);
  const b = t.bookingId ? getBooking(t.bookingId) : null;
  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300";
  const statuses: TaskStatus[] = ["todo", "doing", "done"];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 border-b border-sand-200 px-6 py-4">
          <Photo src={img(p.images[0], 160)} alt="" className="h-12 w-12 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={t.type === "Vask" ? "fjord" : "neutral"}>{tx.types[t.type] ?? t.type}</Badge>
              {w?.to && <Badge tone="red">{tx.turnover}</Badge>}
              {w && !w.to && <Badge tone="green">{tx.flexible}</Badge>}
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold leading-snug">{t.title}</h2>
            <p className="text-xs text-muted">{p.name}{b?.code ? ` · ${tx.detail.booking} ${b.code}` : ""}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={tx.detail.close}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{tx.detail.assignee}</span>
              <select value={t.assignee || UNASSIGNED} onChange={(e) => onUpdate(t.id, { assignee: e.target.value })} className={input}>
                {people.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
              </select>
            </label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{tx.detail.date}</span>
              <input type="date" value={format(t.due, "yyyy-MM-dd")} onChange={(e) => e.target.value && onUpdate(t.id, { due: new Date(`${e.target.value}T00:00:00`) })} className={input} />
            </label>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            {w && <p><span className="text-xs text-muted">{tx.detail.time}</span><br /><span className="font-medium">{w.to ? tx.window(w.from, w.to) : tx.from(w.from)}</span></p>}
            <p><span className="text-xs text-muted">{tx.detail.estimate(fmtH(estimateHours(t, p)))}</span></p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted">{tx.detail.status}</p>
            <Tabs className="mt-1" value={t.status} onChange={(s) => onUpdate(t.id, { status: s })} tabs={statuses.map((s) => ({ id: s, label: tx.status[s] }))} />
          </div>
          <div>
            <p className="text-xs font-medium text-muted">{tx.detail.checklist}</p>
            {t.checklist.length === 0 && <p className="mt-1 text-sm text-muted">{tx.detail.noChecklist}</p>}
            <div className="mt-1 space-y-1">
              {t.checklist.map((c, i) => (
                <label key={i} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-sand-50">
                  <input
                    type="checkbox"
                    checked={c.done}
                    onChange={() => onUpdate(t.id, { checklist: t.checklist.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })}
                    className="h-4 w-4 accent-fjord-700"
                  />
                  <span className={clsx(c.done && "text-muted line-through")}>{c.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            {onShowReport && t.status !== "todo" && <Button onClick={() => { onClose(); onShowReport(t.id); }}>{tasksText[locale].cleaningReport}</Button>}
            <Button onClick={onClose}>{tx.detail.close}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
