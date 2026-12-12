"use client";
import { useEffect, useState } from "react";
import { Sparkles, Star, Send } from "lucide-react";
import { Avatar, Badge, Button, Card, Empty, PageHeader, Tabs, Progress } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d } from "@/lib/app/format";
import { askAi } from "@/lib/app/ai-client";
import type { Review } from "@/lib/app/types";
import { channelName } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { respondToReviewAction } from "../actions";

export default function ReviewsPage() {
  const { getGuest, getProperty, reviews: seed, mode } = useData();
  const [items, setItems] = useState<Review[]>(seed);
  useEffect(() => setItems(seed), [seed]);
  const [error, setError] = useState<string | null>(null);

  async function publish(r: Review) {
    const text = drafts[r.id]?.trim();
    if (!text) return;
    setItems((list) => list.map((x) => (x.id === r.id ? { ...x, response: text } : x)));
    const res = await respondToReviewAction(r.id, text);
    if (!res.ok) {
      setError(res.error);
      setItems((list) => list.map((x) => (x.id === r.id ? { ...x, response: undefined } : x)));
    }
  }

  async function draftAll() {
    // Stopp ved første feil, så samme feilmelding ikke hentes for hver anmeldelse.
    for (const r of items.filter((x) => !x.response && !drafts[x.id])) if (!(await draft(r))) break;
  }

  const categories = (() => {
    const sum = new Map<string, { t: number; n: number }>();
    for (const r of items) for (const c of r.categories) {
      const v = sum.get(c.label) ?? { t: 0, n: 0 };
      sum.set(c.label, { t: v.t + c.score, n: v.n + 1 });
    }
    return [...sum.entries()].slice(0, 6).map(([l, v]) => [l, v.t / v.n] as const);
  })();
  const [tab, setTab] = useState<"alle" | "ubesvart" | "lav">("alle");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  /** Utkast som er eksempler (demo uten AI), ikke laget av AI. */
  const [examples, setExamples] = useState<Record<string, boolean>>({});

  const list = items.filter((r) => (tab === "ubesvart" ? !r.response : tab === "lav" ? r.rating <= 3 : true));
  const avg = items.length ? items.reduce((s, r) => s + r.rating, 0) / items.length : 0;

  async function draft(r: Review) {
    setBusy(r.id);
    const g = getGuest(r.guestId);
    const res = await askAi("review", { guestName: g.name, rating: r.rating, text: r.text, language: /[æøå]/i.test(r.text) ? "nb" : "en" });
    // Uten ekte AI-svar brukes ikke ferdigskrevne eksempeltekster for ekte kunder.
    if (res.source === "unavailable" || !res.text || (res.source === "demo" && mode !== "demo")) {
      setError(res.error ?? "AI er ikke tilgjengelig akkurat nå. Skriv svaret selv, eller prøv igjen senere.");
      setBusy(null);
      return false;
    }
    setError(null);
    setDrafts((s) => ({ ...s, [r.id]: res.text }));
    setExamples((s) => ({ ...s, [r.id]: res.source === "demo" }));
    setBusy(null);
    return true;
  }

  // Ingen anmeldelser: ærlig tom tilstand. Anmeldelser kommer fra kanalene, og iCal har dem ikke.
  if (items.length === 0) {
    return (
      <div>
        <PageHeader title="Anmeldelser" />
        <Card>
          <Empty
            icon={<Star className="h-6 w-6" />}
            title="Ingen anmeldelser ennå"
            text={mode === "demo" ? "Demodataene har ingen anmeldelser." : "Anmeldelser hentes når kanalkoblingen (Channex) er på. Kalendersynk (iCal) overfører ikke anmeldelser."}
          />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Anmeldelser" actions={<Button disabled={!!busy || items.every((x) => x.response || drafts[x.id])} onClick={draftAll}><Sparkles className="h-4 w-4" />Lag svarutkast på alle ubesvarte</Button>} />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-muted">Snittkarakter</p>
          <p className="mt-1 flex items-center gap-2 text-4xl font-semibold">{avg.toFixed(2)}<Star className="h-6 w-6 fill-sol-400 text-sol-400" /></p>
          <p className="mt-1 text-xs text-muted">{items.length} {items.length === 1 ? "anmeldelse" : "anmeldelser"} totalt</p>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <p className="mb-3 text-xs text-muted">Kategorier</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            {categories.length === 0 && <p className="col-span-2 text-sm text-muted">Ingen kategoriscore ennå.</p>}
            {categories.map(([l, v]) => (
              <div key={l as string}><div className="mb-1 flex justify-between text-xs"><span>{l}</span><span className="font-medium">{(v as number).toFixed(1)}</span></div><Progress value={((v as number) / 5) * 100} color="bg-sol-400" /></div>
            ))}
          </div>
        </Card>
      </div>

      {error && <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[{ id: "alle", label: "Alle", count: items.length }, { id: "ubesvart", label: "Ubesvart", count: items.filter((r) => !r.response).length }, { id: "lav", label: "3 stjerner og lavere" }]} />

      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((r) => {
          const g = getGuest(r.guestId);
          const p = getProperty(r.propertyId);
          return (
            <Card key={r.id} className="p-5">
              <div className="flex items-center gap-3">
                <Avatar name={g.name} color={g.avatar} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{g.flag} {g.name}</p>
                  <p className="text-xs text-muted">{p.name} · {d(r.at, "d. MMM")}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <ChannelIcon channel={r.channel} size={24} />
                  <span className="text-[10px] text-muted">{channelName(r.channel)}</span>
                </div>
              </div>
              <p className="mt-3 text-sol-500">{"★".repeat(r.rating)}<span className="text-sand-300">{"★".repeat(5 - r.rating)}</span>{r.rating <= 3 && <Badge tone="red" className="ml-2">Følg opp</Badge>}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink/85">{r.text}</p>
              {r.response ? (
                <div className="mt-3 rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-sand-200"><p className="mb-1 text-xs font-semibold text-muted">Ditt svar</p>{r.response}</div>
              ) : drafts[r.id] ? (
                <div className="mt-3 rounded-xl bg-fjord-50 p-3 ring-1 ring-fjord-100">
                  {examples[r.id] && <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Eksempel, ikke laget av AI</p>}
                  <textarea aria-label="Svarutkast" value={drafts[r.id]} onChange={(e) => setDrafts((s) => ({ ...s, [r.id]: e.target.value }))} rows={3} className="w-full resize-none bg-transparent text-sm outline-none" />
                  <Button size="sm" variant="primary" onClick={() => publish(r)}><Send className="h-3.5 w-3.5" />Lagre svar</Button>
                  {/* Uten Channex kan vi ikke sende svaret til kanalen. */}
                  <p className="mt-2 text-[11px] text-muted">Svaret lagres her. Lim det inn hos kanalen selv til kanalkoblingen (Channex) er på.</p>
                </div>
              ) : (
                <Button size="sm" className="mt-3" disabled={busy === r.id} onClick={() => draft(r)}><Sparkles className="h-3.5 w-3.5" />{busy === r.id ? "Skriver …" : "Lag svarutkast"}</Button>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
