"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Sparkles, X, ArrowUp, Loader2 } from "lucide-react";
import { askAi } from "@/lib/app/ai-client";

type Msg = { role: "user" | "ai"; text: string; note?: "example" | "error" };
const Ctx = createContext<{ open: (q?: string) => void }>({ open: () => {} });
export const useAiDrawer = () => useContext(Ctx);

// Spørsmål Los kan svare på ut fra vertens egne tall (belegg og inntekt per måned og eiendom).
const suggestions = [
  "Hvordan gikk forrige måned sammenlignet med måneden før?",
  "Hvilke måneder er tommest fremover?",
  "Hvilken eiendom har lavest belegg de neste tre månedene?",
  "Hvilken kanal gir flest netter?",
];

export function AiThread({ initial, compact = false }: { initial?: string; compact?: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const sentInitial = useRef(false);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setMsgs((m) => [...m, { role: "user", text }]);
    setQ("");
    setBusy(true);
    // Bare ekte svar tas med som historikk. Tallene (konteksten) hentes på serveren fra datalaget.
    const history = msgs.filter((m) => !m.note).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
    const r = await askAi("chat", { question: text, history, context: { page: typeof window !== "undefined" ? window.location.pathname : "" } });
    setMsgs((m) => [...m, { role: "ai", text: r.text || r.error || "Fikk ikke svar.", note: r.source === "ai" ? undefined : r.source === "demo" ? "example" : "error" }]);
    setBusy(false);
  }

  useEffect(() => {
    if (initial && !sentInitial.current) {
      sentInitial.current = true;
      void send(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  useEffect(() => {
    const el = end.current?.parentElement;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, busy]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {msgs.length === 0 && (
          <div className={clsx("text-center", compact ? "py-6" : "py-12")}>
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-fjord-800 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="font-display text-lg font-semibold text-fjord-900">Spør om dine egne tall</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Los svarer ut fra belegg og inntekter i bookingene dine. Los kan ikke endre noe for deg.</p>
            <div className="mt-5 grid gap-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-xl bg-sand-50 px-3 py-2 text-left text-sm text-ink ring-1 ring-sand-200 hover:bg-white hover:ring-fjord-300 cursor-pointer">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={clsx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={clsx(
                "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                m.role === "user" ? "bg-fjord-800 text-white rounded-br-md" : "bg-white ring-1 ring-sand-200 text-ink rounded-bl-md",
                m.note === "error" && "text-muted",
              )}
            >
              {m.note === "example" && <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">Eksempel</span>}
              {m.text}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-xs text-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-fjord-500" /> Los ser på tallene …
          </div>
        )}
        <div ref={end} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(q);
        }}
        className="border-t border-sand-200 p-3"
      >
        <div className="flex items-end gap-2 rounded-2xl bg-white p-1.5 ring-1 ring-sand-300 focus-within:ring-fjord-400">
          <textarea
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(q);
              }
            }}
            rows={1}
            placeholder="Spør Los …"
            className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted/70"
          />
          <button type="submit" disabled={!q.trim() || busy} aria-label="Send" className="flex h-8 w-8 items-center justify-center rounded-xl bg-fjord-800 text-white disabled:opacity-40 cursor-pointer">
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

export function AiDrawerProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [initial, setInitial] = useState<string | undefined>();
  const [key, setKey] = useState(0);
  return (
    <Ctx.Provider
      value={{
        open: (q) => {
          setInitial(q);
          if (q) setKey((k) => k + 1);
          setOpen(true);
        },
      }}
    >
      {children}
      <div className={clsx("fixed inset-0 z-[60] bg-fjord-950/30 backdrop-blur-[2px] transition", isOpen ? "opacity-100" : "pointer-events-none opacity-0")} onClick={() => setOpen(false)} />
      <aside
        className={clsx(
          "fixed inset-y-0 right-0 z-[70] flex w-full max-w-md flex-col bg-sand-50 shadow-2xl transition-transform",
          isOpen ? "translate-x-0" : "translate-x-full",
        )}
        aria-hidden={!isOpen}
      >
        <div className="flex items-center justify-between border-b border-sand-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-fjord-800 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">Los</p>
              <p className="text-[11px] text-muted">Svarer ut fra tallene dine</p>
            </div>
          </div>
          <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk">
            <X className="h-4 w-4" />
          </button>
        </div>
        <AiThread key={key} initial={initial} compact />
      </aside>
    </Ctx.Provider>
  );
}
