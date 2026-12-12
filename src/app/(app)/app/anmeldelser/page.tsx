"use client";
import { useState } from "react";
import { Sparkles, Star, Send, ThumbsUp, AlertTriangle } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, PageHeader, Tabs, Progress } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { channelName, getGuest, getProperty, reviews as seed } from "@/lib/app/data";
import { d } from "@/lib/app/format";
import { askAi } from "@/lib/app/ai-client";
import type { Review } from "@/lib/app/types";

export default function ReviewsPage() {
  const [items, setItems] = useState<Review[]>(seed);
  const [tab, setTab] = useState<"alle" | "ubesvart" | "lav">("alle");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const list = items.filter((r) => (tab === "ubesvart" ? !r.response : tab === "lav" ? r.rating <= 3 : true));
  const avg = items.reduce((s, r) => s + r.rating, 0) / items.length;

  async function draft(r: Review) {
    setBusy(r.id);
    const g = getGuest(r.guestId);
    const res = await askAi("review", { guestName: g.name, rating: r.rating, text: r.text, language: /[æøå]/i.test(r.text) ? "nb" : "en" });
    setDrafts((s) => ({ ...s, [r.id]: res.text }));
    setBusy(null);
  }

  return (
    <div>
      <PageHeader title="Anmeldelser" subtitle="Alle anmeldelser fra alle kanaler, med AI-svar på sekunder" actions={<Button variant="ai"><Sparkles className="h-4 w-4" />Svar på alle ubesvarte</Button>} />

      <div className="mb-6 grid gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs text-muted">Snittkarakter</p>
          <p className="mt-1 flex items-center gap-2 text-4xl font-semibold">{avg.toFixed(2)}<Star className="h-6 w-6 fill-sol-400 text-sol-400" /></p>
          <p className="mt-1 text-xs text-muted">Siste 90 dager · 1 222 totalt</p>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <p className="mb-3 text-xs text-muted">Kategorier</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            {[["Renhold", 4.9], ["Kommunikasjon", 5.0], ["Beliggenhet", 4.95], ["Verdi", 4.7], ["Innsjekk", 4.92], ["Nøyaktighet", 4.88]].map(([l, v]) => (
              <div key={l as string}><div className="mb-1 flex justify-between text-xs"><span>{l}</span><span className="font-medium">{(v as number).toFixed(1)}</span></div><Progress value={((v as number) / 5) * 100} color="bg-sol-400" /></div>
            ))}
          </div>
        </Card>
        <Card className="border-violet-200 bg-[linear-gradient(180deg,#f6f3ff,white)] p-5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-violet-900"><Sparkles className="h-4 w-4" />AI-innsikt</p>
          <p className="mt-2 text-sm text-violet-950/80"><ThumbsUp className="mr-1 inline h-3.5 w-3.5" />Gjester elsker badstue og utsikt.</p>
          <p className="mt-1 text-sm text-violet-950/80"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />Wi-Fi nevnt negativt 3 ganger i det siste.</p>
        </Card>
      </div>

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
                <div className="mt-3 rounded-xl bg-violet-50 p-3 ring-1 ring-violet-200">
                  <textarea value={drafts[r.id]} onChange={(e) => setDrafts((s) => ({ ...s, [r.id]: e.target.value }))} rows={3} className="w-full resize-none bg-transparent text-sm outline-none" />
                  <Button size="sm" variant="primary" onClick={() => setItems((list) => list.map((x) => (x.id === r.id ? { ...x, response: drafts[r.id] } : x)))}><Send className="h-3.5 w-3.5" />Publiser svar</Button>
                </div>
              ) : (
                <Button size="sm" variant="ai" className="mt-3" disabled={busy === r.id} onClick={() => draft(r)}><Sparkles className="h-3.5 w-3.5" />{busy === r.id ? "Skriver …" : "Lag svar med AI"}</Button>
              )}
            </Card>
          );
        })}
      </div>
      <CardHeader title="" className="hidden" />
    </div>
  );
}
