"use client";
/** Feilside for dashbordet: vennlig melding, «Prøv igjen», og feilen meldes til feilvarslingen. */
import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Button, Card } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { shellText } from "@/i18n/messages/app/shell";
import { reportClientErrorAction } from "./actions";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const path = usePathname();
  const t = shellText[useAppT().locale].error;
  useEffect(() => {
    // Ingen persondata: bare melding, digest og sti.
    reportClientErrorAction({ message: error.message || "Ukjent feil i dashbordet", digest: error.digest, path }).catch(() => {});
  }, [error, path]);
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <p className="font-display text-xl font-semibold">{t.title}</p>
      <p className="mt-2 text-sm text-muted">{t.text}</p>
      {error.digest && <p className="mt-2 text-xs text-muted">{t.code(error.digest)}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="primary" onClick={reset}>{t.retry}</Button>
        <Link href="/app"><Button>{t.home}</Button></Link>
      </div>
    </Card>
  );
}
