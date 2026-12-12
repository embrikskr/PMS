"use client";
import { useMemo, useState } from "react";
import { addDays } from "date-fns";
import clsx from "clsx";
import { CalendarHeart, Check, Sparkles, TrendingDown, TrendingUp, Zap } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Badge, Button, Card, CardHeader, PageHeader, Photo } from "@/components/app/ui";
import { AiLevel } from "@/components/app/AiLevel";
import { isSmallChange } from "@/lib/pricing/settings";
import { d, kr } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import { img } from "@/lib/app/data";
import { useData, type DataContext } from "@/lib/app/store";
import { fetchPreview, savePricingMode, usePricingSuggestions, type PropertySuggestions } from "@/lib/app/pricing-client";
import { setCalendarAction, updateOrgSettingsAction } from "../actions";
import { format } from "date-fns";

const events = [
  { name: "Julemarked i Bergen", where: "Bergen", when: "til 23. des", impact: "+22 %" },
  { name: "Jul og nyttår", where: "Hele Norden", when: "22. des – 2. jan", impact: "+25 %" },
  { name: "Vinterferie Østlandet", where: "Trysil, Hafjell", when: "uke 8–9", impact: "+40 %" },
  { name: "Nordlysfestivalen", where: "Tromsø", when: "slutten av januar", impact: "+30 %" },
];

type Rec = { base: number; rec: number; booked: boolean; reasons?: string[] };

/** Forslag fra prismotoren på serveren; lokal reserve mens den laster eller hvis den feiler. */
function recommend(data: DataContext, pid: string, day: Date, server?: Record<string, PropertySuggestions>): Rec {
  const s = server?.[pid];
  if (s) {
    const p = data.properties.find((x) => x.id === pid)!;
    const base = data.nightlyRate(p, day);
    const n = s.byDate[format(day, "yyyy-MM-dd")];
    if (!n) return { base, rec: base, booked: data.staysOn(day).some((b) => b.propertyId === pid) };
    return { base, rec: n.price, booked: false, reasons: n.reasons };
  }
  return localRecommend(data, pid, day);
}

function localRecommend({ properties, nightlyRate, staysOn, today }: DataContext, pid: string, day: Date): Rec {
  const p = properties.find((x) => x.id === pid)!;
  const base = nightlyRate(p, day);
  const busy = staysOn(day).filter((b) => properties.some((x) => x.id === b.propertyId)).length / properties.length;
  const self = staysOn(day).some((b) => b.propertyId === pid);
  const lead = Math.max(0, (day.getTime() - today.getTime()) / 86400000);
  let f = 1 + (busy - 0.6) * 0.35;
  if (!self && lead < 5) f -= 0.12;
  return { base, rec: Math.max(p.minRate, Math.round((base * f) / 50) * 50), booked: self };
}

