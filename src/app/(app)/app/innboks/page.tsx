"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  ArrowLeft,
  Bot,
  CalendarDays,
  Check,
  Languages,
  Paperclip,
  Search,
  Send,
  Sparkles,
  Wand2,
  Zap,
  KeyRound,
  CreditCard,
  ClipboardPlus,
  MessagesSquare,
} from "lucide-react";
import { Avatar, Badge, Button, Card, Empty, PageHeader, Photo, Tabs, Toggle } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { AiLevel } from "@/components/app/AiLevel";
import { ago, d, kr, range } from "@/lib/app/format";
import { detectLanguage, useAi } from "@/lib/app/ai-client";
import type { Conversation, Message } from "@/lib/app/types";
import { channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { markReadAction, sendMessageAction, updateOrgSettingsAction } from "../actions";

const templates = [
  { t: "Dørkode", c: "Her er dørkoden din: {kode}#. Den virker fra kl {inn} på ankomstdagen." },
  { t: "Veibeskrivelse", c: "Du finner veibeskrivelse og parkeringsinfo i gjesteguiden: guide.fjordly.no" },
  { t: "Takk for oppholdet", c: "Tusen takk for besøket! Vi setter stor pris på en anmeldelse 🙏" },
  { t: "Sen utsjekk", c: "Sen utsjekk til kl 14 koster 400 kr. Skal jeg legge det til?" },
];

function Inbox() {
  const { conversations: seed, conversationBooking, getGuest, getProperty, mode, org } = useData();
  const params = useSearchParams();
  const [convos, setConvos] = useState<Conversation[]>(seed);
  const [activeId, setActiveId] = useState<string>(params.get("c") ?? seed[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setConvos(seed), [seed]);
  const [filter, setFilter] = useState<"alle" | "ulest" | "haster">("alle");
  const [q, setQ] = useState("");
  const [mobileThread, setMobileThread] = useState(!!params.get("c"));
  // To nivåer: Forslag (utkast) eller Halvautomatisk (AI svarer selv på enkle spørsmål). Ingen full autopilot.
  const [semi, setSemiState] = useState(org.settings.ai_autopilot === true);

  async function setSemi(on: boolean) {
    setSemiState(on);
    // "auto" i backend betyr halvautomatisk: bare wifi, parkering, inn-/utsjekk og veibeskrivelse sendes selv.
    const res = await fetch("/api/autopilot/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: on ? "auto" : "draft" }) }).catch(() => null);
    if (!res?.ok) await updateOrgSettingsAction({ ai_autopilot: on });
  }

  const list = useMemo(
    () =>
      convos
        .filter((c) => (filter === "ulest" ? c.unread : filter === "haster" ? c.priority === "høy" : true))
        .filter((c) => !q || getGuest(c.guestId).name.toLowerCase().includes(q.toLowerCase())),
    [convos, filter, q, getGuest],
  );
  const active = convos.find((c) => c.id === activeId) ?? convos[0];

  function open(id: string) {
    setActiveId(id);
    setMobileThread(true);
    const c = convos.find((x) => x.id === id);
    setConvos((cs) => cs.map((c) => (c.id === id ? { ...c, unread: false } : c)));
    if (c?.unread) void markReadAction(id);
  }

  async function send(text: string, from: Message["from"] = "host") {
    const convId = active.id;
    const tempId = `new-${Date.now()}`;
    setError(null);
    setConvos((cs) =>
      cs.map((c) => (c.id === convId ? { ...c, unread: false, messages: [...c.messages, { id: tempId, from, text, at: new Date(), status: "queued" }] } : c)),
    );
    let failed: string | null = null;
    if (mode === "live") {
      // Innboks-laget sender via riktig kanal (Airbnb/Booking/e-post/SMS).
      const res = await fetch(`/api/inbox/conversations/${convId}/messages`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
      if (res && res.status !== 404) {
        if (!res.ok) failed = ((await res.json().catch(() => null)) as { message?: { error?: string } } | null)?.message?.error ?? "Sending feilet";
        setConvos((cs) => cs.map((c) => (c.id === convId ? { ...c, messages: c.messages.map((m) => (m.id === tempId ? { ...m, status: failed ? "failed" : "sent", error: failed ?? undefined } : m)) } : c)));
        if (failed) setError(failed);
        return;
      }
    }
    const r = await sendMessageAction(convId, text, from === "ai");
    if (!r.ok) failed = r.error;
    setConvos((cs) => cs.map((c) => (c.id === convId ? { ...c, messages: c.messages.map((m) => (m.id === tempId ? { ...m, status: failed ? "failed" : "sent", error: failed ?? undefined } : m)) } : c)));
    if (failed) setError(failed);
  }

  if (!active) {
    return (
      <div>
        <PageHeader title="Innboks" subtitle="Alle meldinger fra Airbnb, Booking.com, Vrbo, e-post og SMS samlet på ett sted." />
        <Empty icon={<MessagesSquare className="h-6 w-6" />} title="Ingen samtaler ennå" text="Når gjester skriver via kanalene dine eller direktebooking, dukker samtalene opp her." />
      </div>
    );
  }

  return (
    <div className="-mx-4 -my-6 lg:-mx-8 lg:-my-8">
      <div className="grid h-[calc(100vh-3.5rem)] grid-cols-1 md:grid-cols-[320px_1fr] xl:grid-cols-[340px_1fr_320px]">
        {/* Liste */}
        <aside className={clsx("flex min-h-0 flex-col border-r border-sand-200 bg-white", mobileThread && "hidden md:flex")}>
          <div className="space-y-3 border-b border-sand-200 p-4">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-xl font-semibold text-fjord-900">Innboks</h1>
              <Bot className="h-4 w-4 text-nordlys" aria-hidden />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted">AI-svar</span>
              <AiLevel
                semi={semi}
                onChange={setSemi}
                label="AI-svar"
                hints={{
                  draft: "AI skriver forslag til svar. Du leser og sender selv.",
                  semi: "AI svarer selv på enkle spørsmål som wifi, parkering og innsjekk. Alt annet venter på deg.",
                }}
              />
            </div>
            {semi && (
              <p className="-mt-1 text-[11px] leading-snug text-muted">Svarer selv på wifi, parkering, inn- og utsjekk og veibeskrivelse. Alt annet blir forslag til deg.</p>
            )}
            <div className="flex h-9 items-center gap-2 rounded-xl bg-sand-50 px-3 ring-1 ring-sand-200">
              <Search className="h-4 w-4 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Søk i samtaler" className="w-full bg-transparent text-sm outline-none" />
            </div>
            <Tabs
              value={filter}
              onChange={setFilter}
              tabs={[
                { id: "alle", label: "Alle", count: convos.length },
                { id: "ulest", label: "Ulest", count: convos.filter((c) => c.unread).length },
                { id: "haster", label: "Haster", count: convos.filter((c) => c.priority === "høy").length },
              ]}
            />
          </div>
          <ul className="flex-1 overflow-y-auto">
            {list.map((c) => {
              const g = getGuest(c.guestId);
              const p = getProperty(conversationBooking(c).propertyId);
              const last = c.messages[c.messages.length - 1];
              return (
                <li key={c.id}>
                  <button
                    onClick={() => open(c.id)}
                    className={clsx("flex w-full gap-3 border-b border-sand-100 px-4 py-3 text-left transition cursor-pointer", c.id === active.id ? "bg-fjord-50" : "hover:bg-sand-50")}
                  >
                    <div className="relative">
                      <Avatar name={g.name} color={g.avatar} size={40} />
                      <ChannelIcon channel={c.channel} size={18} className="absolute -bottom-1 -right-1" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className={clsx("truncate text-sm", c.unread ? "font-semibold" : "font-medium")}>{g.name}</p>
                        <span className="ml-auto shrink-0 text-[11px] text-muted" suppressHydrationWarning>{last ? ago(last.at) : ""}</span>
                      </div>
                      <p className="truncate text-xs text-muted">{p.nickname} · {c.topic}</p>
                      <p className={clsx("mt-0.5 truncate text-xs", c.unread ? "text-ink" : "text-muted")}>
                        {last && last.from !== "guest" && <span className="text-muted">Du: </span>}
                        {last ? (last.translated ?? last.text) : "Ingen meldinger ennå"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {c.unread && <span className="h-2 w-2 rounded-full bg-fjord-500" />}
                      {c.priority === "høy" && <Badge tone="red">Haster</Badge>}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {error && (
          <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-rose-600 px-4 py-2 text-sm text-white shadow-lg" role="alert">
            Meldingen ble ikke sendt: {error}
          </div>
        )}
        {/* Tråd */}
        <Thread key={active.id} c={active} onBack={() => setMobileThread(false)} hidden={!mobileThread} onSend={send} />

        {/* Kontekst */}
        <Context c={active} />
      </div>
    </div>
  );
}

function Thread({ c, onBack, hidden, onSend }: { c: Conversation; onBack: () => void; hidden: boolean; onSend: (t: string) => void }) {
  const { conversationBooking, getGuest, getProperty } = useData();
  const g = getGuest(c.guestId);
  const b = conversationBooking(c);
  const p = getProperty(b.propertyId);
  const [translate, setTranslate] = useState(true);
  const [draft, setDraft] = useState("");
  const ai = useAi("reply");
  const lastGuest = [...c.messages].reverse().find((m) => m.from === "guest");
  const needsReply = c.messages[c.messages.length - 1].from === "guest";
  const lang = detectLanguage(lastGuest?.text ?? "", g.language);

  const runAi = () =>
    ai.run({
      guestName: g.name,
      guestLanguage: lang,
      propertyName: p.name,
      message: lastGuest?.text ?? "",
      history: c.messages.map((m) => ({ from: m.from, text: m.text })),
      booking: { checkIn: b.checkIn.toISOString(), checkOut: b.checkOut.toISOString(), nights: b.nights, channel: b.channel },
      propertyFacts: { checkInTime: p.checkInTime, checkOutTime: p.checkOutTime, amenities: p.amenities, lockType: p.lockType },
    });

  useEffect(() => {
    if (needsReply) void runAi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className={clsx("flex min-h-0 flex-col bg-sand-50", hidden && "hidden md:flex")}>
      <header className="flex items-center gap-3 border-b border-sand-200 bg-white px-4 py-3">
        <button onClick={onBack} className="md:hidden" aria-label="Tilbake"><ArrowLeft className="h-5 w-5" /></button>
        <Avatar name={g.name} color={g.avatar} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{g.flag} {g.name}</p>
          <p className="truncate text-xs text-muted">{p.name} · {range(b.checkIn, b.checkOut)} · via {channelName(c.channel)}</p>
        </div>
        {c.messages.some((m) => m.translated) && (
          <label className="hidden items-center gap-2 text-xs text-muted sm:flex">
            <Languages className="h-4 w-4" />Oversett
            <Toggle on={translate} onChange={setTranslate} label="Oversett" />
          </label>
        )}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 lg:p-6">
        {c.messages.map((m) => {
          if (m.from === "system")
            return (
              <p key={m.id} className="mx-auto w-fit rounded-full bg-sand-100 px-3 py-1 text-center text-[11px] text-muted">{m.text} · {d(m.at, "d. MMM HH:mm")}</p>
            );
          const mine = m.from === "host" || m.from === "ai";
          return (
            <div key={m.id} className={clsx("flex", mine ? "justify-end" : "justify-start")}>
              <div className="max-w-[78%]">
                <div className={clsx("rounded-2xl px-4 py-2.5 text-sm leading-relaxed", mine ? "rounded-br-md bg-fjord-800 text-white" : "rounded-bl-md bg-white ring-1 ring-sand-200")}>
                  {translate && m.translated ? m.translated : m.text}
                  {translate && m.translated && (
                    <p className="mt-1.5 border-t border-sand-200 pt-1.5 text-[11px] italic text-muted">Original: {m.text}</p>
                  )}
                </div>
                <p className={clsx("mt-1 flex items-center gap-1 text-[10px] text-muted", mine && "justify-end")}>
                  {m.from === "ai" && <><Sparkles className="h-3 w-3 text-nordlys" />Sendt automatisk ·</>}
                  {d(m.at, "d. MMM HH:mm")}
                  {mine && m.status === "failed" ? (
                    <span className="font-medium text-rose-600" title={m.error}>Ikke sendt</span>
                  ) : mine && (m.status === "queued" || m.status === "scheduled") ? (
                    <span>{m.status === "scheduled" ? "Planlagt" : "Sender …"}</span>
                  ) : (
                    mine && <Check className="h-3 w-3" />
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-sand-200 bg-white p-3 lg:p-4">
        {(ai.loading || ai.result) && (
          <div className="mb-3 rounded-2xl bg-[linear-gradient(135deg,#f3f0ff,#eef6f5)] p-3 ring-1 ring-violet-200">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-violet-800">
              <Sparkles className="h-3.5 w-3.5" /> AI-forslag {lang !== "nb" && <Badge tone="violet">på gjestens språk ({lang.toUpperCase()})</Badge>}
              {ai.result?.data?.needsHost === true && <Badge tone="amber">Bør sjekkes av deg</Badge>}
            </div>
            {ai.loading ? (
              <div className="space-y-1.5"><div className="h-3 w-full animate-pulse rounded bg-violet-100" /><div className="h-3 w-2/3 animate-pulse rounded bg-violet-100" /></div>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-ink/85">{ai.result?.text}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button size="sm" variant="ai" onClick={() => { onSend(ai.result!.text); ai.setResult(null); }}><Send className="h-3.5 w-3.5" />Send</Button>
                  <Button size="sm" onClick={() => { setDraft(ai.result!.text); ai.setResult(null); }}>Rediger</Button>
                  <Button size="sm" variant="ghost" onClick={runAi}><Wand2 className="h-3.5 w-3.5" />Nytt forslag</Button>
                </div>
              </>
            )}
          </div>
        )}
        <div className="mb-2 flex gap-1.5 overflow-x-auto">
          {templates.map((t) => (
            <button key={t.t} onClick={() => setDraft(t.c.replace("{kode}", "4821").replace("{inn}", p.checkInTime))} className="flex shrink-0 items-center gap-1 rounded-full bg-sand-50 px-2.5 py-1 text-[11px] text-muted ring-1 ring-sand-200 hover:text-ink cursor-pointer">
              <Zap className="h-3 w-3" />{t.t}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) {
              onSend(draft);
              setDraft("");
            }
          }}
          className="flex items-end gap-2 rounded-2xl bg-sand-50 p-2 ring-1 ring-sand-200 focus-within:ring-fjord-300"
        >
          <button type="button" className="p-1.5 text-muted" aria-label="Vedlegg"><Paperclip className="h-4 w-4" /></button>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} rows={2} placeholder={`Svar ${g.name.split(" ")[0]} via ${channelName(c.channel)} …`} className="flex-1 resize-none bg-transparent text-sm outline-none" />
          {!ai.result && !ai.loading && (
            <Button type="button" size="sm" variant="ghost" onClick={runAi} className="text-nordlys"><Sparkles className="h-3.5 w-3.5" />AI</Button>
          )}
          <Button type="submit" size="sm" variant="primary" disabled={!draft.trim()}><Send className="h-3.5 w-3.5" />Send</Button>
        </form>
      </div>
    </section>
  );
}

function Context({ c }: { c: Conversation }) {
  const { conversationBooking, getGuest, getProperty } = useData();
  const g = getGuest(c.guestId);
  const b = conversationBooking(c);
  const p = getProperty(b.propertyId);
  return (
    <aside className="hidden min-h-0 overflow-y-auto border-l border-sand-200 bg-white xl:block">
      <Photo src={img(p.images[0], 700)} alt={p.name} className="h-36 w-full" />
      <div className="space-y-5 p-5">
        <div>
          <Link href={`/app/eiendommer/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
          <p className="text-xs text-muted">{p.city}</p>
        </div>
        <Card className="space-y-2 p-4 text-sm">
          <div className="flex justify-between"><span className="text-muted">Datoer</span><span className="font-medium">{range(b.checkIn, b.checkOut)}</span></div>
          <div className="flex justify-between"><span className="text-muted">Gjester</span><span className="font-medium">{b.adults + b.children}</span></div>
          <div className="flex justify-between"><span className="text-muted">Totalt</span><span className="font-medium">{kr(b.total)}</span></div>
          <div className="flex justify-between"><span className="text-muted">Status</span><Badge tone={b.paid >= b.total ? "green" : "amber"}>{b.paid >= b.total ? "Betalt" : "Utestående"}</Badge></div>
          <Link href={`/app/bookinger/${b.id}`} className="block pt-1 text-xs font-medium text-fjord-600 hover:underline">Åpne booking →</Link>
        </Card>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Hurtighandlinger</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { i: <KeyRound className="h-4 w-4" />, l: "Send dørkode" },
              { i: <CalendarDays className="h-4 w-4" />, l: "Endre datoer" },
              { i: <CreditCard className="h-4 w-4" />, l: "Tilleggssalg" },
              { i: <ClipboardPlus className="h-4 w-4" />, l: "Ny oppgave" },
            ].map((a) => (
              <button key={a.l} className="flex flex-col items-start gap-1.5 rounded-xl bg-sand-50 p-3 text-xs font-medium ring-1 ring-sand-200 hover:bg-fjord-50 cursor-pointer">
                <span className="text-fjord-500">{a.i}</span>{a.l}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Gjest</p>
          <div className="flex items-center gap-3">
            <Avatar name={g.name} color={g.avatar} size={36} />
            <div className="text-sm">
              <p className="font-medium">{g.name}</p>
              <p className="text-xs text-muted">{g.flag} {g.country} · {g.stays} opphold</p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">{g.tags.map((t) => <Badge key={t} tone="fjord">{t}</Badge>)}</div>
        </div>
        <div className="rounded-2xl bg-violet-50 p-4 text-xs text-violet-900 ring-1 ring-violet-200">
          <p className="mb-1 flex items-center gap-1.5 font-semibold"><Sparkles className="h-3.5 w-3.5" />Mersalg-mulighet</p>
          Gjesten kommer tidlig. Tilby tidlig innsjekk for 300 kr – 64 % av gjester i lignende situasjoner takker ja.
        </div>
      </div>
    </aside>
  );
}

export default function InboxPage() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}
