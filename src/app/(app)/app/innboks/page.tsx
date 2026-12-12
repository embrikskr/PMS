"use client";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, CalendarDays, Check, ClipboardPlus, Copy, ExternalLink, FileText, Languages, MessagesSquare, Search, Send, Sparkles, Undo2 } from "lucide-react";
import { Avatar, Badge, Button, Card, Empty, PageHeader, Photo, Tabs, Toggle } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { AI_LEVEL_TEXT, AiLevel, useAiLevel } from "@/components/app/AiLevel";
import { ago, d, kr, range } from "@/lib/app/format";
import { askAi, detectLanguage, useAi } from "@/lib/app/ai-client";
import type { Conversation, Message, TaskType } from "@/lib/app/types";
import { channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { SUMMARY_MIN_MESSAGES, type ConversationSummary } from "@/lib/inbox/ai-cache";
import { fillQuickReply, hasUnfilled, type QuickReply } from "@/lib/inbox/quick-replies";
import { CHANNEL_HOST_URL, isOtaChannel, type SendMode } from "@/lib/inbox/send-mode";
import { createTaskAction, markReadAction, sendMessageAction, updateOrgSettingsAction } from "../actions";
import { ManageQuickReplies, QuickReplyBar, useQuickReplies } from "./QuickReplies";

/** Vertens språk i innboksen. Meldinger på andre språk kan oversettes hit. */
const HOST_LANG = "nb";
const LANG_NAME: Record<string, string> = { nb: "norsk", en: "engelsk", de: "tysk", sv: "svensk", da: "dansk", fr: "fransk", nl: "nederlandsk", fi: "finsk" };

/** Ekte fakta om samtalen fra /api/inbox/conversations/:id/context. Null = finnes ikke. */
type Ctx = { doorCode: string | null; guideUrl: string | null; address: string | null; shareAccessWithAi: boolean; send: SendMode; demo: boolean };

type SendFn = (text: string, opts?: { draftId?: string }) => Promise<boolean>;

const isoDay = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
const isPendingAi = (m: Message) => m.from === "ai" && (m.status === "draft" || m.status === "queued" || m.status === "scheduled");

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
  // To nivåer: Forslag (bare utkast) eller Halvautomatisk (enkle svar sendes selv). Helautomatikk finnes ikke.
  const level = useAiLevel();
  const [autoTranslate, setAutoTranslateState] = useState(org.settings.inbox_auto_translate === true);
  const quick = useQuickReplies();
  const [manage, setManage] = useState(false);

  function setAutoTranslate(on: boolean) {
    setAutoTranslateState(on);
    void updateOrgSettingsAction({ inbox_auto_translate: on });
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
    setError(null);
    const c = convos.find((x) => x.id === id);
    setConvos((cs) => cs.map((c) => (c.id === id ? { ...c, unread: false } : c)));
    if (c?.unread) void markReadAction(id);
  }

  const send: SendFn = async (text, opts) => {
    const convId = active.id;
    setError(null);
    // Felt som ikke er fylt ut (f.eks. dørkode) skal aldri nå gjesten.
    if (hasUnfilled(text)) {
      setError("Fyll inn eller fjern feltene merket «FYLL INN» før du sender.");
      return false;
    }
    const tempId = `new-${Date.now()}`;
    const settle = (failed: string | null) =>
      setConvos((cs) =>
        cs.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: c.messages
                  .filter((m) => failed || m.id !== opts?.draftId)
                  .map((m) => (m.id === tempId ? { ...m, status: failed ? "failed" : "sent", error: failed ?? undefined } : m)),
              }
            : c,
        ),
      );
    setConvos((cs) => cs.map((c) => (c.id === convId ? { ...c, unread: false, messages: [...c.messages, { id: tempId, from: "host", text, at: new Date(), status: "queued" }] } : c)));

    let failed: string | null = null;
    if (mode === "live") {
      // Innboks-laget sender på ordentlig: via kanalen (Channex) eller som e-post til direktebooking-gjester.
      const res = await fetch(`/api/inbox/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, draftId: opts?.draftId }),
      }).catch(() => null);
      if (!res) failed = "Fikk ikke kontakt med serveren.";
      else if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { error?: string; message?: { error?: string } } | null;
        failed = j?.message?.error ?? j?.error ?? "Sending feilet";
      }
    } else {
      // Demo: meldingen lagres i demodataene. Ingenting sendes til noen.
      const r = await sendMessageAction(convId, text, false);
      if (!r.ok) failed = r.error;
    }
    settle(failed);
    if (failed) setError(failed);
    return !failed;
  };

  if (!active) {
    return (
      <div>
        <PageHeader title="Innboks" />
        <Empty
          icon={<MessagesSquare className="h-6 w-6" />}
          title="Ingen samtaler ennå"
          text="Meldinger fra bookingkanalene dine og fra gjester som booker direkte hos deg, dukker opp her."
        />
      </div>
    );
  }

  return (
    <div className="-mx-4 -my-6 lg:-mx-8 lg:-my-8">
      <div className="grid h-[calc(100vh-3.5rem)] grid-cols-1 md:grid-cols-[320px_1fr] xl:grid-cols-[340px_1fr_320px]">
        {/* Liste */}
        <aside className={clsx("flex min-h-0 flex-col border-r border-sand-200 bg-white", mobileThread && "hidden md:flex")}>
          <div className="space-y-3 border-b border-sand-200 p-4">
            <h1 className="font-display text-xl font-semibold text-fjord-900">Innboks</h1>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted">Svar fra Los</span>
              <AiLevel semi={level.semi} onChange={level.setSemi} disabled={level.saving} label="AI-nivå for gjestesvar" />
            </div>
            <p className="-mt-1 text-[11px] leading-snug text-muted">{level.semi ? AI_LEVEL_TEXT.semi : AI_LEVEL_TEXT.draft}</p>
            {level.error && <p className="text-[11px] text-rose-600" role="alert">{level.error}</p>}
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
            {list.length === 0 && <li className="p-6 text-center text-sm text-muted">Ingen samtaler passer til filteret.</li>}
            {list.map((c) => {
              const g = getGuest(c.guestId);
              const p = getProperty(conversationBooking(c).propertyId);
              const visible = c.messages.filter((m) => !isPendingAi(m));
              const last = visible[visible.length - 1];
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
                        {last ? last.text : "Ingen meldinger ennå"}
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
          <div className="fixed bottom-4 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl bg-rose-600 px-4 py-2 text-sm text-white shadow-lg" role="alert">
            <span>Ikke sendt: {error}</span>
            <button onClick={() => setError(null)} className="font-medium underline">Lukk</button>
          </div>
        )}
        {/* Tråd */}
        <Thread
          key={active.id}
          c={active}
          onBack={() => setMobileThread(false)}
          hidden={!mobileThread}
          onSend={send}
          autoTranslate={autoTranslate}
          setAutoTranslate={setAutoTranslate}
          quickReplies={quick.replies}
          quickLoaded={quick.loaded}
          onManage={() => setManage(true)}
        />

        {/* Kontekst */}
        <Context c={active} />
      </div>
      {manage && <ManageQuickReplies replies={quick.replies} canManage={quick.canManage} onClose={() => setManage(false)} onChange={quick.setReplies} />}
    </div>
  );
}

type Translation = { text?: string; loading?: boolean; error?: string };

function Thread({
  c,
  onBack,
  hidden,
  onSend,
  autoTranslate,
  setAutoTranslate,
  quickReplies,
  quickLoaded,
  onManage,
}: {
  c: Conversation;
  onBack: () => void;
  hidden: boolean;
  onSend: SendFn;
  autoTranslate: boolean;
  setAutoTranslate: (on: boolean) => void;
  quickReplies: QuickReply[];
  quickLoaded: boolean;
  onManage: () => void;
}) {
  const { conversationBooking, getGuest, getProperty } = useData();
  const g = getGuest(c.guestId);
  const b = conversationBooking(c);
  const p = getProperty(b.propertyId);
  const firstName = g.id ? g.name.split(" ")[0] : "";
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [draft, setDraft] = useState("");
  const [draftId, setDraftId] = useState<string | undefined>();
  const [beforeTranslate, setBeforeTranslate] = useState<string | null>(null);
  const [translatingDraft, setTranslatingDraft] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [tr, setTr] = useState<Record<string, Translation>>(() => Object.fromEntries(c.messages.filter((m) => m.translated).map((m) => [m.id, { text: m.translated }])));
  const ai = useAi("reply");
  const scroller = useRef<HTMLDivElement>(null);

  const real = c.messages.filter((m) => !isPendingAi(m));
  const lastGuest = [...real].reverse().find((m) => m.from === "guest");
  const lang = detectLanguage(lastGuest?.text ?? "", g.id ? g.language : HOST_LANG);
  const foreign = (m: Message) => m.from === "guest" && detectLanguage(m.text, g.id ? g.language : HOST_LANG) !== HOST_LANG;

  useEffect(() => {
    let alive = true;
    fetch(`/api/inbox/conversations/${c.id}/context`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && setCtx(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [c.id]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [c.messages.length]);

  const translate = useCallback(
    async (m: Message) => {
      setTr((s) => ({ ...s, [m.id]: { loading: true } }));
      const res = await fetch("/api/inbox/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId: c.id, messageId: m.id, to: HOST_LANG }),
      }).catch(() => null);
      const j = res ? await res.json().catch(() => null) : null;
      setTr((s) => ({ ...s, [m.id]: res?.ok && j?.text ? { text: j.text } : { error: j?.error ?? "Kunne ikke oversette meldingen." } }));
    },
    [c.id],
  );

  // Automatisk oversettelse (innstilling): bare de siste meldingene, og bare de som ikke er oversatt fra før.
  useEffect(() => {
    if (!autoTranslate) return;
    for (const m of real.filter(foreign).slice(-3)) if (!tr[m.id]) void translate(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTranslate, c.id, real.length]);

  // Los får bare fakta som finnes. Dørkode og wifi følger med kun for bekreftet booking nær innsjekk.
  const runAi = () =>
    ai.run({
      guestName: firstName || null,
      guestLanguage: lang,
      propertyName: p.id ? p.name : null,
      message: lastGuest?.text ?? "",
      history: real.filter((m) => m.from !== "system" && m.id !== lastGuest?.id).slice(-20).map((m) => ({ fra: m.from === "guest" ? "gjest" : "vert", tekst: m.text })),
      booking: b.id ? { innsjekk: isoDay(b.checkIn), utsjekk: isoDay(b.checkOut), netter: b.nights, kanal: b.channel, status: b.status, voksne: b.adults, barn: b.children } : null,
      propertyFacts: p.id
        ? { innsjekktid: p.checkInTime, utsjekktid: p.checkOutTime, fasiliteter: p.amenities, husregler: p.houseRules ?? undefined, maksGjester: p.maxGuests, soverom: p.bedrooms, sted: p.city, adresse: ctx?.address ?? p.address ?? undefined, gjesteguide: ctx?.guideUrl ?? undefined }
        : {},
      access: ctx?.shareAccessWithAi ? { doorCode: ctx.doorCode, wifiName: p.wifiName ?? null, wifiPassword: p.wifiPassword ?? null, instructions: p.accessInstructions ?? null } : null,
    });

  function insertQuickReply(r: QuickReply) {
    const filled = fillQuickReply(r.body, {
      guestFirstName: firstName || null,
      checkIn: b.id ? isoDay(b.checkIn) : null,
      checkOut: b.id ? isoDay(b.checkOut) : null,
      checkInTime: p.id ? p.checkInTime : null,
      checkOutTime: p.id ? p.checkOutTime : null,
      propertyName: p.id ? p.name : null,
      address: ctx?.address ?? p.address ?? null,
      doorCode: ctx?.doorCode ?? null,
      wifiName: p.wifiName ?? null,
      wifiPassword: p.wifiPassword ?? null,
      guideUrl: ctx?.guideUrl ?? null,
      language: r.language ?? HOST_LANG,
    });
    setDraft(filled.text);
    setDraftId(undefined);
    setBeforeTranslate(null);
    setNotice(null);
  }

  async function translateDraft() {
    setTranslatingDraft(true);
    setNotice(null);
    const r = await askAi("translate", { text: draft, to: lang, from: HOST_LANG });
    setTranslatingDraft(false);
    if (r.source === "ai" && r.text) {
      setBeforeTranslate(draft);
      setDraft(r.text);
    } else {
      setNotice(r.error ?? "Kunne ikke oversette teksten.");
    }
  }

  async function submit() {
    const text = draft.trim();
    if (!text) return;
    const ok = await onSend(text, { draftId });
    if (ok) {
      setDraft("");
      setDraftId(undefined);
      setBeforeTranslate(null);
      ai.setResult(null);
    }
  }

  const unfilled = hasUnfilled(draft);
  const sendMode = ctx?.send ?? null;
  const cannotSend = sendMode?.mode === "none";
  const guestLangName = LANG_NAME[lang] ?? lang.toUpperCase();

  return (
    <section className={clsx("flex min-h-0 flex-col bg-sand-50", hidden && "hidden md:flex")}>
      <header className="flex items-center gap-3 border-b border-sand-200 bg-white px-4 py-3">
        <button onClick={onBack} className="md:hidden" aria-label="Tilbake"><ArrowLeft className="h-5 w-5" /></button>
        <Avatar name={g.name} color={g.avatar} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{g.name}</p>
          <p className="truncate text-xs text-muted">
            {p.name}
            {b.id ? ` · ${range(b.checkIn, b.checkOut)}` : ""} · via {channelName(c.channel)}
          </p>
        </div>
        {b.id && <Link href={`/app/bookinger/${b.id}`} className="shrink-0 text-xs font-medium text-fjord-600 hover:underline xl:hidden">Åpne booking</Link>}
        <label className="hidden shrink-0 items-center gap-2 text-xs text-muted sm:flex" title={`Oversetter nye meldinger på andre språk til ${LANG_NAME[HOST_LANG]} automatisk. Hver oversettelse teller som ett AI-kall, og lagres.`}>
          <Languages className="h-4 w-4" />Oversett automatisk
          <Toggle on={autoTranslate} onChange={setAutoTranslate} label="Oversett automatisk" />
        </label>
      </header>

      <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto p-4 lg:p-6">
        {real.length >= SUMMARY_MIN_MESSAGES && <Summary conversationId={c.id} messageCount={real.filter((m) => m.from !== "system").length} />}
        {c.messages.map((m) => {
          if (m.from === "system")
            return (
              <p key={m.id} className="mx-auto w-fit rounded-full bg-sand-100 px-3 py-1 text-center text-[11px] text-muted">{m.text} · {d(m.at, "d. MMM HH:mm")}</p>
            );
          if (isPendingAi(m)) {
            const queued = m.status !== "draft";
            return (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[78%] rounded-2xl rounded-br-md border border-dashed border-fjord-300 bg-white px-4 py-2.5 text-sm leading-relaxed">
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-fjord-700">
                    <Sparkles className="h-3 w-3" />
                    {queued ? `Los sender dette selv (ca. ${d(m.at, "HH:mm")})` : "Forslag fra Los. Ikke sendt."}
                  </p>
                  <p className="whitespace-pre-wrap text-ink/85">{m.text}</p>
                  {!queued && (
                    <div className="mt-2">
                      <Button size="sm" onClick={() => { setDraft(m.text); setDraftId(m.id); setBeforeTranslate(null); }}>Bruk forslaget</Button>
                    </div>
                  )}
                </div>
              </div>
            );
          }
          const mine = m.from === "host" || m.from === "ai";
          const t = tr[m.id];
          return (
            <div key={m.id} className={clsx("flex", mine ? "justify-end" : "justify-start")}>
              <div className="max-w-[78%]">
                <div className={clsx("whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed", mine ? "rounded-br-md bg-fjord-800 text-white" : "rounded-bl-md bg-white ring-1 ring-sand-200")}>
                  {m.text}
                  {!mine && t?.text && (
                    <p className="mt-1.5 border-t border-sand-200 pt-1.5 text-[13px] text-ink/80">
                      <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-muted">Oversettelse</span>
                      {t.text}
                    </p>
                  )}
                </div>
                <p className={clsx("mt-1 flex flex-wrap items-center gap-1 text-[10px] text-muted", mine && "justify-end")}>
                  {m.from === "ai" && <><Sparkles className="h-3 w-3" />Sendt av Los ·</>}
                  {d(m.at, "d. MMM HH:mm")}
                  {mine && m.status === "failed" ? (
                    <span className="font-medium text-rose-600" title={m.error}>Ikke sendt{m.error ? `: ${m.error}` : ""}</span>
                  ) : mine && (m.status === "queued" || m.status === "scheduled") ? (
                    <span>{m.status === "scheduled" ? "Planlagt" : "Sender …"}</span>
                  ) : (
                    mine && <Check className="h-3 w-3" />
                  )}
                  {!mine && foreign(m) && !t?.text && (
                    <button onClick={() => translate(m)} disabled={t?.loading} className="font-medium text-fjord-600 hover:underline disabled:opacity-60">
                      {t?.loading ? "Oversetter …" : "· Oversett"}
                    </button>
                  )}
                  {!mine && t?.error && <span className="text-rose-600">{t.error}</span>}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-sand-200 bg-white p-3 lg:p-4">
        {(ai.loading || ai.result) && (
          <div className="mb-3 rounded-2xl bg-fjord-50 p-3 ring-1 ring-fjord-200">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-fjord-900">
              <Sparkles className="h-3.5 w-3.5" /> Forslag fra Los
              {ai.result?.source === "demo" && <Badge tone="neutral">Eksempel, ikke laget av AI</Badge>}
              {ai.result?.source === "ai" && lang !== HOST_LANG && <Badge tone="fjord">på {guestLangName}</Badge>}
              {ai.result?.source === "ai" && ai.result.data?.needsHost === true && <Badge tone="amber">Sjekk før du sender</Badge>}
            </div>
            {ai.loading ? (
              <div className="space-y-1.5"><div className="h-3 w-full animate-pulse rounded bg-fjord-100" /><div className="h-3 w-2/3 animate-pulse rounded bg-fjord-100" /></div>
            ) : ai.result?.source === "unavailable" ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted">{ai.result.error}</p>
                <Button size="sm" variant="ghost" onClick={() => ai.setResult(null)}>Lukk</Button>
              </div>
            ) : (
              <>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/85">{ai.result?.text}</p>
                {typeof ai.result?.data?.reason === "string" && <p className="mt-1 text-xs text-muted">{ai.result.data.reason}</p>}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" onClick={() => { setDraft(ai.result!.text); setDraftId(undefined); setBeforeTranslate(null); ai.setResult(null); }}>Bruk forslaget</Button>
                  <Button size="sm" variant="ghost" onClick={runAi}>Nytt forslag</Button>
                  <Button size="sm" variant="ghost" onClick={() => ai.setResult(null)}>Forkast</Button>
                </div>
              </>
            )}
          </div>
        )}

        <QuickReplyBar replies={quickReplies} loaded={quickLoaded} onInsert={insertQuickReply} onManage={onManage} />

        {unfilled && (
          <p className="mb-2 rounded-xl bg-sol-50 px-3 py-2 text-xs text-sol-600" role="status">
            Utkastet har felt vi ikke har verdi for, merket «FYLL INN». Skriv inn riktig verdi eller fjern feltet før du sender. Vi gjetter aldri på koder.
          </p>
        )}
        {notice && <p className="mb-2 rounded-xl bg-sand-100 px-3 py-2 text-xs text-muted" role="status">{notice}</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!cannotSend) void submit();
          }}
          className="rounded-2xl bg-sand-50 p-2 ring-1 ring-sand-200 focus-within:ring-fjord-300"
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !cannotSend) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
            rows={3}
            placeholder={firstName ? `Skriv til ${firstName} …` : "Skriv et svar …"}
            className="w-full resize-none bg-transparent px-1.5 py-1 text-sm outline-none"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            {lastGuest && !ai.result && !ai.loading && (
              <Button type="button" size="sm" variant="ghost" onClick={runAi}><Sparkles className="h-3.5 w-3.5" />Foreslå svar</Button>
            )}
            {beforeTranslate !== null ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => { setDraft(beforeTranslate); setBeforeTranslate(null); }}><Undo2 className="h-3.5 w-3.5" />Angre oversettelse</Button>
            ) : (
              lang !== HOST_LANG && draft.trim() && (
                <Button type="button" size="sm" variant="ghost" onClick={translateDraft} disabled={translatingDraft}>
                  <Languages className="h-3.5 w-3.5" />{translatingDraft ? "Oversetter …" : `Oversett til ${guestLangName}`}
                </Button>
              )
            )}
            {cannotSend ? (
              <Button
                type="button"
                size="sm"
                disabled={!draft.trim()}
                onClick={() => {
                  void navigator.clipboard?.writeText(draft).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  });
                }}
              >
                <Copy className="h-3.5 w-3.5" />{copied ? "Kopiert" : "Kopier tekst"}
              </Button>
            ) : (
              <Button type="submit" size="sm" variant="primary" disabled={!draft.trim() || unfilled}><Send className="h-3.5 w-3.5" />Send</Button>
            )}
          </div>
        </form>

        {/* Ærlig beskjed om hvordan svaret faktisk sendes. */}
        {ctx?.demo ? (
          <p className="mt-2 text-[11px] text-muted">Demo: meldingen lagres her, men sendes ikke til noen.</p>
        ) : sendMode?.mode === "none" ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-sand-100 px-3 py-2 text-xs text-ink/80">
            <span className="flex-1">{sendMode.reason}</span>
            {sendMode.externalUrl && (
              <a href={sendMode.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 font-medium text-fjord-600 hover:underline">
                {sendMode.externalLabel}<ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ) : sendMode?.mode === "email" ? (
          <p className="mt-2 text-[11px] text-muted">{sendMode.note}</p>
        ) : sendMode?.mode === "channel" ? (
          <p className="mt-2 text-[11px] text-muted">Sendes til gjesten via {sendMode.label}.</p>
        ) : null}
      </div>
    </section>
  );
}

/** Sammendrag øverst i lange samtaler. Lagres, og lages bare på nytt når du ber om det etter nye meldinger. */
function Summary({ conversationId, messageCount }: { conversationId: string; messageCount: number }) {
  const [state, setState] = useState<{ summary: ConversationSummary | null; stale: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/inbox/conversations/${conversationId}/summary`;

  useEffect(() => {
    let alive = true;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setState({ summary: j.summary, stale: j.stale }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);

  async function generate() {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method: "POST" }).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (res?.ok && j?.summary) setState({ summary: j.summary, stale: false });
    else setError(j?.error ?? "Kunne ikke lage sammendrag.");
  }

  const s = state?.summary ?? null;
  const stale = s ? state?.stale || s.messageCount !== messageCount : false;
  return (
    <div className="rounded-2xl bg-white p-3 text-sm ring-1 ring-sand-200">
      <div className="flex flex-wrap items-center gap-2">
        <FileText className="h-4 w-4 text-fjord-500" />
        <span className="text-xs font-semibold text-fjord-900">Sammendrag</span>
        {s && stale && <span className="text-[11px] text-muted">Det har kommet nye meldinger siden sammendraget ble laget.</span>}
        <button onClick={generate} disabled={busy} className="ml-auto text-xs font-medium text-fjord-600 hover:underline disabled:opacity-60">
          {busy ? "Lager sammendrag …" : s ? (stale ? "Oppdater" : "") : "Lag sammendrag"}
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-rose-600" role="alert">{error}</p>}
      {s && (
        <div className="mt-1.5 space-y-1.5 text-ink/85">
          <p className="leading-relaxed">{s.summary}</p>
          {s.highlights.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-[13px]">
              {s.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}
          {s.openQuestions.length > 0 && (
            <p className="text-[13px]">
              <span className="font-medium">Ubesvart: </span>
              {s.openQuestions.join(" · ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const TASK_TYPES: TaskType[] = ["Vask", "Vedlikehold", "Inspeksjon", "Påfyll", "Innsjekk", "Brøyting", "Annet"];

function Context({ c }: { c: Conversation }) {
  const { conversationBooking, getGuest, getProperty, today } = useData();
  const g = getGuest(c.guestId);
  const b = conversationBooking(c);
  const p = getProperty(b.propertyId);
  const channelManaged = isOtaChannel(b.channel);
  const [taskOpen, setTaskOpen] = useState(false);
  const [task, setTask] = useState<{ title: string; type: TaskType; due: string }>({ title: "", type: "Annet", due: isoDay(today) });
  const [taskState, setTaskState] = useState<{ busy?: boolean; error?: string; done?: boolean }>({});

  // Ny samtale valgt: nullstill skjemaet.
  useEffect(() => {
    setTaskOpen(false);
    setTaskState({});
    setTask({ title: "", type: "Annet", due: isoDay(today) });
  }, [c.id, today]);

  async function createTask() {
    setTaskState({ busy: true });
    const r = await createTaskAction({
      title: task.title.trim(),
      type: task.type,
      propertyId: p.id,
      bookingId: b.id || undefined,
      due: new Date(`${task.due}T12:00:00`),
      description: g.id ? `Opprettet fra samtalen med ${g.name}.` : undefined,
    });
    if (r.ok) {
      setTaskState({ done: true });
      setTaskOpen(false);
      setTask((t) => ({ ...t, title: "" }));
    } else setTaskState({ error: r.error });
  }

  const action = "flex items-center gap-2 rounded-xl bg-sand-50 p-3 text-xs font-medium ring-1 ring-sand-200 hover:bg-fjord-50 cursor-pointer";
  return (
    <aside className="hidden min-h-0 overflow-y-auto border-l border-sand-200 bg-white xl:block">
      {p.id && p.images[0] && <Photo src={img(p.images[0], 700)} alt={p.name} className="h-36 w-full" />}
      <div className="space-y-5 p-5">
        {p.id && (
          <div>
            <Link href={`/app/eiendommer/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
            <p className="text-xs text-muted">{p.city}</p>
          </div>
        )}
        {b.id ? (
          <Card className="space-y-2 p-4 text-sm">
            <div className="flex justify-between"><span className="text-muted">Datoer</span><span className="font-medium">{range(b.checkIn, b.checkOut)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Gjester</span><span className="font-medium">{b.adults + b.children}</span></div>
            <div className="flex justify-between"><span className="text-muted">Totalt</span><span className="font-medium">{kr(b.total)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Kanal</span><span className="font-medium">{channelName(b.channel)}</span></div>
            {!channelManaged && (
              <div className="flex justify-between"><span className="text-muted">Betaling</span><Badge tone={b.paid >= b.total ? "green" : "amber"}>{b.paid >= b.total ? "Betalt" : "Utestående"}</Badge></div>
            )}
          </Card>
        ) : (
          <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">Samtalen er ikke knyttet til en booking ennå.</p>
        )}

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Hurtighandlinger</p>
          <div className="grid gap-2">
            {b.id && (
              <Link href={`/app/bookinger/${b.id}`} className={action}>
                <FileText className="h-4 w-4 text-fjord-500" />Åpne booking
              </Link>
            )}
            {b.id &&
              (channelManaged ? (
                <a href={CHANNEL_HOST_URL[b.channel]} target="_blank" rel="noopener noreferrer" className={action} title="Kanalbookinger endres hos kanalen. Endringen synkes hit etterpå.">
                  <CalendarDays className="h-4 w-4 text-fjord-500" />Endre datoer i {channelName(b.channel)}
                  <ExternalLink className="ml-auto h-3 w-3 text-muted" />
                </a>
              ) : (
                <Link href={`/app/bookinger/${b.id}`} className={action} title="Datoene endres på bookingsiden.">
                  <CalendarDays className="h-4 w-4 text-fjord-500" />Endre datoer
                </Link>
              ))}
            {p.id && (
              <button type="button" className={action} onClick={() => { setTaskOpen((o) => !o); setTaskState({}); }} aria-expanded={taskOpen}>
                <ClipboardPlus className="h-4 w-4 text-fjord-500" />Ny oppgave
              </button>
            )}
          </div>

          {taskOpen && (
            <form
              className="mt-2 space-y-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200"
              onSubmit={(e) => {
                e.preventDefault();
                if (task.title.trim()) void createTask();
              }}
            >
              <input
                value={task.title}
                onChange={(e) => setTask({ ...task, title: e.target.value })}
                placeholder="Hva skal gjøres?"
                maxLength={120}
                autoFocus
                className="h-9 w-full rounded-lg bg-white px-2.5 text-sm outline-none ring-1 ring-sand-200 focus:ring-fjord-300"
              />
              <div className="grid grid-cols-2 gap-2">
                <select value={task.type} onChange={(e) => setTask({ ...task, type: e.target.value as TaskType })} aria-label="Type" className="h-9 rounded-lg bg-white px-2 text-sm outline-none ring-1 ring-sand-200">
                  {TASK_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <input type="date" value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} aria-label="Frist" className="h-9 rounded-lg bg-white px-2 text-sm outline-none ring-1 ring-sand-200" />
              </div>
              <p className="text-[11px] text-muted">Knyttes til {p.nickname || p.name}{b.id ? " og denne bookingen" : ""}.</p>
              {taskState.error && <p className="text-xs text-rose-600" role="alert">{taskState.error}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setTaskOpen(false)}>Avbryt</Button>
                <Button type="submit" size="sm" variant="primary" disabled={!task.title.trim() || !task.due || taskState.busy}>Opprett oppgave</Button>
              </div>
            </form>
          )}
          {taskState.done && (
            <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700" role="status">
              Oppgaven er opprettet. <Link href="/app/oppgaver" className="font-medium underline">Se oppgaver</Link>
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}
