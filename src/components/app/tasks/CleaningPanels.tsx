"use client";
/**
 * Renhold i /app/oppgaver: vaskere og lenker, avvik, vaskerapporter («bevis på vask») og utbetaling.
 * Data hentes med server actions; ingenting her er demo-tall for ekte organisasjoner.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, Camera, Check, CheckCircle2, ClipboardCheck, Clock, Copy, Download, Link2, Mail, Pencil, Plus, Trash2, Wrench, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, Empty, Toggle } from "@/components/app/ui";
import { kr } from "@/lib/app/format";
import { currencySymbol, monthLabel, numLabel, stampLabel } from "@/lib/accounting/format";
import { useAppT } from "@/components/app/AppI18n";
import { taskError, tasksText } from "@/i18n/messages/app/tasks";
import { useData } from "@/lib/app/store";
import { STAFF_LANG_LABEL, STAFF_LANGS, formatMinutes, type StaffLang } from "@/lib/staff/i18n";
import type { HostCleaner, HostIssue, HostPropertySetup, TaskProof } from "@/lib/staff/host";
import type { PayoutRow } from "@/lib/staff/payouts";
import {
  bookingProofAction,
  createFollowupTaskAction,
  emailCleanerLinkAction,
  loadCleaningAction,
  newCleanerLinkAction,
  payoutsAction,
  removeCleanerAction,
  revokeCleanerLinkAction,
  saveCleanerAction,
  savePropertyCleaningAction,
  setIssueResolvedAction,
  taskProofAction,
  updateIssueTaskAction,
} from "@/app/(app)/app/oppgaver/actions";
import { cleaningError, cleaningText } from "@/i18n/messages/app/cleaning";

type Proofs = { taskId: string; title: string; day: string; propertyName: string; bookingId: string | null; cleanerName: string; minutes: number | null; photos: number; openIssues: number; finishedAt: string | null }[];

export interface CleaningData {
  cleaners: HostCleaner[];
  properties: HostPropertySetup[];
  issues: HostIssue[];
  proofs: Proofs;
  /** Antall oppgaver som ble laget eller fikk sjekkliste da dataene ble hentet. */
  changed?: number;
}

