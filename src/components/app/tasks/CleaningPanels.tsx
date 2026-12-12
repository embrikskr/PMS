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
} from "@/app/(app)/app/oppgaver/actions";

type Proofs = { taskId: string; title: string; day: string; propertyName: string; bookingId: string | null; cleanerName: string; minutes: number | null; photos: number; openIssues: number; finishedAt: string | null }[];

export interface CleaningData {
  cleaners: HostCleaner[];
  properties: HostPropertySetup[];
  issues: HostIssue[];
  proofs: Proofs;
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
const dato = (iso: string | null, withTime = false) =>
  iso ? new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)) : "";

function ErrorLine({ text }: { text: string | null }) {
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
      setError("Kunne ikke kopiere. Marker lenken og kopier den selv.");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Vaskere" action={<Button size="sm" variant="primary" onClick={() => setForm({ ...EMPTY_FORM })}><Plus className="h-4 w-4" />Ny vasker</Button>} />
        <div className="space-y-3 px-5 pb-5">
          <p className="text-sm text-muted">Hver vasker får sin egen hemmelige lenke til vaskeappen. Vaskeren ser bare egne oppgaver, og aldri gjestens navn, kontaktinfo eller beløp. Lenken kan trekkes tilbake når som helst.</p>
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
              <label className="text-xs font-medium text-muted">Navn<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={clsx(input, "mt-1")} /></label>
              <label className="text-xs font-medium text-muted">E-post<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={clsx(input, "mt-1")} /></label>
              <label className="text-xs font-medium text-muted">Telefon<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={clsx(input, "mt-1")} /></label>
              <label className="text-xs font-medium text-muted">Språk i appen og e-post
                <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as StaffLang })} className={clsx(input, "mt-1")}>
                  {STAFF_LANGS.map((l) => <option key={l} value={l}>{STAFF_LANG_LABEL[l]}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium text-muted">Timesats (kr, valgfritt)<input inputMode="decimal" value={form.hourlyRate} onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })} placeholder="Tom = betales per vask" className={clsx(input, "mt-1")} /></label>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
                <Button type="submit" variant="primary" size="sm" disabled={busy !== null}>{form.id ? "Lagre" : "Legg til"}</Button>
                <Button type="button" size="sm" onClick={() => setForm(null)}>Avbryt</Button>
              </div>
            </form>
          )}
          {data.cleaners.length === 0 && !form && <Empty icon={<ClipboardCheck className="h-6 w-6" />} title="Ingen vaskere ennå" text="Legg til vaskerne dine, så kan de få oppgaver, varsler og sin egen lenke til vaskeappen." />}
          <ul className="divide-y divide-sand-100">
            {data.cleaners.map((c) => (
              <li key={c.id} className="py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="min-w-[12rem] flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium">{c.name}{!c.active && <Badge>Ikke aktiv</Badge>}</p>
                    <p className="text-xs text-muted">{[c.email || "Ingen e-post", c.phone, STAFF_LANG_LABEL[c.language], c.hourlyRate !== null ? `${kr(c.hourlyRate)}/t` : "Per vask"].filter(Boolean).join(" · ")}</p>
                    <p className="text-xs text-muted">
                      {c.hasLink ? `Lenke laget ${dato(c.linkCreatedAt)}${c.linkLastUsedAt ? `, sist brukt ${dato(c.linkLastUsedAt, true)}` : ", ikke åpnet ennå"}` : "Ingen gyldig lenke"}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted"><Toggle on={c.active} onChange={(v) => void act(`a${c.id}`, () => saveCleanerAction({ ...c, active: v }))} />Aktiv</label>
                  <label className="flex items-center gap-2 text-xs text-muted" title={c.email ? "" : "Krever e-postadresse"}><Toggle on={c.notify && Boolean(c.email)} onChange={(v) => void act(`n${c.id}`, () => saveCleanerAction({ ...c, notify: v }))} />E-postvarsler</label>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" disabled={busy !== null} onClick={() => void act(`l${c.id}`, () => newCleanerLinkAction(c.id), (d) => { setLink({ cleanerId: c.id, url: d.link }); void copy(d.link); })}><Link2 className="h-3.5 w-3.5" />{c.hasLink ? "Ny lenke" : "Lag lenke"}</Button>
                    <Button size="sm" disabled={busy !== null || !c.email} title={c.email ? "Lager ny lenke og sender den" : "Legg inn e-post først"} onClick={() => void act(`e${c.id}`, () => emailCleanerLinkAction(c.id), (d) => { setLink(null); setNotice(d.demo ? `Demo: e-posten til ${c.name} ligger i demo-utboksen (ingen e-posttjeneste er satt opp).` : `Ny lenke er sendt til ${c.email}.`); })}><Mail className="h-3.5 w-3.5" />Send lenke på e-post</Button>
                    {c.hasLink && <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => { if (confirm(`Trekke tilbake lenken til ${c.name}? Vaskeren mister tilgangen med en gang.`)) void act(`r${c.id}`, () => revokeCleanerLinkAction(c.id), () => { setLink(null); setNotice(`Lenken til ${c.name} er trukket tilbake.`); }); }}>Trekk tilbake</Button>}
                    <Button size="sm" variant="ghost" aria-label="Rediger" onClick={() => setForm({ id: c.id, name: c.name, email: c.email, phone: c.phone, language: c.language, hourlyRate: c.hourlyRate === null ? "" : String(c.hourlyRate) })}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" aria-label="Slett" disabled={busy !== null} onClick={() => { if (confirm(`Slette ${c.name}? Lenken slutter å virke. Oppgaver som er tildelt beholder navnet.`)) void act(`d${c.id}`, () => removeCleanerAction(c.id)); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                {link?.cleanerId === c.id && (
                  <div className="mt-2 rounded-xl bg-fjord-50 p-3 ring-1 ring-fjord-100">
                    <p className="text-xs text-fjord-900">Ny lenke til {c.name}. Den vises bare nå, og den forrige lenken virker ikke lenger. Send den til vaskeren.</p>
                    <div className="mt-2 flex gap-2">
                      <input readOnly value={link.url} onFocus={(e) => e.target.select()} className={clsx(input, "font-mono text-xs")} />
                      <Button size="sm" onClick={() => void copy(link.url)}>{copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}{copied ? "Kopiert" : "Kopier lenke"}</Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">Varsler: e-post straks når en oppgave de neste 48 timene blir tildelt, flyttet eller avlyst, og en oppsummering kvelden før med morgendagens oppgaver. Push-varsler finnes ikke ennå.</p>
        </div>
      </Card>

      <Card>
        <CardHeader title="Fast vasker og sats per eiendom" />
        <div className="px-5 pb-5">
          <p className="mb-3 text-sm text-muted">Nye vaskeoppgaver etter utsjekk går automatisk til eiendommens faste vasker. Dørkode og notat vises bare for vaskeren som har oppgaven.</p>
          {data.properties.length === 0 ? (
            <p className="text-sm text-muted">Ingen eiendommer ennå.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="pb-2 pr-3 font-medium">Eiendom</th><th className="pb-2 pr-3 font-medium">Fast vasker</th><th className="pb-2 pr-3 font-medium">Sats per vask (kr)</th><th className="pb-2 pr-3 font-medium">Dørkode til vasker</th><th className="pb-2 font-medium">Notat til vasker</th></tr></thead>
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
          <option value="">Ingen</option>
          {cleaners.filter((c) => c.active || c.id === p.cleanerId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </td>
      <td className="py-2 pr-3"><input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} onBlur={() => (rate === (p.ratePerClean === null ? "" : String(p.ratePerClean)) ? undefined : void save({ ratePerClean: rate === "" ? null : Number(rate.replace(",", ".")) }))} className={clsx(input, "w-28")} /></td>
      <td className="py-2 pr-3"><input value={code} maxLength={20} onChange={(e) => setCode(e.target.value)} onBlur={() => (code === p.doorCode ? undefined : void save({ doorCode: code }))} className={clsx(input, "w-32 font-mono")} /></td>
      <td className="py-2"><input value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} onBlur={() => (note === p.cleanerNote ? undefined : void save({ cleanerNote: note }))} placeholder="F.eks. søppel hentes torsdag" className={input} /></td>
    </tr>
  );
}

// ---------------------------------------------------------------------------
// Avvik
// ---------------------------------------------------------------------------

const sevTone = { høy: "red", normal: "amber", lav: "neutral" } as const;
const sevLabel = { høy: "Haster", normal: "Bør fikses", lav: "Lite" } as const;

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

  async function act(key: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(key);
    setError(null);
    const r = await fn();
    setBusy(null);
    if (!r.ok) return setError(r.error ?? "Noe gikk galt");
    await reload();
  }

  return (
    <Card>
      <CardHeader
        title="Avvik og skademeldinger"
        action={
          <div className="flex gap-1.5">
            <Button size="sm" variant={show === "open" ? "primary" : "secondary"} onClick={() => setShow("open")}>Åpne ({openCount})</Button>
            <Button size="sm" variant={show === "resolved" ? "primary" : "secondary"} onClick={() => setShow("resolved")}>Løste</Button>
          </div>
        }
      />
      <div className="space-y-3 px-5 pb-5">
        <ErrorLine text={error} />
        {list.length === 0 && <Empty icon={<CheckCircle2 className="h-6 w-6" />} title={show === "open" ? "Ingen åpne avvik" : "Ingen løste avvik ennå"} text={show === "open" ? "Avvik vaskerne melder i vaskeappen dukker opp her, med bilder." : undefined} />}
        <ul className="divide-y divide-sand-100">
          {list.map((i) => (
            <li key={i.id} className="py-3">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={sevTone[i.severity]}>{i.severity === "høy" && <AlertTriangle className="h-3 w-3" />}{sevLabel[i.severity]}</Badge>
                    <span className="text-sm font-medium">{i.propertyName}</span>
                    {i.followupTaskId && <Badge tone="blue"><Wrench className="h-3 w-3" />Oppgave laget</Badge>}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{i.text}</p>
                  <p className="mt-0.5 text-xs text-muted">Meldt av {i.reportedBy || "vasker"} {dato(i.createdAt, true)}{i.resolvedAt ? ` · løst ${dato(i.resolvedAt, true)}` : ""}</p>
                  {i.photos.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {i.photos.map((ph) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <button key={ph.id} onClick={() => setZoom(ph.url)} aria-label="Vis bilde"><img src={ph.url} alt="" className="h-16 w-16 rounded-lg object-cover ring-1 ring-sand-200" /></button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {i.taskId && <Button size="sm" variant="ghost" onClick={() => onOpenProof(i.taskId!)}>Se vaskerapport</Button>}
                  {i.status === "open" && !i.followupTaskId && i.propertyId && <Button size="sm" disabled={busy !== null} onClick={() => setFollowup({ id: i.id, assignee: "" })}><Wrench className="h-3.5 w-3.5" />Lag oppfølgingsoppgave</Button>}
                  {i.status === "open" ? (
                    <Button size="sm" variant="primary" disabled={busy !== null} onClick={() => void act(`r${i.id}`, () => setIssueResolvedAction(i.id, true))}><Check className="h-3.5 w-3.5" />Marker som løst</Button>
                  ) : (
                    <Button size="sm" disabled={busy !== null} onClick={() => void act(`o${i.id}`, () => setIssueResolvedAction(i.id, false))}>Åpne igjen</Button>
                  )}
                </div>
              </div>
              {followup?.id === i.id && (
                <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
                  <label className="text-xs font-medium text-muted">Hvem skal fikse det?
                    <select value={followup.assignee} onChange={(e) => setFollowup({ ...followup, assignee: e.target.value })} className={clsx(input, "mt-1 w-56")}>
                      <option value="">Ikke tildelt</option>
                      {people.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <Button size="sm" variant="primary" disabled={busy !== null} onClick={() => void act(`f${i.id}`, () => createFollowupTaskAction(i.id, { assignee: followup.assignee })).then(() => setFollowup(null))}>Lag vedlikeholdsoppgave</Button>
                  <Button size="sm" onClick={() => setFollowup(null)}>Avbryt</Button>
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
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4" onClick={onClose} role="dialog" aria-label="Bilde">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" className="max-h-full max-w-full rounded-xl" />
      <button onClick={onClose} className="absolute right-4 top-4 rounded-full bg-white/90 p-2" aria-label="Lukk"><X className="h-4 w-4" /></button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vaskerapporter og bevis på vask
// ---------------------------------------------------------------------------

export function ReportsPanel({ data, onOpenProof, onOpenBooking }: { data: CleaningData; onOpenProof: (taskId: string) => void; onOpenBooking: (bookingId: string) => void }) {
  return (
    <Card>
      <CardHeader title="Vaskerapporter" />
      <div className="px-5 pb-5">
        <p className="mb-3 text-sm text-muted">Bilder, sjekkliste, tidsbruk og avvik fra vaskeappen. Åpne en rapport for å se bevis på utført vask for oppholdet.</p>
        {data.proofs.length === 0 ? (
          <Empty icon={<Camera className="h-6 w-6" />} title="Ingen vaskerapporter ennå" text="Når en vasker starter en oppgave i vaskeappen, kommer rapporten hit." />
        ) : (
          <ul className="divide-y divide-sand-100">
            {data.proofs.map((r) => (
              <li key={r.taskId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.propertyName} · {r.title}</p>
                  <p className="text-xs text-muted">{dato(r.day)} · {r.cleanerName}{r.finishedAt ? ` · ferdig ${dato(r.finishedAt, true)}` : " · pågår"}</p>
                </div>
                <span className="flex items-center gap-1 text-xs text-muted"><Camera className="h-3.5 w-3.5" />{r.photos}</span>
                <span className="flex items-center gap-1 text-xs text-muted"><Clock className="h-3.5 w-3.5" />{r.minutes === null ? "–" : formatMinutes(r.minutes)}</span>
                {r.openIssues > 0 && <Badge tone="amber">{r.openIssues} åpne avvik</Badge>}
                <Button size="sm" onClick={() => (r.bookingId ? onOpenBooking(r.bookingId) : onOpenProof(r.taskId))}>{r.bookingId ? "Bevis på vask" : "Åpne rapport"}</Button>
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
  const photos = proof.photos.filter((p) => !p.issueId);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><p className="text-xs text-muted">Vasker</p><p className="font-medium">{proof.cleanerName || "Ikke tildelt"}</p></div>
        <div><p className="text-xs text-muted">Startet</p><p className="font-medium">{proof.startedAt ? dato(proof.startedAt, true) : "Ikke startet"}</p></div>
        <div><p className="text-xs text-muted">Ferdig</p><p className="font-medium">{proof.finishedAt ? dato(proof.finishedAt, true) : "Ikke ferdig"}</p></div>
        <div><p className="text-xs text-muted">Tidsbruk</p><p className="font-medium">{proof.minutes === null ? "–" : formatMinutes(proof.minutes)}</p></div>
      </div>
      <div>
        <p className="text-xs font-medium text-muted">Bilder ({photos.length})</p>
        {photos.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Ingen bilder er lastet opp.</p>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((ph) => (
              <button key={ph.id} onClick={() => setZoom(ph.url)} className="group relative" aria-label="Vis bilde">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.url} alt="" className="aspect-square w-full rounded-lg object-cover ring-1 ring-sand-200" />
                <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/50 px-1.5 py-0.5 text-left text-[10px] text-white">{dato(ph.at, true)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="text-xs font-medium text-muted">Sjekkliste ({done}/{proof.checklist.length})</p>
        {proof.checklist.length === 0 && <p className="mt-1 text-sm text-muted">Oppgaven har ingen sjekkliste.</p>}
        <ul className="mt-1 space-y-1">
          {proof.checklist.map((c, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              <span className={clsx("flex h-4 w-4 items-center justify-center rounded", c.done ? "bg-emerald-600 text-white" : "ring-1 ring-sand-300")}>{c.done && <Check className="h-3 w-3" />}</span>
              <span className={clsx(!c.done && "text-muted")}>{c.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-xs font-medium text-muted">Avvik ({proof.issues.length})</p>
        {proof.issues.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Ingen avvik meldt.</p>
        ) : (
          <ul className="mt-1 space-y-2">
            {proof.issues.map((i) => (
              <li key={i.id} className="rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-sand-200">
                <div className="flex flex-wrap items-center gap-1.5"><Badge tone={sevTone[i.severity]}>{sevLabel[i.severity]}</Badge><Badge tone={i.status === "open" ? "amber" : "green"}>{i.status === "open" ? "Åpen" : "Løst"}</Badge></div>
                <p className="mt-1 whitespace-pre-wrap">{i.text}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {proof.photos.filter((ph) => ph.issueId === i.id).map((ph) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <button key={ph.id} onClick={() => setZoom(ph.url)} aria-label="Vis bilde"><img src={ph.url} alt="" className="h-16 w-16 rounded-lg object-cover ring-1 ring-sand-200" /></button>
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
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Vaskerapport">
        <div className="flex items-start justify-between gap-3 border-b border-sand-200 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold">{bookingId ? "Bevis på vask" : "Vaskerapport"}</h2>
            <p className="text-xs text-muted">{[first?.propertyName, booking?.code ? `booking ${booking.code}` : null, first ? dato(first.day) : null].filter(Boolean).join(" · ")}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-6 p-6">
          <ErrorLine text={error} />
          {!proofs && !error && <p className="text-sm text-muted">Henter rapport …</p>}
          {proofs?.length === 0 && <p className="text-sm text-muted">{bookingId ? "Det finnes ingen vaskeoppgave for dette oppholdet." : "Fant ikke oppgaven."}</p>}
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
    return { id: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: new Intl.DateTimeFormat("nb-NO", { month: "long", year: "numeric" }).format(d) };
  });
}

export function PayoutsPanel() {
  const { today } = useData();
  const months = useMemo(() => monthOptions(today), [today]);
  const [month, setMonth] = useState(months[0].id);
  const [rows, setRows] = useState<PayoutRow[] | null>(null);
  const [csv, setCsv] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setRows(null);
    void payoutsAction(month).then((r) => {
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
  }, [month]);
  const download = () => {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `utbetaling-vaskere-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const total = (rows ?? []).reduce((s, r) => s + r.amount, 0);
  return (
    <Card>
      <CardHeader
        title="Utbetaling til vaskere"
        action={
          <div className="flex items-center gap-2">
            <select value={month} onChange={(e) => setMonth(e.target.value)} className={clsx(input, "w-44 capitalize")} aria-label="Måned">
              {months.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <Button size="sm" onClick={download} disabled={!rows || rows.length === 0}><Download className="h-3.5 w-3.5" />CSV</Button>
          </div>
        }
      />
      <div className="px-5 pb-5">
        <p className="mb-3 text-sm text-muted">Ferdige oppgaver i måneden. Vaskere med timesats får registrert tid i vaskeappen ganger timesats. Andre får eiendommens sats per vask. Satsene legger du inn under Vaskere.</p>
        <ErrorLine text={error} />
        {!rows && !error && <p className="text-sm text-muted">Regner ut …</p>}
        {rows && rows.length === 0 && <Empty icon={<ClipboardCheck className="h-6 w-6" />} title="Ingen ferdige oppgaver denne måneden" />}
        {rows && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs text-muted"><th className="pb-2 font-medium">Vasker</th><th className="pb-2 text-right font-medium">Oppgaver</th><th className="pb-2 text-right font-medium">Timer</th><th className="pb-2 text-right font-medium">Beløp</th><th className="pb-2 pl-4 font-medium">Merknad</th></tr></thead>
              <tbody className="divide-y divide-sand-100">
                {rows.map((r) => (
                  <tr key={r.cleanerId ?? r.name}>
                    <td className="py-2 font-medium">{r.name}{r.cleanerId === null && <span className="ml-2 text-xs font-normal text-muted">(ikke i vaskerlisten)</span>}</td>
                    <td className="py-2 text-right tabular-nums">{r.tasks}</td>
                    <td className="py-2 text-right tabular-nums">{r.minutes ? (r.minutes / 60).toLocaleString("nb-NO", { maximumFractionDigits: 1 }) : "–"}</td>
                    <td className="py-2 text-right font-medium tabular-nums">{kr(r.amount)}</td>
                    <td className="py-2 pl-4 text-xs text-muted">{r.unpriced > 0 ? `${r.unpriced} oppgaver mangler sats eller registrert tid` : r.hourlyRate !== null ? `${kr(r.hourlyRate)}/t` : "Per vask"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-sand-200"><td className="pt-2 font-semibold">Sum</td><td /><td /><td className="pt-2 text-right font-semibold tabular-nums">{kr(total)}</td><td /></tr></tfoot>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
