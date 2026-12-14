"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertTriangle, ArrowLeft, Camera, Check, CheckCircle2, Clock, Flame, KeyRound, Loader2, MapPin, MessageSquareText, Play, Users, Zap } from "lucide-react";
import { checklistLabel, formatMinutes, st, STAFF_LOCALE, taskTitle, type StaffKey, type StaffLang } from "@/lib/staff/i18n";
import type { taskDetail } from "@/lib/staff/service";
import { LangPicker } from "../LangPicker";

type Detail = Awaited<ReturnType<typeof taskDetail>>;
type Severity = "lav" | "normal" | "høy";

/** Skalerer bildet ned på telefonen før opplasting (maks 1280 px, JPEG), så det går raskt på mobilnett. */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

export function TaskScreen({ lang, detail }: { lang: StaffLang; detail: Detail }) {
  const router = useRouter();
  const t = (key: StaffKey, vars?: Record<string, string | number>) => st(lang, key, vars);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [issue, setIssue] = useState("");
  const [severity, setSeverity] = useState<Severity>("normal");
  const [issuePhotos, setIssuePhotos] = useState<string[]>([]);
  const [kwh, setKwh] = useState("");
  const [showCode, setShowCode] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const issueFileRef = useRef<HTMLInputElement>(null);
  const itemFileRef = useRef<HTMLInputElement>(null);
  const [photoItem, setPhotoItem] = useState<number | null>(null);
  const { task, property, nextArrival, report, cabin } = detail;
  const done = task.status === "done";
  const left = task.checklist.filter((c) => !c.done).length + task.checklist.filter((c) => c.done && c.photo && !c.photoIds?.length).length;
  const photoUrl = new Map(report.photos.map((p) => [p.id, p.url]));
  const itemPhotoIds = new Set(task.checklist.flatMap((c) => c.photoIds ?? []));
  // Bilder av enkeltpunkter vises under punktet; her bare de andre.
  const proofPhotos = report.photos.filter((p) => !p.issueId && !itemPhotoIds.has(p.id));
  // Sjekklisten gruppert per rom (i rekkefølgen fra malen). Punkter uten rom havner i én gruppe uten overskrift.
  const rooms: { room: string | null; items: { c: (typeof task.checklist)[number]; i: number }[] }[] = [];
  task.checklist.forEach((c, i) => {
    const room = c.room ?? null;
    const g = rooms.find((r) => r.room === room) ?? (rooms.push({ room, items: [] }), rooms[rooms.length - 1]);
    g.items.push({ c, i });
  });

  const day = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat(STAFF_LOCALE[lang], { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(Date.UTC(y, m - 1, d)));
  };
  const dateTime = (iso: string) => new Intl.DateTimeFormat(STAFF_LOCALE[lang], { timeZone: "Europe/Oslo", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const clock = (iso: string) => new Intl.DateTimeFormat(STAFF_LOCALE[lang], { timeZone: "Europe/Oslo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  async function send(key: string, action: unknown, ok?: string): Promise<boolean> {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(`/api/renhold/${task.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("errGeneric"));
      if (ok) {
        setToast(ok);
        setTimeout(() => setToast(null), 2500);
      }
      router.refresh();
      return true;
    } catch (e) {
      setError((e as Error).message || t("errGeneric"));
      return false;
    } finally {
      setBusy(null);
    }
  }

  const sevOptions: { id: Severity; label: string }[] = [
    { id: "lav", label: t("sevLow") },
    { id: "normal", label: t("sevNormal") },
    { id: "høy", label: t("sevHigh") },
  ];

  return (
    <div className="mx-auto max-w-md pb-28">
      <div className="relative h-44 bg-fjord-800">
        {property.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={property.image} alt="" className="h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 bg-black/35" />
        <Link href="/renhold" className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full bg-white/90" aria-label={t("back")}>
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))]">
          <LangPicker lang={lang} dark />
        </div>
        <div className="absolute bottom-3 left-4 right-4 text-white">
          <p className="text-xs opacity-90">{property.name}</p>
          <h1 className="text-xl font-semibold leading-tight">{taskTitle(lang, task.title, task.type)}</h1>
          <p className="text-xs opacity-90">
            {t("due", { time: day(task.due) })}
            {task.type === "Vask" ? ` · ${t("from", { time: property.checkOutTime })}` : ""}
          </p>
        </div>
      </div>

      <div className="space-y-4 px-4 py-4">
        {detail.sameDayTurnover && (
          <p className="flex items-center gap-2 rounded-xl bg-sol-50 px-3 py-2 text-sm font-medium text-sol-600">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {t("sameDayTurnover", { time: property.checkInTime })}
          </p>
        )}

        <section className="grid grid-cols-2 gap-2">
          {detail.doorCode && (
            <button onClick={() => setShowCode((v) => !v)} className="rounded-2xl bg-white p-3 text-left ring-1 ring-sand-200">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <KeyRound className="h-3.5 w-3.5" /> {t("doorCode")}
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tracking-widest">{showCode ? detail.doorCode : t("show")}</p>
            </button>
          )}
          {property.mapsUrl ? (
            <a href={property.mapsUrl} target="_blank" rel="noreferrer" className={clsx("rounded-2xl bg-white p-3 ring-1 ring-sand-200", !detail.doorCode && "col-span-2")}>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <MapPin className="h-3.5 w-3.5" /> {t("directions")}
              </p>
              <p className="mt-1 text-sm font-medium">{property.address ?? property.city}</p>
            </a>
          ) : (
            (property.address || property.city) && (
              <div className={clsx("rounded-2xl bg-white p-3 ring-1 ring-sand-200", !detail.doorCode && "col-span-2")}>
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <MapPin className="h-3.5 w-3.5" /> {t("address")}
                </p>
                <p className="mt-1 text-sm font-medium">{property.address ?? property.city}</p>
              </div>
            )
          )}
        </section>

        {detail.hostNotes.length > 0 && (
          <section className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <MessageSquareText className="h-3.5 w-3.5" /> {t("hostNote")}
            </p>
            {detail.hostNotes.map((n, i) => (
              <p key={i} className="mt-1 whitespace-pre-wrap text-sm">
                {n}
              </p>
            ))}
          </section>
        )}

        <section className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <Users className="h-3.5 w-3.5" /> {t("nextGuests")}
          </p>
          {nextArrival ? (
            <>
              <p className="mt-1 text-sm">
                {t("nextArrival", { time: dateTime(nextArrival.at), n: nextArrival.guests, nights: nextArrival.nights })}
                {nextArrival.children ? ` ${t("childrenCount", { n: nextArrival.children })}` : ""}
              </p>
              {nextArrival.extras.length > 0 && (
                <>
                  <p className="mt-2 text-xs text-muted">{t("extras")}</p>
                  <ul className="mt-1 space-y-1">
                    {nextArrival.extras.map((x) => (
                      <li key={x} className="flex items-center gap-2 rounded-lg bg-fjord-50 px-2.5 py-1.5 text-sm text-fjord-800">
                        <Check className="h-3.5 w-3.5" /> {x}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <p className="mt-1 text-sm text-muted">{t("noNextArrival")}</p>
          )}
        </section>

        {task.checklist.length > 0 && (
          <section className="rounded-2xl bg-white ring-1 ring-sand-200">
            <p className="flex items-center justify-between px-4 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">
              <span>{t("checklist")}</span>
              <span className="font-normal normal-case">{task.checklist.filter((c) => c.done).length}/{task.checklist.length}</span>
            </p>
            {rooms.map((g) => (
              <div key={g.room ?? "-"}>
                {g.room && <p className="mt-2 bg-sand-50 px-4 py-1.5 text-sm font-semibold text-ink">{g.room}</p>}
                <ul className="divide-y divide-sand-100">
                  {g.items.map(({ c, i }) => {
                    const needsPhoto = Boolean(c.photo && !c.photoIds?.length);
                    return (
                      <li key={i} className="px-4 py-2">
                        <div className="flex min-h-[44px] items-center gap-3">
                          <button
                            disabled={done || busy !== null}
                            onClick={() => (needsPhoto && !c.done ? (setPhotoItem(i), itemFileRef.current?.click()) : send(`c${i}`, { type: "check", index: i, done: !c.done }))}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <span className={clsx("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1", c.done ? "bg-emerald-600 text-white ring-emerald-600" : "bg-white ring-sand-300")}>
                              {busy === `c${i}` || busy === `p${i}` ? <Loader2 className="h-4 w-4 animate-spin" /> : c.done && <Check className="h-4 w-4" />}
                            </span>
                            <span className="min-w-0">
                              <span className={clsx("block text-[15px]", c.done && "text-muted line-through")}>{checklistLabel(lang, c.label)}</span>
                              {c.photo && (
                                <span className={clsx("mt-0.5 inline-flex items-center gap-1 text-xs", needsPhoto ? "font-medium text-sol-600" : "text-emerald-700")}>
                                  <Camera className="h-3 w-3" /> {t("photoRequired")}
                                </span>
                              )}
                            </span>
                          </button>
                          {c.photo && !done && (
                            <button
                              onClick={() => {
                                setPhotoItem(i);
                                itemFileRef.current?.click();
                              }}
                              disabled={busy !== null}
                              aria-label={t("takePhoto")}
                              className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", needsPhoto ? "bg-fjord-800 text-white ring-fjord-800" : "bg-sand-100 ring-sand-300")}
                            >
                              <Camera className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        {(c.photoIds?.length ?? 0) > 0 && (
                          <div className="mt-1.5 flex gap-1.5 pl-10">
                            {c.photoIds!.map((id) =>
                              photoUrl.get(id) ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img key={id} src={photoUrl.get(id)} alt="" className="h-12 w-12 rounded-lg object-cover" />
                              ) : null,
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <input
              ref={itemFileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                const index = photoItem;
                if (!f || index === null) return;
                setBusy(`p${index}`);
                let dataUrl: string;
                try {
                  dataUrl = await shrink(f);
                } catch {
                  setError(t("photoFailed"));
                  setBusy(null);
                  return;
                }
                await send(`p${index}`, { type: "itemPhoto", index, dataUrl }, t("photoSaved"));
                setPhotoItem(null);
              }}
            />
          </section>
        )}

        <section className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("photos", { n: proofPhotos.length })}</p>
            <button onClick={() => fileRef.current?.click()} disabled={busy !== null} className="flex h-9 items-center gap-1.5 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300">
              {busy === "photo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} {t("takePhoto")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setBusy("photo");
                let dataUrl: string;
                try {
                  dataUrl = await shrink(f);
                } catch {
                  setError(t("photoFailed"));
                  setBusy(null);
                  return;
                }
                await send("photo", { type: "photo", dataUrl }, t("photoSaved"));
              }}
            />
          </div>
          {proofPhotos.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {proofPhotos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.url} alt="" className="aspect-square w-full rounded-lg object-cover" />
              ))}
            </div>
          )}
        </section>

        {cabin && (cabin.woodPerStay > 0 || cabin.metered) && (
          <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-sand-200">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("cabin")}</p>
            {cabin.woodPerStay > 0 && (
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm">
                  <Flame className="h-4 w-4 text-sol-500" /> {t("woodInStock", { n: cabin.woodStock })}
                </p>
                <button disabled={busy !== null} onClick={() => send("wood", { type: "wood", used: cabin.woodPerStay }, t("woodLogged"))} className="h-9 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300">
                  {t("putOut", { n: cabin.woodPerStay })}
                </button>
              </div>
            )}
            {cabin.metered && (
              <form
                className="flex items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await send("meter", { type: "meter", kwh: Number(kwh.replace(",", ".")), phase: "ut" }, t("meterSaved"))) setKwh("");
                }}
              >
                <Zap className="h-4 w-4 shrink-0 text-sol-500" />
                <input inputMode="decimal" required placeholder={t("meterPlaceholder")} value={kwh} onChange={(e) => setKwh(e.target.value)} className="h-10 min-w-0 flex-1 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300" />
                <button type="submit" disabled={busy !== null} className="h-10 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300">
                  {t("save")}
                </button>
              </form>
            )}
          </section>
        )}

        <section className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("reportIssue")}</p>
          <textarea value={issue} onChange={(e) => setIssue(e.target.value)} rows={2} maxLength={1000} placeholder={t("issuePlaceholder")} className="mt-2 w-full rounded-xl bg-white p-3 text-sm ring-1 ring-sand-300" />
          <p className="mt-2 text-xs text-muted">{t("severity")}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {sevOptions.map((o) => (
              <button key={o.id} type="button" onClick={() => setSeverity(o.id)} className={clsx("min-h-9 rounded-xl px-3 py-1.5 text-sm ring-1", severity === o.id ? (o.id === "høy" ? "bg-rose-600 text-white ring-rose-600" : "bg-fjord-800 text-white ring-fjord-800") : "bg-white ring-sand-300")}>
                {o.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" disabled={busy !== null || issuePhotos.length >= 3} onClick={() => issueFileRef.current?.click()} className="flex h-9 items-center gap-1.5 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300 disabled:opacity-50">
              <Camera className="h-4 w-4" /> {t("addIssuePhoto")}
              {issuePhotos.length > 0 ? ` (${issuePhotos.length})` : ""}
            </button>
            <input
              ref={issueFileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const dataUrl = await shrink(f);
                  setIssuePhotos((l) => [...l, dataUrl].slice(0, 3));
                } catch {
                  setError(t("photoFailed"));
                }
              }}
            />
            <button
              disabled={!issue.trim() || busy !== null}
              onClick={async () => {
                if (await send("issue", { type: "issue", text: issue, severity, photos: issuePhotos }, t("issueSent"))) {
                  setIssue("");
                  setSeverity("normal");
                  setIssuePhotos([]);
                }
              }}
              className="flex h-9 items-center gap-1.5 rounded-xl bg-fjord-800 px-4 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy === "issue" && <Loader2 className="h-4 w-4 animate-spin" />} {t("send")}
            </button>
          </div>
          {issuePhotos.length > 0 && (
            <div className="mt-2 flex gap-2">
              {issuePhotos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt="" className="h-14 w-14 rounded-lg object-cover" />
              ))}
            </div>
          )}
          {report.issues.length > 0 && (
            <ul className="mt-3 space-y-1.5 border-t border-sand-100 pt-3 text-sm">
              {report.issues.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-2">
                  <span className="text-ink">{i.text}</span>
                  <span className={clsx("shrink-0 rounded-md px-1.5 py-0.5 text-xs", i.status === "resolved" ? "bg-emerald-50 text-emerald-700" : i.hasTask ? "bg-fjord-50 text-fjord-800" : "bg-sand-100 text-muted")}>{t(i.status === "resolved" ? "issueResolved" : i.hasTask ? "issueHasTask" : "issueOpen")}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {report.startedAt && (
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
            <Clock className="h-3.5 w-3.5" />
            {report.minutes !== null ? t("timeSpent", { time: formatMinutes(report.minutes) }) : t("startedAt", { time: clock(report.startedAt) })}
          </p>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-sand-200 bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto max-w-md">
          {done ? (
            <button onClick={() => send("reopen", { type: "reopen" })} disabled={busy !== null} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-5 w-5" /> {t("doneReopen")}
            </button>
          ) : task.status === "todo" && !report.startedAt ? (
            <button onClick={() => send("start", { type: "start" })} disabled={busy !== null} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-fjord-800 font-semibold text-white">
              {busy === "start" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />} {t("start")}
            </button>
          ) : (
            <button onClick={() => send("done", { type: "done" }, t("wellDone"))} disabled={busy !== null} className={clsx("flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold text-white", left === 0 ? "bg-emerald-600" : "bg-fjord-800")}>
              {busy === "done" ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
              {left === 0 ? t("markDone") : t("markDoneLeft", { n: left })}
            </button>
          )}
        </div>
      </div>
      {toast && <div className="fixed left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-fjord-900 px-4 py-2 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