/** Laster renholdsdata én gang og gir en `reload`. */
export function useCleaningData() {
  const [data, setData] = useState<CleaningData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const r = await loadCleaningAction();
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

const input = "h-9 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300";
/** Kort dato på dashbordspråket (satt av AppI18n). */
const dato = (iso: string | null, withTime = false) => stampLabel(iso, withTime);

const useT = () => tasksText[useAppT().locale];

function ErrorLine({ text: raw }: { text: string | null }) {
  const text = taskError(useT(), raw);
  return text ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{text}</p> : null;
}

// ---------------------------------------------------------------------------
// Vaskere
// ---------------------------------------------------------------------------

const EMPTY_FORM = { id: "", name: "", email: "", phone: "", language: "nb" as StaffLang, hourlyRate: "" };

export function CleanersPanel({ data, reload }: { data: CleaningData; reload: () => Promise<void> }) {
  const [form, setForm] = useState<typeof EMPTY_FORM | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [link, setLink] = useState<{ cleanerId: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const all = useT();
  const t = all.cleaners;
  const cur = currencySymbol();

  async function act<T>(key: string, fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, done?: (d: T) => void) {
    setBusy(key);
    setError(null);
    setNotice(null);
    const r = await fn();
    setBusy(null);
    if (!r.ok) return setError(r.error);
    done?.(r.data);
    await reload();
  }

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t.copyFailed);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t.title} action={<Button size="sm" variant="primary" onClick={() => setForm({ ...EMPTY_FORM })}><Plus className="h-4 w-4" />{t.add}</Button>} />
        <div className="space-y-3 px-5 pb-5">
          <p className="text-sm text-muted">{t.intro}</p>
          <ErrorLine text={error} />
          {notice && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
          {form && (
            <form
              className="grid gap-3 rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200 sm:grid-cols-2 lg:grid-cols-5"
              onSubmit={(e) => {
                e.preventDefault();
                void act("save", () => saveCleanerAction({ id: form.id || undefined, name: form.name, email: form.email, phone: form.phone, language: form.language, hourlyRate: form.hourlyRate === "" ? null : Number(form.hourlyRate.replace(",", ".")) }), () => setForm(null));
              }}
            >
              <label className="text-xs font-medium text-muted">{t.name}<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={clsx(input, "mt-1")} /></label>
              <label className="text-xs font-medium text-muted">{t.email}<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={clsx(input, "mt-1")} /></label>
              <label className="text-xs font-medium text-muted">{t.phone}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={clsx(input, "mt-1")} /></label>
              <label className="text-xs font-medium text-muted">{t.language}
                <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as StaffLang })} className={clsx(input, "mt-1")}>
                  {STAFF_LANGS.map((l) => <option key={l} value={l}>{STAFF_LANG_LABEL[l]}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium text-muted">{t.hourly(cur)}<input inputMode="decimal" value={form.hourlyRate} onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })} placeholder={t.hourlyPh} className={clsx(input, "mt-1")} /></label>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
                <Button type="submit" variant="primary" size="sm" disabled={busy !== null}>{form.id ? t.save : t.addBtn}</Button>
                <Button type="button" size="sm" onClick={() => setForm(null)}>{all.cancel}</Button>
              </div>
            </form>
          )}
          {data.cleaners.length === 0 && !form && <Empty icon={<ClipboardCheck className="h-6 w-6" />} title={t.emptyTitle} text={t.emptyText} />}
          <ul className="divide-y divide-sand-100">
            {data.cleaners.map((c) => (
              <li key={c.id} className="py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="min-w-[12rem] flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium">{c.name}{!c.active && <Badge>{t.inactive}</Badge>}</p>
                    <p className="text-xs text-muted">{[c.email || t.noEmail, c.phone, STAFF_LANG_LABEL[c.language], c.hourlyRate !== null ? t.perHour(kr(c.hourlyRate)) : t.perClean].filter(Boolean).join(" · ")}</p>
                    <p className="text-xs text-muted">
                      {c.hasLink ? t.linkInfo(dato(c.linkCreatedAt), c.linkLastUsedAt ? dato(c.linkLastUsedAt, true) : null) : t.noLink}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted"><Toggle on={c.active} onChange={(v) => void act(`a${c.id}`, () => saveCleanerAction({ ...c, active: v }))} />{t.active}</label>
                  <label className="flex items-center gap-2 text-xs text-muted" title={c.email ? "" : t.needsEmail}><Toggle on={c.notify && Boolean(c.email)} onChange={(v) => void act(`n${c.id}`, () => saveCleanerAction({ ...c, notify: v }))} />{t.emailAlerts}</label>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" disabled={busy !== null} onClick={() => void act(`l${c.id}`, () => newCleanerLinkAction(c.id), (d) => { setLink({ cleanerId: c.id, url: d.link }); void copy(d.link); })}><Link2 className="h-3.5 w-3.5" />{c.hasLink ? t.newLink : t.makeLink}</Button>
                    <Button size="sm" disabled={busy !== null || !c.email} title={c.email ? t.sendLinkTitle : t.sendLinkNoEmail} onClick={() => void act(`e${c.id}`, () => emailCleanerLinkAction(c.id), (d) => { setLink(null); setNotice(d.demo ? t.demoSent(c.name) : t.sent(c.email)); })}><Mail className="h-3.5 w-3.5" />{t.sendLink}</Button>
                    {c.hasLink && <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => { if (confirm(t.revokeConfirm(c.name))) void act(`r${c.id}`, () => revokeCleanerLinkAction(c.id), () => { setLink(null); setNotice(t.revoked(c.name)); }); }}>{t.revoke}</Button>}
                    <Button size="sm" variant="ghost" aria-label={t.edit} onClick={() => setForm({ id: c.id, name: c.name, email: c.email, phone: c.phone, language: c.language, hourlyRate: c.hourlyRate === null ? "" : String(c.hourlyRate) })}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" aria-label={t.remove} disabled={busy !== null} onClick={() => { if (confirm(t.removeConfirm(c.name))) void act(`d${c.id}`, () => removeCleanerAction(c.id)); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                {link?.cleanerId === c.id && (
                  <div className="mt-2 rounded-xl bg-fjord-50 p-3 ring-1 ring-fjord-100">
                    <p className="text-xs text-fjord-900">{t.newLinkInfo(c.name)}</p>
                    <div className="mt-2 flex gap-2">
                      <input readOnly value={link.url} onFocus={(e) => e.target.select()} className={clsx(input, "font-mono text-xs")} />
                      <Button size="sm" onClick={() => void copy(link.url)}>{copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}{copied ? t.copied : t.copyLink}</Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">{t.notifyInfo}</p>
        </div>
      </Card>

      <Card>
        <CardHeader title={all.setup.title} />
        <div className="px-5 pb-5">
          <p className="mb-3 text-sm text-muted">{all.setup.intro}</p>
          {data.properties.length === 0 ? (
            <p className="text-sm text-muted">{all.setup.noProperties}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="pb-2 pr-3 font-medium">{all.setup.property}</th><th className="pb-2 pr-3 font-medium">{all.setup.cleaner}</th><th className="pb-2 pr-3 font-medium">{all.setup.rate(cur)}</th><th className="pb-2 pr-3 font-medium">{all.setup.doorCode}</th><th className="pb-2 font-medium">{all.setup.note}</th></tr></thead>
                <tbody className="divide-y divide-sand-100">
                  {data.properties.map((p) => (
                    <PropertyRow key={p.propertyId} p={p} cleaners={data.cleaners} onError={setError} reload={reload} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function PropertyRow({ p, cleaners, onError, reload }: { p: HostPropertySetup; cleaners: HostCleaner[]; onError: (e: string | null) => void; reload: () => Promise<void> }) {
  const [rate, setRate] = useState(p.ratePerClean === null ? "" : String(p.ratePerClean));
  const [code, setCode] = useState(p.doorCode);
  const [note, setNote] = useState(p.cleanerNote);
  const t = useT().setup;
  const save = async (patch: Parameters<typeof savePropertyCleaningAction>[1]) => {
    const r = await savePropertyCleaningAction(p.propertyId, patch);
    onError(r.ok ? null : r.error);
    if (r.ok) await reload();
  };
  return (
    <tr>
      <td className="py-2 pr-3 font-medium">{p.name}</td>
      <td className="py-2 pr-3">
        <select value={p.cleanerId ?? ""} onChange={(e) => void save({ cleanerId: e.target.value || null })} className={input}>
          <option value="">{t.none}</option>
          {cleaners.filter((c) => c.active || c.id === p.cleanerId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </td>
      <td className="py-2 pr-3"><input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} onBlur={() => (rate === (p.ratePerClean === null ? "" : String(p.ratePerClean)) ? undefined : void save({ ratePerClean: rate === "" ? null : Number(rate.replace(",", ".")) }))} className={clsx(input, "w-28")} /></td>
      <td className="py-2 pr-3"><input value={code} maxLength={20} onChange={(e) => setCode(e.target.value)} onBlur={() => (code === p.doorCode ? undefined : void save({ doorCode: code }))} className={clsx(input, "w-32 font-mono")} /></td>
      <td className="py-2"><input value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} onBlur={() => (note === p.cleanerNote ? undefined : void save({ cleanerNote: note }))} placeholder={t.notePh} className={input} /></td>
    </tr>
  );
}

// ---------------------------------------------------------------------------
// Avvik
// ---------------------------------------------------------------------------

const sevTone = { høy: "red", normal: "amber", lav: "neutral" } as const;
const UNASSIGNED_NAME = "Ikke tildelt";

export function IssuesPanel({ data, reload, onOpenProof }: { data: CleaningData; reload: () => Promise<void>; onOpenProof: (taskId: string) => void }) {
  const { team } = useData();
  const [show, setShow] = useState<"open" | "resolved">("open");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [followup, setFollowup] = useState<{ id: string; assignee: string } | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const people = useMemo(() => [...new Set([...team.map((m) => m.name), ...data.cleaners.filter((c) => c.active).map((c) => c.name)])], [team, data.cleaners]);
  const list = data.issues.filter((i) => i.status === show);
  const openCount = data.issues.filter((i) => i.status === "open").length;
  const all = useT();
  const t = all.issues;
  const ct = cleaningText[useAppT().locale];
  const it = ct.issueTask;
  const statusTone = { todo: "amber", doing: "blue", done: "green" } as const;

  async function act(key: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(key);
    setError(null);
    const r = await fn();
    setBusy(null);
    if (!r.ok) return setError(cleaningError(ct, r.error) ?? all.generic);
    await reload();
  }

  return (
    <Card>
      <CardHeader
        title={t.title}
        action={
          <div className="flex gap-1.5">
            <Button size="sm" variant={show === "open" ? "primary" : "secondary"} onClick={() => setShow("open")}>{t.open(openCount)}</Button>
            <Button size="sm" variant={show === "resolved" ? "primary" : "secondary"} onClick={() => setShow("resolved")}>{t.resolved}</Button>
          </div>
        }
      />
      <div className="space-y-3 px-5 pb-5">
        <p className="text-sm text-muted">{it.intro}</p>
        <ErrorLine text={error} />
        {list.length === 0 && <Empty icon={<CheckCircle2 className="h-6 w-6" />} title={show === "open" ? t.emptyOpen : t.emptyResolved} text={show === "open" ? t.emptyText : undefined} />}
        <ul className="divide-y divide-sand-100">
          {list.map((i) => (
            <li key={i.id} className="py-3">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={sevTone[i.severity]}>{i.severity === "høy" && <AlertTriangle className="h-3 w-3" />}{t.severity[i.severity]}</Badge>
                    <span className="text-sm font-medium">{i.propertyName}</span>
                    {i.followup ? (
                      <Badge tone={statusTone[i.followup.status]}><Wrench className="h-3 w-3" />{it.status[i.followup.status]}</Badge>
                    ) : (
                      i.followupTaskId && <Badge tone="blue"><Wrench className="h-3 w-3" />{t.taskCreated}</Badge>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{i.text}</p>
                  <p className="mt-0.5 text-xs text-muted">{t.reportedBy(i.reportedBy || null, dato(i.createdAt, true), i.resolvedAt ? dato(i.resolvedAt, true) : null)}</p>
                  {i.followup && i.status === "open" && (
                    <div className="mt-2 flex flex-wrap items-end gap-2">
                      <label className="text-xs font-medium text-muted">{it.assignee}
                        <select
                          value={i.followup.assignee === UNASSIGNED_NAME ? "" : i.followup.assignee}
                          disabled={busy !== null}
                          onChange={(e) => void act(`a${i.id}`, () => updateIssueTaskAction(i.id, { assignee: e.target.value }))}
                          className={clsx(input, "mt-1 w-48")}
                        >
                          <option value="">{it.unassigned}</option>
                          {[...new Set([...people, ...(i.followup.assignee !== UNASSIGNED_NAME ? [i.followup.assignee] : [])])].map((n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-muted">{it.due}
                        <input type="date" value={i.followup.due} disabled={busy !== null} onChange={(e) => e.target.value && void act(`d${i.id}`, () => updateIssueTaskAction(i.id, { due: e.target.value }))} className={clsx(input, "mt-1 w-40")} />
                      </label>
                      <label className="text-xs font-medium text-muted">{it.statusLabel}
                        <select value={i.followup.status} disabled={busy !== null} onChange={(e) => void act(`s${i.id}`, () => updateIssueTaskAction(i.id, { status: e.target.value as "todo" | "doing" | "done" }))} className={clsx(input, "mt-1 w-36")}>
                          {(["todo", "doing", "done"] as const).map((st) => <option key={st} value={st}>{it.status[st]}</option>)}
                        </select>
                      </label>
                    </div>
                  )}
                  {i.photos.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {i.photos.map((ph) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <button key={ph.id} onClick={() => setZoom(ph.url)} aria-label={t.showPhoto}><img src={ph.url} alt="" className="h-16 w-16 rounded-lg object-cover ring-1 ring-sand-200" /></button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {i.taskId && <Button size="sm" variant="ghost" onClick={() => onOpenProof(i.taskId!)}>{t.seeReport}</Button>}
                  {i.status === "open" && !i.followupTaskId && i.propertyId && <Button size="sm" disabled={busy !== null} onClick={() => setFollowup({ id: i.id, assignee: "" })}><Wrench className="h-3.5 w-3.5" />{t.makeFollowup}</Button>}
                  {i.status === "open" ? (
                    <Button size="sm" variant="primary" disabled={busy !== null} onClick={() => void act(`r${i.id}`, () => setIssueResolvedAction(i.id, true))}><Check className="h-3.5 w-3.5" />{t.markResolved}</Button>
                  ) : (
                    <Button size="sm" disabled={busy !== null} onClick={() => void act(`o${i.id}`, () => setIssueResolvedAction(i.id, false))}>{t.reopen}</Button>
                  )}
                </div>
              </div>
              {followup?.id === i.id && (
                <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
                  <label className="text-xs font-medium text-muted">{t.who}
                    <select value={followup.assignee} onChange={(e) => setFollowup({ ...followup, assignee: e.target.value })} className={clsx(input, "mt-1 w-56")}>
                      <option value="">{t.unassigned}</option>
                      {people.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <Button size="sm" variant="primary" disabled={busy !== null} onClick={() => void act(`f${i.id}`, () => createFollowupTaskAction(i.id, { assignee: followup.assignee })).then(() => setFollowup(null))}>{t.makeMaintenance}</Button>
                  <Button size="sm" onClick={() => setFollowup(null)}>{all.cancel}</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      {zoom && <Lightbox url={zoom} onClose={() => setZoom(null)} />}
    </Card>
  );
}

function Lightbox({ url, onClose }: { url: string; onClose: () => void }) {
  const t = useT();
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4" onClick={onClose} role="dialog" aria-label={t.issues.photo}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" className="max-h-full max-w-full rounded-xl" />
      <button onClick={onClose} className="absolute right-4 top-4 rounded-full bg-white/90 p-2" aria-label={t.close}><X className="h-4 w-4" /></button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vaskerapporter og bevis på vask
// ---------------------------------------------------------------------------

export function ReportsPanel({ data, onOpenProof, onOpenBooking }: { data: CleaningData; onOpenProof: (taskId: string) => void; onOpenBooking: (bookingId: string) => void }) {
  const t = useT().reports;
  return (
    <Card>
      <CardHeader title={t.title} />
      <div className="px-5 pb-5">
        <p className="mb-3 text-sm text-muted">{t.intro}</p>
        {data.proofs.length === 0 ? (
          <Empty icon={<Camera className="h-6 w-6" />} title={t.emptyTitle} text={t.emptyText} />
        ) : (
          <ul className="divide-y divide-sand-100">
            {data.proofs.map((r) => (
              <li key={r.taskId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.propertyName} · {r.title}</p>
                  <p className="text-xs text-muted">{dato(r.day)} · {r.cleanerName}{" · "}{r.finishedAt ? t.finished(dato(r.finishedAt, true)) : t.inProgress}</p>
                </div>
                <span className="flex items-center gap-1 text-xs text-muted"><Camera className="h-3.5 w-3.5" />{r.photos}</span>
                <span className="flex items-center gap-1 text-xs text-muted"><Clock className="h-3.5 w-3.5" />{r.minutes === null ? "–" : formatMinutes(r.minutes)}</span>
                {r.openIssues > 0 && <Badge tone="amber">{t.openIssues(r.openIssues)}</Badge>}
                <Button size="sm" onClick={() => (r.bookingId ? onOpenBooking(r.bookingId) : onOpenProof(r.taskId))}>{r.bookingId ? t.proof : t.open}</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

/** Rapporten for én oppgave: bilder (galleri), sjekkliste, tidsbruk og avvik. */
export function ProofView({ proof }: { proof: TaskProof }) {
  const [zoom, setZoom] = useState<string | null>(null);
  const done = proof.checklist.filter((c) => c.done).length;
  const itemPhotoIds = new Set(proof.checklist.flatMap((c) => c.photoIds ?? []));
  const photoById = new Map(proof.photos.map((p) => [p.id, p]));
  // Bilder av enkeltpunkter vises ved punktet; galleriet viser resten.
  const photos = proof.photos.filter((p) => !p.issueId && !itemPhotoIds.has(p.id));
  const all = useT();
  const t = all.proof;
  const cp = cleaningText[useAppT().locale].proof;
  const groups: { room: string | null; items: TaskProof["checklist"] }[] = [];
  for (const c of proof.checklist) {
    const room = c.room ?? null;
    const g = groups.find((x) => x.room === room) ?? (groups.push({ room, items: [] }), groups[groups.length - 1]);
    g.items.push(c);
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><p className="text-xs text-muted">{t.cleaner}</p><p className="font-medium">{proof.cleanerName || t.notAssigned}</p></div>
        <div><p className="text-xs text-muted">{t.started}</p><p className="font-medium">{proof.startedAt ? dato(proof.startedAt, true) : t.notStarted}</p></div>
        <div><p className="text-xs text-muted">{t.finished}</p><p className="font-medium">{proof.finishedAt ? dato(proof.finishedAt, true) : t.notFinished}</p></div>
        <div><p className="text-xs text-muted">{t.time}</p><p className="font-medium">{proof.minutes === null ? "–" : formatMinutes(proof.minutes)}</p></div>
      </div>
      <div>
        <p className="text-xs font-medium text-muted">{t.photos(photos.length)}</p>
        {photos.length === 0 ? (
          <p className="mt-1 text-sm text-muted">{t.noPhotos}</p>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((ph) => (
              <button key={ph.id} onClick={() => setZoom(ph.url)} className="group relative" aria-label={all.issues.showPhoto}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.url} alt="" className="aspect-square w-full rounded-lg object-cover ring-1 ring-sand-200" />
                <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/50 px-1.5 py-0.5 text-left text-[10px] text-white">{dato(ph.at, true)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="text-xs font-medium text-muted">{t.checklist(done, proof.checklist.length)}</p>
        {proof.checklist.length === 0 && <p className="mt-1 text-sm text-muted">{t.noChecklist}</p>}
        {groups.map((g) => (
          <div key={g.room ?? "-"} className="mt-1">
            {g.room && <p className="mt-2 text-xs font-semibold text-ink">{g.room}</p>}
            <ul className="mt-1 space-y-1">
              {g.items.map((c, i) => (
                <li key={i} className="text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={clsx("flex h-4 w-4 items-center justify-center rounded", c.done ? "bg-emerald-600 text-white" : "ring-1 ring-sand-300")}>{c.done && <Check className="h-3 w-3" />}</span>
                    <span className={clsx(!c.done && "text-muted")}>{c.label}</span>
                    {c.photo && !(c.photoIds?.length) && <Badge tone="amber"><Camera className="h-3 w-3" />{cp.missingPhoto}</Badge>}
                  </div>
                  {(c.photoIds?.length ?? 0) > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5 pl-6">
                      {c.photoIds!.map((id) => {
                        const ph = photoById.get(id);
                        return ph ? (
                          <button key={id} onClick={() => setZoom(ph.url)} aria-label={all.issues.showPhoto}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={ph.url} alt="" className="h-14 w-14 rounded-lg object-cover ring-1 ring-sand-200" />
                          </button>
                        ) : null;
                      })}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div>
        <p className="text-xs font-medium text-muted">{t.issues(proof.issues.length)}</p>
        {proof.issues.length === 0 ? (
          <p className="mt-1 text-sm text-muted">{t.noIssues}</p>
        ) : (
          <ul className="mt-1 space-y-2">
            {proof.issues.map((i) => (
              <li key={i.id} className="rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-sand-200">
                <div className="flex flex-wrap items-center gap-1.5"><Badge tone={sevTone[i.severity]}>{all.issues.severity[i.severity]}</Badge><Badge tone={i.status === "open" ? "amber" : "green"}>{i.status === "open" ? t.statusOpen : t.statusResolved}</Badge></div>
                <p className="mt-1 whitespace-pre-wrap">{i.text}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {proof.photos.filter((ph) => ph.issueId === i.id).map((ph) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <button key={ph.id} onClick={() => setZoom(ph.url)} aria-label={all.issues.showPhoto}><img src={ph.url} alt="" className="h-16 w-16 rounded-lg object-cover ring-1 ring-sand-200" /></button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {zoom && <Lightbox url={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}

/** Dialog: rapport for én oppgave, eller «bevis på vask» for et helt opphold (alle vaskeoppgavene på bookingen). */
export function ProofDialog({ target, onClose }: { target: { taskId: string } | { bookingId: string }; onClose: () => void }) {
  const { getBooking } = useData();
  const [proofs, setProofs] = useState<TaskProof[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const taskId = "taskId" in target ? target.taskId : null;
  const bookingId = "bookingId" in target ? target.bookingId : null;
  useEffect(() => {
    let live = true;
    setProofs(null);
    void (async () => {
      const r = taskId ? await taskProofAction(taskId) : await bookingProofAction(bookingId!);
      if (!live) return;
      if (!r.ok) return setError(r.error);
      const list = Array.isArray(r.data) ? r.data : r.data ? [r.data] : [];
      setProofs(list);
    })();
    return () => {
      live = false;
    };
  }, [taskId, bookingId]);
  const first = proofs?.[0];
  const stay = bookingId ?? first?.bookingId ?? null;
  const booking = stay ? getBooking(stay) : null;
  const all = useT();
  const t = all.proof;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={all.cleaningReport}>
        <div className="flex items-start justify-between gap-3 border-b border-sand-200 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold">{bookingId ? all.reports.proof : all.cleaningReport}</h2>
            <p className="text-xs text-muted">{[first?.propertyName, booking?.code ? t.booking(booking.code) : null, first ? dato(first.day) : null].filter(Boolean).join(" · ")}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={all.close}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-6 p-6">
          <ErrorLine text={error} />
          {!proofs && !error && <p className="text-sm text-muted">{t.loading}</p>}
          {proofs?.length === 0 && <p className="text-sm text-muted">{bookingId ? t.noTaskForStay : t.notFound}</p>}
          {proofs?.map((p) => (
            <div key={p.taskId}>
              {proofs.length > 1 && <p className="mb-2 text-sm font-semibold">{p.title}</p>}
              <ProofView proof={p} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Utbetaling
// ---------------------------------------------------------------------------

function monthOptions(today: Date) {
  return [0, 1, 2].map((back) => {
    const d = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const id = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { id, label: monthLabel(id).toLowerCase() };
  });
}

export function PayoutsPanel() {
  const { today } = useData();
  const months = useMemo(() => monthOptions(today), [today]);
  const [month, setMonth] = useState(months[0].id);
  const [rows, setRows] = useState<PayoutRow[] | null>(null);
  const [csv, setCsv] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { locale } = useAppT();
  const t = tasksText[locale].payouts;
  useEffect(() => {
    let live = true;
    setRows(null);
    void payoutsAction(month, locale, currencySymbol()).then((r) => {
      if (!live) return;
      if (r.ok) {
        setRows(r.data.rows);
        setCsv(r.data.csv);
        setError(null);
      } else setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [month, locale]);
  const download = () => {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${t.fileName}-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const total = (rows ?? []).reduce((s, r) => s + r.amount, 0);
  const cleaners = tasksText[locale].cleaners;
  return (
    <Card>
      <CardHeader
        title={t.title}
        action={
          <div className="flex items-center gap-2">
            <select value={month} onChange={(e) => setMonth(e.target.value)} className={clsx(input, "w-44 capitalize")} aria-label={t.month}>
              {months.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <Button size="sm" onClick={download} disabled={!rows || rows.length === 0}><Download className="h-3.5 w-3.5" />CSV</Button>
          </div>
        }
      />
      <div className="px-5 pb-5">
        <p className="mb-3 text-sm text-muted">{t.intro}</p>
        <ErrorLine text={error} />
        {!rows && !error && <p className="text-sm text-muted">{t.calculating}</p>}
        {rows && rows.length === 0 && <Empty icon={<ClipboardCheck className="h-6 w-6" />} title={t.empty} />}
        {rows && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs text-muted"><th className="pb-2 font-medium">{t.cleaner}</th><th className="pb-2 text-right font-medium">{t.tasks}</th><th className="pb-2 text-right font-medium">{t.hours}</th><th className="pb-2 text-right font-medium">{t.amount}</th><th className="pb-2 pl-4 font-medium">{t.note}</th></tr></thead>
              <tbody className="divide-y divide-sand-100">
                {rows.map((r) => (
                  <tr key={r.cleanerId ?? r.name}>
                    <td className="py-2 font-medium">{r.name}{r.cleanerId === null && <span className="ml-2 text-xs font-normal text-muted">{t.notInList}</span>}</td>
                    <td className="py-2 text-right tabular-nums">{r.tasks}</td>
                    <td className="py-2 text-right tabular-nums">{r.minutes ? numLabel(r.minutes / 60, 1) : "–"}</td>
                    <td className="py-2 text-right font-medium tabular-nums">{kr(r.amount)}</td>
                    <td className="py-2 pl-4 text-xs text-muted">{r.unpriced > 0 ? t.unpriced(r.unpriced) : r.hourlyRate !== null ? cleaners.perHour(kr(r.hourlyRate)) : cleaners.perClean}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-sand-200"><td className="pt-2 font-semibold">{t.sum}</td><td /><td /><td className="pt-2 text-right font-semibold tabular-nums">{kr(total)}</td><td /></tr></tfoot>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
