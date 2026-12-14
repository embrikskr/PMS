"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle, Phone, Send, Sparkles, X } from "lucide-react";
import type { GuestLang } from "@/lib/guest-lang";
import { ggt } from "@/lib/guidebook/guest-i18n";

type Turn = { role: "guest" | "guide"; text: string; source?: "ai" | "local"; handoff?: boolean; sectionId?: string | null; sectionTitle?: string; question?: string; sent?: boolean };

/**
 * «Spør guiden»: flytende knapp nederst til høyre som åpner en liten chat. Svarene kommer fra guiden.
 * Kan ikke guiden svare, får gjesten sende spørsmålet til verten (krever personlig lenke) eller ringe.
 */
export function GuideChat({
  token,
  lang,
  keys,
  host,
  sections,
}: {
  token: string;
  lang: GuestLang;
  /** Gjestens personlige nøkkel (?b= / ?g=). Uten den kan spørsmål ikke sendes til verten herfra. */
  keys: { b?: string; g?: string } | null;
  host: { name?: string; phone?: string };
  sections: { id: string; title: string }[];
}) {
  const t = ggt(lang);
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns, busy]);

  async function ask(e?: React.FormEvent) {
    e?.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    const next = [...turns, { role: "guest" as const, text: q }];
    setTurns(next);
    setText("");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guide/${token}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang, turns: next.map((x) => ({ role: x.role, text: x.text })) }),
      });
      const json = (await res.json()) as { answer?: string | null; handoff?: boolean; sectionId?: string | null; source?: "ai" | "local" };
      if (!res.ok) throw new Error();
      setTurns((x) => [
        ...x,
        {
          role: "guide",
          text: json.answer || t.chatNoAnswer,
          source: json.source,
          handoff: json.handoff || !json.answer,
          sectionId: json.sectionId,
          sectionTitle: sections.find((s) => s.id === json.sectionId)?.title,
          question: q,
        },
      ]);
    } catch {
      setError(t.chatError);
    } finally {
      setBusy(false);
    }
  }

  async function sendToHost(i: number) {
    const turn = turns[i];
    if (!keys || !turn.question) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guide/${token}/handoff`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: turn.question, lang, ...keys }),
      });
      if (!res.ok) throw new Error();
      setTurns((x) => x.map((y, j) => (j === i ? { ...y, sent: true } : y)));
    } catch {
      setError(t.chatError);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex cursor-pointer items-center gap-2 rounded-full bg-fjord-800 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-fjord-900"
      >
        <MessageCircle className="h-4 w-4" />
        {t.chatOpen}
      </button>
    );
  }

  return (
    <div role="dialog" aria-label={t.chatTitle} className="fixed inset-x-3 bottom-3 z-40 flex max-h-[75vh] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-sand-200 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px]">
      <div className="flex items-center justify-between bg-fjord-800 px-4 py-3 text-white">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4" />
          {t.chatTitle}
        </p>
        <button type="button" onClick={() => setOpen(false)} aria-label={t.chatClose} className="cursor-pointer rounded-full p-1 hover:bg-white/15">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        <p className="rounded-xl bg-sand-50 p-3 text-ink/80">{t.chatIntro}</p>
        {turns.map((m, i) =>
          m.role === "guest" ? (
            <p key={i} className="ml-8 rounded-xl bg-fjord-700 p-3 text-white">
              {m.text}
            </p>
          ) : (
            <div key={i} className="mr-6 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
              <p className="whitespace-pre-line text-ink/90">{m.text}</p>
              {m.sectionId && m.sectionTitle && (
                <a href={`#${m.sectionId}`} onClick={() => setOpen(false)} className="mt-2 inline-block text-xs font-medium text-fjord-700 underline">
                  {t.chatSeeSection(m.sectionTitle)}
                </a>
              )}
              {m.handoff && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {keys && !m.sent && (
                    <button type="button" disabled={busy} onClick={() => sendToHost(i)} className="cursor-pointer rounded-lg bg-fjord-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-fjord-800 disabled:opacity-50">
                      {t.chatAskHost}
                    </button>
                  )}
                  {m.sent && <p className="text-xs font-medium text-emerald-700">{t.chatSent}</p>}
                  {host.phone && !m.sent && (
                    <a href={`tel:${host.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-fjord-700 ring-1 ring-sand-200">
                      <Phone className="h-3 w-3" />
                      {t.chatCallHost(host.name || host.phone)}
                    </a>
                  )}
                </div>
              )}
              <p className="mt-2 text-[10px] text-muted">{m.source === "ai" ? t.chatAiLabel : t.chatLocalLabel}</p>
            </div>
          ),
        )}
        {busy && (
          <p className="flex items-center gap-2 text-xs text-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {t.chatThinking}
          </p>
        )}
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <div ref={end} />
      </div>
      <form onSubmit={ask} className="flex gap-2 border-t border-sand-100 p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={600}
          placeholder={t.chatPlaceholder}
          aria-label={t.chatPlaceholder}
          className="h-10 min-w-0 flex-1 rounded-xl bg-sand-50 px-3 text-sm ring-1 ring-sand-200 focus:outline-none focus:ring-2 focus:ring-fjord-400"
        />
        <button type="submit" disabled={busy || !text.trim()} aria-label={t.chatSend} className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-fjord-700 text-white disabled:opacity-40">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