export default function PricingPage() {
  const data = useData();
  const { nightlyRate, properties, today, occupancy, org } = data;
  const savedAuto = (org.settings.pricing_autopilot ?? {}) as Record<string, boolean>;
  const [auto, setAutoState] = useState<Record<string, boolean>>(Object.fromEntries(properties.map((p) => [p.id, !!savedAuto[p.id]])));
  const [applied, setApplied] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState(properties[0]?.id ?? "");
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i)), [today]);
  const isBooked = (pid: string, day: Date) => data.staysOn(day).some((b) => b.propertyId === pid);
  const engine = usePricingSuggestions({ properties, today, days: 60, nightlyRate, isBooked });
  const server = engine.data;
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState(false);

  /** Lar Claude se over regelprisene for valgt eiendom og justere enkeltdager. */
  async function optimizeWithAi() {
    setAiBusy(true);
    setAiError(false);
    try {
      const res = await fetchPreview({ property: p, today, days: 60, nightlyRate, isBooked, useAi: true });
      if (!res.aiUsed) throw new Error("AI ikke tilgjengelig");
      engine.setProperty(p.id, res);
    } catch {
      setAiError(true);
      // Reserve: kort forklaring fra /api/ai.
      ai.run({
        propertyName: p.name,
        city: p.city,
        date: addDays(today, 6 - today.getDay()).toISOString().slice(0, 10),
        currentRate: nightlyRate(p, addDays(today, 6 - today.getDay())),
        occupancyNext30: Math.round(occupancy(today, 30, p.id)),
        compsAvg: Math.round(p.baseRate * 1.08),
        currency: "NOK",
        minRate: p.minRate,
      });
    } finally {
      setAiBusy(false);
    }
  }

  function setAuto(fn: (s: Record<string, boolean>) => Record<string, boolean>) {
    setAutoState((s) => {
      const next = fn(s);
      void updateOrgSettingsAction({ pricing_autopilot: next });
      // Halvautomatisk på serveren (daglig cron, bare små endringer). Feiler stille i demomodus.
      for (const id of Object.keys(next)) if (next[id] !== s[id]) void savePricingMode(id, next[id]).catch(() => {});
      return next;
    });
  }

  /** Skriver anbefalte priser for de neste 14 nettene til kalenderen (og videre til kanalene). */
  async function apply(ids: string[]) {
    setBusy(ids.length > 1 ? "all" : ids[0]);
    setNotice(null);
    let changed = 0;
    for (const id of ids) {
      const byPrice = new Map<number, string[]>();
      for (const day of days) {
        const r = recommend(data, id, day, server);
        if (r.booked || r.rec === r.base) continue;
        byPrice.set(r.rec, [...(byPrice.get(r.rec) ?? []), format(day, "yyyy-MM-dd")]);
      }
      for (const [price, dates] of byPrice) {
        const res = await setCalendarAction(id, dates, { price });
        if (!res.ok) {
          setNotice(res.error);
          setBusy(null);
          return;
        }
        changed += dates.length;
      }
      setApplied((s) => ({ ...s, [id]: true }));
    }
    setBusy(null);
    setNotice(changed ? `${changed} netter oppdatert og sendt til kanalene.` : "Prisene er allerede oppdatert.");
  }

  const ai = useAi("pricing");
  const p = properties.find((x) => x.id === selected)!;

  if (!properties.length) {
    return (
      <div>
        <PageHeader title="Smart prising" subtitle="Legg til en eiendom for å få prisforslag." />
      </div>
    );
  }

  const chart = Array.from({ length: 60 }, (_, i) => {
    const day = addDays(today, i);
    const r = recommend(data, selected, day, server);
    return { name: d(day, "d. MMM"), Grunnpris: r.base, Anbefalt: r.rec, Marked: Math.round((r.base * (1.05 + Math.sin(i / 5) * 0.08)) / 50) * 50 };
  });

  return (
    <div>
      <PageHeader
        title="Smart prising"
        subtitle="AI foreslår pris for hver natt basert på etterspørsel, sesong, arrangementer, bookingtempo og konkurrenter i området."
        actions={<Button variant="ai" disabled={!!busy} onClick={() => apply(properties.map((x) => x.id))}><Zap className="h-4 w-4" />{busy === "all" ? "Lagrer …" : "Bruk alle forslag"}</Button>}
      />

      {notice && <div className="mb-4 rounded-xl bg-fjord-50 px-4 py-3 text-sm text-fjord-900 ring-1 ring-fjord-100">{notice}</div>}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-muted">Ekstra inntekt fra AI (30 d)</p><p className="mt-1 text-2xl font-semibold text-emerald-600">+{kr(38_400)}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Prisendringer synket i dag</p><p className="mt-1 text-2xl font-semibold">126</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Belegg neste 30 d</p><p className="mt-1 text-2xl font-semibold">{Math.round(occupancy(today, 30))} %</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Eiendommer på halvautomatisk</p><p className="mt-1 text-2xl font-semibold">{Object.values(auto).filter(Boolean).length}/{properties.length}</p></Card>
      </div>

      <Card className="mb-6 overflow-hidden">
        <CardHeader title="Anbefalte priser neste 14 dager" subtitle="Klikk på en eiendom for å se detaljer og begrunnelse" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-xs">
            <thead>
              <tr className="border-y border-sand-200 bg-sand-50 text-muted">
                <th className="px-4 py-2 text-left font-medium">Eiendom</th>
                <th className="px-2 py-2 font-medium" title="Forslag: du godkjenner alle priser. Halvautomatisk: små endringer (inntil 10 %) brukes selv, større venter på deg.">AI-nivå</th>
                {days.map((day) => <th key={+day} className="px-1 py-2 font-medium"><div className="capitalize">{d(day, "EEE")}</div><div>{day.getDate()}</div></th>)}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {properties.map((x) => (
                <tr key={x.id} className={clsx("border-b border-sand-100", selected === x.id && "bg-fjord-50/50")}>
                  <td className="px-4 py-2">
                    <button onClick={() => setSelected(x.id)} className="flex items-center gap-2 text-left cursor-pointer">
                      <Photo src={img(x.images[0], 120)} alt="" className="h-8 w-8 rounded-md" />
                      <span className="font-medium text-sm">{x.nickname}</span>
                    </button>
                  </td>
                  <td className="px-2 text-center">
                    <AiLevel
                      size="sm"
                      semi={!!auto[x.id]}
                      onChange={(v) => setAuto((s) => ({ ...s, [x.id]: v }))}
                      label={`AI-nivå for ${x.nickname}`}
                      hints={{
                        draft: "Du godkjenner alle prisendringer selv.",
                        semi: "Endringer på inntil 10 % brukes automatisk. Større endringer venter på deg.",
                      }}
                    />
                  </td>
                  {days.map((day) => {
                    const r = recommend(data, x.id, day, server);
                    const diff = (r.rec - r.base) / r.base;
                    return (
                      <td key={+day} className="px-0.5 py-1.5">
                        <div
                          className={clsx(
                            "rounded-lg px-1 py-1.5 text-center tabular-nums",
                            r.booked ? "bg-sand-100 text-muted line-through decoration-sand-300" : diff > 0.03 ? "bg-emerald-50 text-emerald-800" : diff < -0.03 ? "bg-rose-50 text-rose-700" : "bg-white ring-1 ring-sand-200",
                          )}
                          title={r.booked ? "Booket" : [`Nå ${kr(r.base)}`, ...(r.reasons ?? [])].join("\n")}
                        >
                          <div className="font-semibold">{(applied[x.id] || (auto[x.id] && isSmallChange(r.base, r.rec))) && !r.booked ? r.rec.toLocaleString("nb-NO") : r.base.toLocaleString("nb-NO")}</div>
                          {!r.booked && Math.abs(diff) > 0.03 && (
                            <div className="text-[9px]">{diff > 0 ? "▲" : "▼"} {Math.round(Math.abs(diff) * 100)} %</div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-3">
                    {applied[x.id] ? <Badge tone="green"><Check className="h-3 w-3" />Aktiv</Badge> : <Button size="sm" disabled={!!busy} onClick={() => apply([x.id])}>{busy === x.id ? "…" : "Bruk"}</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={`${p.name} – neste 60 dager`} subtitle="Grunnpris, AI-anbefaling og markedssnitt for lignende utleieobjekter" />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart} margin={{ left: 8, right: 16 }}>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={6} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis tickLine={false} axisLine={false} width={50} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <Tooltip formatter={(v) => kr(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 }} />
                <Line type="stepAfter" dataKey="Grunnpris" stroke="#ddd3c1" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Marked" stroke="#f5a23a" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                <Line type="monotone" dataKey="Anbefalt" stroke="#7c5cff" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <div className="space-y-6">
          <Card className="border-violet-200 bg-[linear-gradient(180deg,#f6f3ff,white)] p-5">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-violet-900"><Sparkles className="h-4 w-4" />Hvorfor denne prisen?</p>
            {server[p.id]?.aiUsed ? (
              <div className="mt-2 space-y-2 text-sm leading-relaxed text-violet-950/85">
                {server[p.id].summary && <p>{server[p.id].summary}</p>}
                <ul className="space-y-1 text-xs">
                  {Object.values(server[p.id].byDate)
                    .filter((n) => n.reasons.some((r) => r.startsWith("AI:")))
                    .slice(0, 6)
                    .map((n) => (
                      <li key={n.date} className="flex justify-between gap-2">
                        <span>{d(new Date(`${n.date}T12:00:00`), "EEE d. MMM")}: {n.reasons.find((r) => r.startsWith("AI:"))!.slice(4)}</span>
                        <span className="font-semibold tabular-nums">{kr(n.price)}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ) : ai.result ? (
              <p className="mt-2 text-sm leading-relaxed text-violet-950/85">{ai.result.text}</p>
            ) : (
              <p className="mt-2 text-sm text-violet-950/70">
                Prisene over følger reglene dine (helg, høytider, belegg, siste liten og hull mellom bookinger). La AI se over {p.nickname} for arrangementer og lokale topper.
              </p>
            )}
            {aiError && !ai.result && !ai.loading && <p className="mt-2 text-xs text-rose-700">AI-optimalisering er ikke tilgjengelig akkurat nå.</p>}
            <Button size="sm" variant="ai" className="mt-3" disabled={aiBusy || ai.loading} onClick={optimizeWithAi}>
              <Sparkles className="h-3.5 w-3.5" />{aiBusy || ai.loading ? "Analyserer …" : "Optimaliser med AI"}
            </Button>
            <div className="mt-4 space-y-2 text-xs text-violet-950/75">
              <p className="flex items-center gap-2"><TrendingUp className="h-3.5 w-3.5 text-emerald-600" />Bookingtempo 18 % over normalen</p>
              <p className="flex items-center gap-2"><TrendingDown className="h-3.5 w-3.5 text-rose-600" />3 nye konkurrenter i {p.city} siste måned</p>
            </div>
          </Card>
          <Card>
            <CardHeader title="Arrangementer og høytider" icon={<CalendarHeart className="h-4 w-4 text-fjord-500" />} />
            <ul className="space-y-2 px-5 pb-5">
              {events.map((e) => (
                <li key={e.name} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm">
                  <div className="min-w-0 flex-1"><p className="font-medium">{e.name}</p><p className="text-xs text-muted">{e.where} · {e.when}</p></div>
                  <Badge tone="green">{e.impact}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
