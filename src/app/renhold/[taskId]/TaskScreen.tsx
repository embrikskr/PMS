"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertTriangle, ArrowLeft, Camera, Check, CheckCircle2, Flame, KeyRound, Loader2, MapPin, Play, Users, Zap } from "lucide-react";
import type { taskDetail } from "@/lib/staff/service";

type Detail = Awaited<ReturnType<typeof taskDetail>>;

/** Datoer uten klokkeslett (midnatt UTC) vises som bare dag. */
const time = (iso: string) => {
  const d = new Date(iso);
  const dateOnly = d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
  return new Intl.DateTimeFormat("nb-NO", { timeZone: "Europe/Oslo", weekday: "short", day: "numeric", month: "short", ...(dateOnly ? {} : { hour: "2-digit", minute: "2-digit" }) }).format(d);
};

/** Skalerer bildet ned på telefonen før opplasting (maks 1280 px, JPEG). */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

export function TaskScreen({ token, detail }: { token: string; detail: Detail }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [issue, setIssue] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [kwh, setKwh] = useState("");
  const [showCode, setShowCode] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { task, property, nextArrival, report, cabin } = detail;
  const done = task.status === "done";
  const left = task.checklist.filter((c) => !c.done).length;

  async function send(key: string, action: unknown, ok?: string) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(`/api/renhold/${task.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: token, action }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Noe gikk galt");
      if (ok) {
        setToast(ok);
        setTimeout(() => setToast(null), 2500);
      }
      router.refresh();
      return data;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-md pb-28">
      <div className="relative h-44">
        {property.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={property.image} alt="" className="h-full w-full bg-fjord-200 object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/30" />
        <Link href={`/renhold?t=${encodeURIComponent(token)}`} className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full bg-white/90" aria-label="Tilbake">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="absolute bottom-3 left-4 right-4 text-white">
          <p className="text-xs opacity-80">{property.name}</p>
          <h1 className="text-xl font-semibold leading-tight">{task.title}</h1>
          <p className="text-xs opacity-80">Frist {time(task.due)}</p>
        </div>
      </div>

      <div className="space-y-4 px-4 py-4">
        {detail.sameDayTurnover && (
          <p className="flex items-center gap-2 rounded-xl bg-sol-50 px-3 py-2 text-sm font-medium text-sol-600">
            <AlertTriangle className="h-4 w-4" /> Ny gjest samme dag. Ferdig før kl. {property.checkInTime}.
          </p>
        )}

        <section className="grid grid-cols-2 gap-2">
          {detail.doorCodes.length > 0 ? (
            <button onClick={() => setShowCode((v) => !v)} className="rounded-2xl bg-white p-3 text-left ring-1 ring-sand-200">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <KeyRound className="h-3.5 w-3.5" /> Din dørkode
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tracking-widest">{showCode ? detail.doorCodes[0].code : "Vis"}</p>
            </button>
          ) : (
            <div className="rounded-2xl bg-white p-3 ring-1 ring-sand-200">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <KeyRound className="h-3.5 w-3.5" /> Inngang
              </p>
              <p className="mt-1 text-sm font-medium">{property.lockType}</p>
            </div>
          )}
          {property.mapsUrl ? (
            <a href={property.mapsUrl} target="_blank" rel="noreferrer" className="rounded-2xl bg-white p-3 ring-1 ring-sand-200">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <MapPin className="h-3.5 w-3.5" /> Veibeskrivelse
              </p>
              <p className="mt-1 text-sm font-medium">{property.city}</p>
            </a>
          ) : (
            <div />
          )}
        </section>

        {nextArrival && (
          <section className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <Users className="h-3.5 w-3.5" /> Neste gjest
            </p>
            <p className="mt-1 text-sm">
              <span className="font-medium">{nextArrival.firstName}</span> kommer {time(nextArrival.at)}, {nextArrival.guests} personer{nextArrival.children ? ` (${nextArrival.children} barn)` : ""}, {nextArrival.nights} netter.
            </p>
            {nextArrival.extras.length > 0 && (
              <ul className="mt-2 space-y-1">
                {nextArrival.extras.map((x) => (
                  <li key={x} className="flex items-center gap-2 rounded-lg bg-fjord-50 px-2.5 py-1.5 text-sm text-fjord-800">
                    <Check className="h-3.5 w-3.5" /> {x}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="rounded-2xl bg-white ring-1 ring-sand-200">
          <p className="px-4 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">Sjekkliste</p>
          <ul className="divide-y divide-sand-100">
            {task.checklist.map((c, i) => (
              <li key={i}>
                <button
                  disabled={done || busy !== null}
                  onClick={() => send(`c${i}`, { type: "check", index: i, done: !c.done })}
                  className="flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left"
                >
                  <span className={clsx("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1", c.done ? "bg-emerald-600 text-white ring-emerald-600" : "bg-white ring-sand-300")}>
                    {busy === `c${i}` ? <Loader2 className="h-4 w-4 animate-spin" /> : c.done && <Check className="h-4 w-4" />}
                  </span>
                  <span className={clsx("text-[15px]", c.done && "text-muted line-through")}>{c.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Bilder ({report.photos.length})</p>
            <button onClick={() => fileRef.current?.click()} disabled={busy !== null} className="flex h-9 items-center gap-1.5 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300">
              {busy === "photo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Ta bilde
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
                try {
                  await send("photo", { type: "photo", dataUrl: await shrink(f) }, "Bildet er lagret");
                } catch {
                  setError("Kunne ikke lese bildet");
                  setBusy(null);
                }
              }}
            />
          </div>
          {report.photos.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {report.photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.url} alt="" className="aspect-square w-full rounded-lg object-cover" />
              ))}
            </div>
          )}
        </section>

        {cabin && (
          <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-sand-200">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Hytta</p>
            {cabin.woodPerStay > 0 && (
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm">
                  <Flame className="h-4 w-4 text-sol-500" /> {cabin.woodStock} sekker ved på lager
                </p>
                <button disabled={busy !== null} onClick={() => send("wood", { type: "wood", used: cabin.woodPerStay }, `Registrert ${cabin.woodPerStay} sekk lagt fram`)} className="h-9 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300">
                  La fram {cabin.woodPerStay}
                </button>
              </div>
            )}
            {cabin.metered && (
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  send("meter", { type: "meter", kwh: Number(kwh.replace(",", ".")), phase: "ut" }, "Målerstand lagret").then(() => setKwh(""));
                }}
              >
                <Zap className="h-4 w-4 shrink-0 text-sol-500" />
                <input inputMode="decimal" required placeholder="Strømmåler (kWh)" value={kwh} onChange={(e) => setKwh(e.target.value)} className="h-10 min-w-0 flex-1 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300" />
                <button type="submit" disabled={busy !== null} className="h-10 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300">
                  Lagre
                </button>
              </form>
            )}
            {detail.usage && (
              <p className="text-xs text-muted">
                Forrige gjest brukte {detail.usage.used} kWh{detail.usage.billable > 0 ? `, ${detail.usage.billable} kWh over det inkluderte (${detail.usage.amount} kr)` : ""}.
              </p>
            )}
          </section>
        )}

        <section className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Meld avvik</p>
          <textarea value={issue} onChange={(e) => setIssue(e.target.value)} rows={2} placeholder="F.eks. tett sluk, knust glass, mangler toalettpapir" className="mt-2 w-full rounded-xl bg-white p-3 text-sm ring-1 ring-sand-300" />
          <div className="mt-2 flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="h-4 w-4" /> Haster før neste gjest
            </label>
            <button
              disabled={!issue.trim() || busy !== null}
              onClick={() =>
                send("issue", { type: "issue", text: issue, urgent }, "Avviket er sendt til vaktmester").then(() => {
                  setIssue("");
                  setUrgent(false);
                })
              }
              className="h-9 rounded-xl bg-sand-100 px-3 text-sm font-medium ring-1 ring-sand-300 disabled:opacity-50"
            >
              Send
            </button>
          </div>
          {report.issues.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-muted">
              {report.issues.map((i) => (
                <li key={i.id}>• {i.text}</li>
              ))}
            </ul>
          )}
        </section>

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-sand-200 bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto max-w-md">
          {done ? (
            <button onClick={() => send("reopen", { type: "reopen" })} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-5 w-5" /> Ferdig. Trykk for å åpne igjen
            </button>
          ) : task.status === "todo" && !report.startedAt ? (
            <button onClick={() => send("start", { type: "start" })} disabled={busy !== null} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-fjord-800 font-semibold text-white">
              {busy === "start" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />} Start oppdraget
            </button>
          ) : (
            <button onClick={() => send("done", { type: "done" }, "Bra jobba!")} disabled={busy !== null} className={clsx("flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold text-white", left === 0 ? "bg-emerald-600" : "bg-fjord-800")}>
              {busy === "done" ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
              {left === 0 ? "Meld ferdig" : `Meld ferdig (${left} igjen)`}
            </button>
          )}
        </div>
      </div>
      {toast && <div className="fixed left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-fjord-900 px-4 py-2 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
