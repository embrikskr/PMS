"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { Button, Card } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { guestsText, type GuestsText } from "@/i18n/messages/app/guests";

/**
 * Henter en JSON-fil fra API-et og starter nedlasting. Returnerer feilmelding, eller null når det gikk bra.
 * `t` er personverntekstene på valgt språk (guestsText[locale].privacy). Norsk når den mangler.
 */
export async function downloadJson(url: string, t: Pick<GuestsText["privacy"], "errFetch" | "errFetchNetwork"> = guestsText.nb.privacy): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return body?.error ?? t.errFetch;
    }
    const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "eksport.json";
    const href = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
    return null;
  } catch {
    return t.errFetchNetwork;
  }
}

/** Kan brukeren eksportere og slette? Eier og administrator, og alle i demomodus. */
export function canHandleGdpr(mode: string, role: string): boolean {
  return mode === "demo" || role === "owner" || role === "admin";
}

export function GuestPrivacy({
  guestId,
  guestName,
  anonymized,
  hasActiveStay,
  allowed,
  demo,
}: {
  guestId: string;
  guestName: string;
  anonymized: boolean;
  /** Pågående eller kommende opphold: da kan gjesten ikke anonymiseres ennå. */
  hasActiveStay: boolean;
  allowed: boolean;
  demo: boolean;
}) {
  const router = useRouter();
  const t = guestsText[useAppT().locale].privacy;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"export" | "erase" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onExport() {
    setError(null);
    setBusy("export");
    setError(await downloadJson(`/api/gdpr/guests/${encodeURIComponent(guestId)}/export`, t));
    setBusy(null);
  }

  async function onErase() {
    setError(null);
    setBusy("erase");
    try {
      const res = await fetch(`/api/gdpr/guests/${encodeURIComponent(guestId)}/anonymize`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? t.errErase);
      } else {
        setDone(true);
        setOpen(false);
        router.refresh();
      }
    } catch {
      setError(t.errEraseNetwork);
    }
    setBusy(null);
  }

  const erased = anonymized || done;

  return (
    <Card className="p-5">
      <p className="flex items-center gap-1.5 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-fjord-500" />{t.title}</p>
      {erased ? (
        <p className="mt-1 text-xs text-muted">
          {t.erasedText}
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted">
          {t.intro}
        </p>
      )}
      {!allowed ? (
        <p className="mt-3 text-xs text-muted">{t.notAllowed}</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={onExport} disabled={busy !== null}>
            <Download className="h-3.5 w-3.5" />
            {busy === "export" ? t.exporting : t.exportData}
          </Button>
          {!erased && (
            <Button size="sm" variant="ghost" onClick={() => { setError(null); setOpen(true); }} disabled={busy !== null}>
              <Trash2 className="h-3.5 w-3.5" />
              {t.erase}
            </Button>
          )}
        </div>
      )}
      {error && !open && <p role="alert" className="mt-3 text-xs text-red-600">{error}</p>}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-fjord-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="gdpr-erase-title">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="gdpr-erase-title" className="font-display text-lg font-semibold text-fjord-900">{t.dialogTitle(guestName)}</h2>
            <div className="mt-3 space-y-3 text-sm text-ink/80">
              <p>{t.dialogRemoves}</p>
              <p>{t.dialogKeeps}</p>
              <p className="font-medium text-ink">{t.irreversible}</p>
              {hasActiveStay && (
                <p className="rounded-xl bg-sol-50 p-3 text-xs text-sol-600 ring-1 ring-sol-200">
                  {t.activeStay}
                </p>
              )}
              {demo && <p className="text-xs text-muted">{t.demo}</p>}
              {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button onClick={() => setOpen(false)} disabled={busy !== null}>{t.cancel}</Button>
              <button
                type="button"
                onClick={onErase}
                disabled={busy !== null || hasActiveStay}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-xl bg-red-600 px-3.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === "erase" ? t.erasing : t.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
