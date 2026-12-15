"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, MessageCircle, Sparkles, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { joinHref } from "@/lib/features";
import { chatText } from "./chat-text";
import { LocalLink } from "./LocalLink";

type Turn = { role: "user" | "assistant"; text: string; links?: boolean };

const SEEN_KEY = "fjordly_chat_seen";
/** Hvor lenge besøkende må ha vært inne før vinduet åpner seg selv. */
const OPEN_AFTER_MS = 15_000;
/** Sider der besøkende allerede fyller ut et skjema: der åpner vi ikke av oss selv. */
const QUIET = ["/bli-kunde", "/demo", "/kontakt"];

/** Gjør /stier i svaret til lenker, resten vises som ren tekst. */
function withLinks(text: string) {
  return text.split(/(\/(?:bli-kunde|demo|kontakt|hjelp|priser|funksjoner|personvern)\b)/g).map((part, i) =>
    part.startsWith("/") && i % 2 === 1 ? (
      <LocalLink key={i} href={part} className="font-medium text-fjord-700 underline underline-offset-2">
        {part}
      </LocalLink>
    ) : (
      part
    ),
  );
}

/**
 * Chat-vinduet nede til høyre på nettsiden. Åpner seg selv én gang per besøk
 * etter en liten stund (bare på større skjermer), ellers via knappen.
 */
export function SiteChat() {
  const { locale, t } = useI18n();
  const c = chatText[locale];
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (QUIET.some((p) => pathname.endsWith(p))) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    if (seen || !window.matchMedia("(min-width: 768px)").matches) return;
    const timer = window.setTimeout(() => {
      setOpen(true);
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {}
    }, OPEN_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [turns, busy]);

  // Lukk når man klikker utenfor vinduet eller trykker Escape.
  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) toggle(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") toggle(false);
    }
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle(next: boolean) {
    setOpen(next);
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const text = value.trim();
    if (!text || busy) return;
    const next: Turn[] = [...turns, { role: "user", text }];
    setTurns(next);
    setValue("");
    setBusy(true);
    let reply: Turn;
    try {
      const res = await fetch("/api/site-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, messages: next.map(({ role, text: tx }) => ({ role, text: tx })) }),
      });
      if (res.status === 429) reply = { role: "assistant", text: c.busy };
      else if (!res.ok) reply = { role: "assistant", text: c.error, links: true };
      else {
        const data = (await res.json()) as { text?: string; source?: string };
        reply = data.text ? { role: "assistant", text: data.text, links: data.source !== "ai" } : { role: "assistant", text: c.noAnswer, links: true };
      }
    } catch {
      reply = { role: "assistant", text: c.error, links: true };
    }
    setTurns([...next, reply]);
    setBusy(false);
  }

  const actions = (
    <div className="mt-3 flex flex-col gap-2">
      <LocalLink href={joinHref} className="rounded-lg bg-fjord-950 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-fjord-800">
        {t.common.getStarted}
      </LocalLink>
      <LocalLink href="/kontakt" className="rounded-lg border border-fjord-800/25 px-4 py-2 text-center text-sm font-semibold text-fjord-800 hover:bg-tint">
        {c.contact}
      </LocalLink>
    </div>
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => toggle(true)}
        aria-label={c.open}
        className="fixed right-4 bottom-4 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-fjord-800 text-white shadow-lg hover:bg-fjord-700 sm:right-6 sm:bottom-6"
      >
        <MessageCircle className="h-6 w-6" aria-hidden="true" />
      </button>
    );
  }

  return (
    <section
      ref={boxRef}
      aria-label={c.open}
      className="fixed right-3 bottom-3 z-40 flex max-h-[min(34rem,calc(100dvh-1.5rem))] w-[min(22rem,calc(100vw-1.5rem))] flex-col rounded-2xl border border-fjord-900/10 bg-white shadow-xl sm:right-6 sm:bottom-6"
    >
      <header className="flex items-center gap-3 px-4 pt-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint">
          <Sparkles className="h-5 w-5 text-fjord-800" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-tight font-semibold text-fjord-950">Polaris AI</p>
          <p className="text-xs text-fjord-900/60">{c.role}</p>
        </div>
        <button type="button" onClick={() => toggle(false)} aria-label={c.close} className="rounded-lg p-1.5 text-fjord-900/60 hover:bg-tint hover:text-fjord-950">
          <X className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </header>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-1" aria-live="polite">
        <p className="text-[15px] leading-relaxed text-fjord-950">{c.greeting}</p>
        {turns.length === 0 && actions}
        {turns.map((turn, i) =>
          turn.role === "user" ? (
            <p key={i} className="mt-3 ml-8 rounded-xl bg-fjord-800 px-3 py-2 text-sm leading-relaxed text-white">
              {turn.text}
            </p>
          ) : (
            <div key={i} className="mt-3 mr-4">
              <p className="rounded-xl bg-tint px-3 py-2 text-sm leading-relaxed whitespace-pre-line text-fjord-950">{withLinks(turn.text)}</p>
              {turn.links && i === turns.length - 1 && actions}
            </div>
          ),
        )}
        {busy && <p className="mt-3 text-sm text-fjord-900/60">{c.typing}</p>}
      </div>

      <form onSubmit={ask} className="mx-4 mt-3 flex items-center gap-2 rounded-lg border border-fjord-900/20 px-3 py-1.5 focus-within:border-fjord-700">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={500}
          placeholder={c.placeholder}
          aria-label={c.placeholder}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-fjord-950 outline-none placeholder:text-fjord-900/50"
        />
        <button
          type="submit"
          disabled={busy || !value.trim()}
          aria-label={c.send}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fjord-800 text-white disabled:bg-fjord-900/15 disabled:text-fjord-900/40"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
      <p className="px-4 pt-2 pb-3 text-center text-[11px] leading-snug text-fjord-900/55">
        {c.note}{" "}
        <LocalLink href="/personvern" className="underline underline-offset-2">
          {c.privacy}
        </LocalLink>
      </p>
    </section>
  );
}
