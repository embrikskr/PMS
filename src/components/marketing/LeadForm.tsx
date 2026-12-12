"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "@/i18n/client";

type Field = { name: string; label: string; type?: "text" | "email" | "tel" | "number" | "textarea" | "select"; options?: string[]; required?: boolean; half?: boolean };
type Kind = "kontakt" | "demo" | "tilbud" | "partner";

/**
 * Skjema for kontakt, demo, tilbud og partnere. Sender til /api/leads, som lagrer henvendelsen
 * og varsler oss på e-post. «Takk» vises bare når serveren har bekreftet at den er tatt imot.
 */
export function LeadForm({
  kind,
  fields,
  submitLabel,
  success,
  defaults,
  hidden,
}: {
  kind: Kind;
  fields: Field[];
  submitLabel: string;
  success: string;
  /** Forhåndsvalgte verdier, f.eks. emne fra lenken. */
  defaults?: Record<string, string>;
  /** Ekstra verdier som sendes med uten å vises. */
  hidden?: Record<string, string>;
}) {
  const { locale } = useI18n();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  if (state === "sent")
    return (
      <div className="flex flex-col items-center rounded-lg bg-white p-10 text-center ring-1 ring-fjord-800/10" role="status">
        <CheckCircle2 className="h-12 w-12 text-fjord-500" aria-hidden />
        <p className="mt-4 font-display text-2xl font-semibold text-fjord-900">Takk!</p>
        <p className="mt-2 max-w-sm text-muted">{success}</p>
      </div>
    );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const data: Record<string, string> = { ...hidden, kind, locale };
    new FormData(e.currentTarget).forEach((v, k) => {
      if (typeof v === "string") data[k] = v;
    });
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
      if (res.ok) {
        setState("sent");
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Vi fikk ikke sendt skjemaet. Prøv igjen om litt.");
    } catch {
      setError("Vi fikk ikke kontakt med serveren. Sjekk nettforbindelsen og prøv igjen.");
    }
    setState("idle");
  }

  const input = "mt-1.5 w-full rounded-lg bg-sand-50 px-4 py-3 text-ink ring-1 ring-fjord-800/10 outline-none focus:bg-white focus:ring-2 focus:ring-fjord-500";
  return (
    <form onSubmit={onSubmit} className="grid gap-5 rounded-lg bg-white p-7 ring-1 ring-fjord-800/10 sm:grid-cols-2 sm:p-9">
      {fields.map((f) => (
        <label key={f.name} className={f.half ? "block" : "block sm:col-span-2"}>
          <span className="text-sm font-medium text-fjord-900">
            {f.label}
            {f.required && <span className="text-sol-600"> *</span>}
          </span>
          {f.type === "textarea" ? (
            <textarea name={f.name} required={f.required} rows={4} maxLength={4000} className={input} />
          ) : f.type === "select" ? (
            <select name={f.name} required={f.required} className={input} defaultValue={f.options?.includes(defaults?.[f.name] ?? "") ? defaults?.[f.name] : ""}>
              <option value="" disabled>Velg …</option>
              {f.options?.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input
              name={f.name}
              type={f.type ?? "text"}
              required={f.required}
              maxLength={f.type === "number" ? undefined : 250}
              min={f.type === "number" ? 1 : undefined}
              max={f.type === "number" ? 10000 : undefined}
              step={f.type === "number" ? 1 : undefined}
              inputMode={f.type === "number" ? "numeric" : undefined}
              defaultValue={defaults?.[f.name]}
              className={input}
            />
          )}
        </label>
      ))}
      {/* Skjult felt som bare roboter fyller ut. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Nettside
          <input name="nettside" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="sm:col-span-2">
        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" disabled={state === "sending"} className="w-full rounded-lg bg-fjord-800 px-6 py-3.5 font-medium text-white hover:bg-fjord-700 disabled:opacity-60">
          {state === "sending" ? "Sender …" : submitLabel}
        </button>
        <p className="mt-3 text-center text-xs text-muted">
          Vi bruker opplysningene bare til å svare deg. Les <a href="/personvern" className="underline">personvernerklæringen</a>.
        </p>
      </div>
    </form>
  );
}
