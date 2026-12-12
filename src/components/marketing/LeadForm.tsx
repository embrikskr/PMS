"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

type Field = { name: string; label: string; type?: "text" | "email" | "tel" | "number" | "textarea" | "select"; options?: string[]; required?: boolean; half?: boolean };

/**
 * Enkelt skjema for kontakt, demo og pilotsøknad.
 * TODO: send til Supabase/e-post når backend er på plass. Nå vises bare en bekreftelse.
 */
export function LeadForm({ fields, submitLabel, success }: { fields: Field[]; submitLabel: string; success: string }) {
  const [sent, setSent] = useState(false);
  if (sent)
    return (
      <div className="flex flex-col items-center rounded-3xl bg-white p-10 text-center ring-1 ring-fjord-800/10">
        <CheckCircle2 className="h-12 w-12 text-fjord-500" aria-hidden />
        <p className="mt-4 font-display text-2xl font-semibold text-fjord-900">Takk!</p>
        <p className="mt-2 max-w-sm text-muted">{success}</p>
      </div>
    );
  const input = "mt-1.5 w-full rounded-xl bg-sand-50 px-4 py-3 text-ink ring-1 ring-fjord-800/10 outline-none focus:bg-white focus:ring-2 focus:ring-fjord-500";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
      }}
      className="grid gap-5 rounded-3xl bg-white p-7 ring-1 ring-fjord-800/10 sm:grid-cols-2 sm:p-9"
    >
      {fields.map((f) => (
        <label key={f.name} className={f.half ? "block" : "block sm:col-span-2"}>
          <span className="text-sm font-medium text-fjord-900">
            {f.label}
            {f.required && <span className="text-sol-600"> *</span>}
          </span>
          {f.type === "textarea" ? (
            <textarea name={f.name} required={f.required} rows={4} className={input} />
          ) : f.type === "select" ? (
            <select name={f.name} required={f.required} className={input} defaultValue="">
              <option value="" disabled>Velg …</option>
              {f.options?.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input name={f.name} type={f.type ?? "text"} required={f.required} className={input} />
          )}
        </label>
      ))}
      <div className="sm:col-span-2">
        <button type="submit" className="w-full rounded-full bg-fjord-800 px-6 py-3.5 font-medium text-white hover:bg-fjord-700">
          {submitLabel}
        </button>
        <p className="mt-3 text-center text-xs text-muted">
          Vi bruker opplysningene bare til å svare deg. Les <a href="/personvern" className="underline">personvernerklæringen</a>.
        </p>
      </div>
    </form>
  );
}
