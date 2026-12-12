"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { sendContactMessage } from "@/app/s/[site]/kontakt/actions";

export interface ContactLabels {
  title: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  send: string;
  sending: string;
  sent: string;
  failed: string;
}

/** Kontaktskjema som sender e-post til verten. Viser ekte feil når sendingen ikke går. */
export function ContactForm({ site, lang, labels }: { site: string; lang: string; labels: ContactLabels }) {
  const [state, setState] = useState<{ status: "idle" | "sending" | "sent" | "error"; error?: string }>({ status: "idle" });
  const field = "mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--fg)] outline-none focus:border-[var(--p)]";
  const lab = "block text-sm font-medium";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setState({ status: "sending" });
    try {
      const r = await sendContactMessage(site, lang, {
        name: String(data.get("name") ?? ""),
        email: String(data.get("email") ?? ""),
        phone: String(data.get("phone") ?? ""),
        message: String(data.get("message") ?? ""),
        trap: String(data.get("company_website") ?? ""),
      });
      if (r.ok) {
        form.reset();
        setState({ status: "sent" });
      } else setState({ status: "error", error: r.error });
    } catch {
      setState({ status: "error", error: labels.failed });
    }
  }

  if (state.status === "sent") {
    return (
      <p role="status" className="mt-10 rounded-xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm">
        {labels.sent}
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="mt-10 rounded-xl border border-[var(--line)] bg-[var(--card)] p-6">
      <h2 className="text-lg font-semibold">{labels.title}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className={lab}>
          {labels.name}
          <input name="name" required minLength={2} maxLength={100} autoComplete="name" className={field} />
        </label>
        <label className={lab}>
          {labels.email}
          <input name="email" type="email" required maxLength={200} autoComplete="email" className={field} />
        </label>
        <label className={`${lab} sm:col-span-2`}>
          {labels.phone}
          <input name="phone" type="tel" maxLength={40} autoComplete="tel" className={field} />
        </label>
        <label className={`${lab} sm:col-span-2`}>
          {labels.message}
          <textarea name="message" required minLength={5} maxLength={4000} rows={5} className={field} />
        </label>
      </div>
      {/* Honningkrukke: skjult for mennesker, roboter fyller den ut. */}
      <div aria-hidden className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.status === "error" && (
        <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button disabled={state.status === "sending"} className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--p)] px-5 py-3 text-sm font-semibold text-[var(--on-p)] hover:opacity-90 disabled:opacity-60">
        {state.status === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
        {state.status === "sending" ? labels.sending : labels.send}
      </button>
    </form>
  );
}
