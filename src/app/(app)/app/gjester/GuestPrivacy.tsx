"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { Button, Card } from "@/components/app/ui";

/** Henter en JSON-fil fra API-et og starter nedlasting. Returnerer feilmelding, eller null når det gikk bra. */
export async function downloadJson(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return body?.error ?? "Kunne ikke hente dataene. Prøv igjen.";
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
    return "Kunne ikke hente dataene. Sjekk nettforbindelsen og prøv igjen.";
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
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"export" | "erase" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onExport() {
    setError(null);
    setBusy("export");
    setError(await downloadJson(`/api/gdpr/guests/${encodeURIComponent(guestId)}/export`));
    setBusy(null);
  }

  async function onErase() {
    setError(null);
    setBusy("erase");
    try {
      const res = await fetch(`/api/gdpr/guests/${encodeURIComponent(guestId)}/anonymize`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Kunne ikke anonymisere gjesten. Ingenting er endret.");
      } else {
        setDone(true);
        setOpen(false);
        router.refresh();
      }
    } catch {
      setError("Kunne ikke anonymisere gjesten. Sjekk nettforbindelsen og prøv igjen.");
    }
    setBusy(null);
  }

  const erased = anonymized || done;

  return (
    <Card className="p-5">
      <p className="flex items-center gap-1.5 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-fjord-500" />Personvern</p>
      {erased ? (
        <p className="mt-1 text-xs text-muted">
          Gjesten er anonymisert. Navn, kontaktopplysninger, notater og meldinger er fjernet. Bookinger og beløp er beholdt for regnskapet.
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted">
          Ber gjesten om innsyn eller sletting, kan du laste ned alt som er lagret, eller anonymisere gjesten.
        </p>
      )}
      {!allowed ? (
        <p className="mt-3 text-xs text-muted">Bare eier og administrator kan eksportere eller slette gjestedata.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={onExport} disabled={busy !== null}>
            <Download className="h-3.5 w-3.5" />
            {busy === "export" ? "Henter …" : "Eksporter data"}
          </Button>
          {!erased && (
            <Button size="sm" variant="ghost" onClick={() => { setError(null); setOpen(true); }} disabled={busy !== null}>
              <Trash2 className="h-3.5 w-3.5" />
              Slett/anonymiser gjest
            </Button>
          )}
        </div>
      )}
      {error && !open && <p role="alert" className="mt-3 text-xs text-red-600">{error}</p>}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-fjord-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="gdpr-erase-title">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="gdpr-erase-title" className="font-display text-lg font-semibold text-fjord-900">Anonymisere {guestName}?</h2>
            <div className="mt-3 space-y-3 text-sm text-ink/80">
              <p>Dette fjerner navn, e-post, telefon, notater og merker på gjesten, og innholdet i alle meldinger med gjesten.</p>
              <p>
                Bookingene og beløpene beholdes uten navn. Bokføringsloven krever at regnskapsmateriale oppbevares i fem år, og fakturaer som allerede er laget, endres ikke.
              </p>
              <p className="font-medium text-ink">Dette kan ikke angres.</p>
              {hasActiveStay && (
                <p className="rounded-xl bg-sol-50 p-3 text-xs text-sol-600 ring-1 ring-sol-200">
                  Gjesten har et pågående eller kommende opphold. Opplysningene trengs for å gjennomføre oppholdet, så gjesten kan ikke anonymiseres før oppholdet er over eller avbestilt.
                </p>
              )}
              {demo && <p className="text-xs text-muted">Demomodus: endringen gjelder bare demodata i minnet og forsvinner ved omstart.</p>}
              {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button onClick={() => setOpen(false)} disabled={busy !== null}>Avbryt</Button>
              <button
                type="button"
                onClick={onErase}
                disabled={busy !== null || hasActiveStay}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-xl bg-red-600 px-3.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === "erase" ? "Anonymiserer …" : "Anonymiser gjest"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
