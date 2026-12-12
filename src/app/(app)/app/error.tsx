"use client";
/** Feilside for dashbordet: vennlig melding, «Prøv igjen», og feilen meldes til feilvarslingen. */
import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Button, Card } from "@/components/app/ui";
import { reportClientErrorAction } from "./actions";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const path = usePathname();
  useEffect(() => {
    // Ingen persondata: bare melding, digest og sti.
    reportClientErrorAction({ message: error.message || "Ukjent feil i dashbordet", digest: error.digest, path }).catch(() => {});
  }, [error, path]);
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <p className="font-display text-xl font-semibold">Noe gikk galt</p>
      <p className="mt-2 text-sm text-muted">Siden kunne ikke vises. Det du har lagret er trygt. Prøv igjen, og gi oss beskjed hvis det fortsetter.</p>
      {error.digest && <p className="mt-2 text-xs text-muted">Feilkode: {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="primary" onClick={reset}>Prøv igjen</Button>
        <Link href="/app"><Button>Til oversikten</Button></Link>
      </div>
    </Card>
  );
}
