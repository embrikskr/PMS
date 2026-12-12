"use client";
import { useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import clsx from "clsx";
import { CalendarDays, Check, Plus, Trash2 } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Badge, Button, Card, CardHeader, PageHeader, Photo } from "@/components/app/ui";
import { AiLevel } from "@/components/app/AiLevel";
import { knownPeriods } from "@/lib/pricing/holidays";
import { SEMI_AUTO_MAX_CHANGE_PCT } from "@/lib/pricing/settings";
import type { PricingEvent } from "@/lib/pricing/events";
import { d, kr } from "@/lib/app/format";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { savePricingMode } from "@/lib/app/pricing-client";
import { updateOrgSettingsAction } from "../actions";
import { addPricingEventAction, applyPricesAction, removePricingEventAction } from "./actions";
import { bookingPace, fetchPreview, usePricingSuggestions } from "./client";

type Rec = { current: number; rec: number; minStay?: number; booked: boolean; reasons: string[] };

const iso = (day: Date) => format(day, "yyyy-MM-dd");
const noon = (date: string) => new Date(`${date}T12:00:00`);
const span = (from: string, to: string) => (from === to ? d(noon(from), "d. MMM") : `${d(noon(from), "d. MMM")} – ${d(noon(to), "d. MMM")}`);

export function PricingView({ initialEvents, eventsError }: { initialEvents: PricingEvent[]; eventsError: string | null }) {
  const data = useData();
  const { nightlyRate, properties, today, occupancy, org, gaps, staysOn, bookings } = data;
  const savedAuto = (org.settings.pricing_autopilot ?? {}) as Record<string, boolean>;
  const [auto, setAutoState] = useState<Record<string, boolean>>(Object.fromEntries(properties.map((p) => [p.id, !!savedAuto[p.id]])));
  const [applied, setApplied] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [selected, setSelected] = useState(properties[0]?.id ?? "");
  const [events, setEvents] = useState<PricingEvent[]>(initialEvents);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i)), [today]);
  const isBooked = (pid: string, day: Date) => staysOn(day).some((b) => b.propertyId === pid);
  const engine = usePricingSuggestions({ properties, today, days: 60, nightlyRate, isBooked, events, bookings });
  const server = engine.data;
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  /** Forslag fra prismotoren. Uten svar fra motoren vises bare dagens pris: ingen lokal gjetting. */
  function recommend(pid: string, day: Date): Rec {
    const p = properties.find((x) => x.id === pid)!;
    const current = nightlyRate(p, day);
    const booked = isBooked(pid, day);
    const n = server[pid]?.byDate[iso(day)];
    if (!n || booked) return { current, rec: current, booked, reasons: [] };
    return { current, rec: n.price, minStay: n.minStay, booked: false, reasons: n.reasons };
  }

  if (!properties.length) {
    return (
      <div>
        <PageHeader title="Smart prising" />
        <Card className="p-8 text-center text-sm text-muted">Legg til en eiendom med grunnpris for å få prisforslag.</Card>
      </div>
    );
  }
  const p = properties.find((x) => x.id === selected) ?? properties[0];

  /** Lar AI se over regelprisene for valgt eiendom. Får bare de samme dataene som regelmotoren. */
  async function reviewWithAi() {
    setAiBusy(true);
    setAiNote(null);
    try {
      const res = await fetchPreview({ property: p, today, days: 60, nightlyRate, isBooked, events, bookings, useAi: true });
      engine.setProperty(p.id, res);
      if (!res.aiUsed) setAiNote("AI er ikke satt opp her. Forslagene følger prisreglene.");
      else if (!Object.values(res.byDate).some((n) => n.reasons.some((r) => r.startsWith("AI:")))) setAiNote("AI så over prisene og hadde ingen endringer.");
    } catch {
      setAiNote("AI er ikke tilgjengelig akkurat nå. Forslagene følger prisreglene.");
    } finally {
      setAiBusy(false);
    }
  }

  function setAuto(id: string, on: boolean) {
    const next = { ...auto, [id]: on };
    setAutoState(next);
    void updateOrgSettingsAction({ pricing_autopilot: next })
      .then((r) => {
        if (!r.ok) {
          // Ikke lagret (f.eks. uten rettigheter): vis det, og sett bryteren tilbake.
          setAutoState((cur) => ({ ...cur, [id]: !on }));
          setNotice({ text: `${r.error} Valget ble ikke lagret.`, error: true });
          return;
        }
        // Halvautomatisk kjøres av den daglige prisjobben på serveren. Finnes ikke i demomodus.
        void savePricingMode(id, on).catch(() => {});
      })
      .catch(() => {
        setAutoState((cur) => ({ ...cur, [id]: !on }));
        setNotice({ text: "Fikk ikke kontakt med serveren. Valget ble ikke lagret.", error: true });
      });
  }

  /** Skriver anbefalte priser for de neste 14 nettene til kalenderen (samme felt som kalenderen og bookingsiden leser). */
  async function apply(ids: string[]) {
    setBusy(ids.length > 1 ? "all" : ids[0]);
    setNotice(null);
    const items: { propertyId: string; date: string; price: number; minStay?: number }[] = [];
    for (const id of ids) {
      for (const day of days) {
        const r = recommend(id, day);
        if (r.booked || (r.rec === r.current && !r.minStay)) continue;
        items.push({ propertyId: id, date: iso(day), price: r.rec, minStay: r.minStay });
      }
    }
    if (!items.length) {
      setBusy(null);
      setNotice({ text: engine.loading ? "Forslagene lastes fortsatt." : "Ingen forslag å bruke. Prisene følger allerede anbefalingen." });
      return;
    }
    const res = await applyPricesAction(items);
    setBusy(null);
    if (!res.ok) return setNotice({ text: `${res.error} Ingen priser ble endret.`, error: true });
    setApplied((s) => ({ ...s, ...Object.fromEntries(ids.map((id) => [id, true])) }));
    setNotice({ text: `${res.data.nights} ${res.data.nights === 1 ? "natt" : "netter"} oppdatert i kalenderen.` });
  }

  const chart = Array.from({ length: 60 }, (_, i) => {
    const day = addDays(today, i);
    const r = recommend(p.id, day);
    return { name: d(day, "d. MMM"), Nåpris: r.current, Anbefalt: r.booked ? null : r.rec };
  });
  const freeNights30 = properties.reduce((sum, x) => sum + Array.from({ length: 30 }, (_, i) => addDays(today, i)).filter((day) => !isBooked(x.id, day)).length, 0);
  const pace = bookingPace(bookings, p.id, today);
  const why = Object.values(server[p.id]?.byDate ?? {})
    .filter((n) => n.changed)
    .slice(0, 8);
  const periods = knownPeriods(iso(today), 180);
  const sel = server[p.id];

  return (
    <div>
      <PageHeader
        title="Smart prising"
        actions={<Button variant="primary" disabled={!!busy || engine.loading} onClick={() => apply(properties.map((x) => x.id))}>{busy === "all" ? "Lagrer …" : "Bruk alle forslag"}</Button>}
      />

      {notice && <div role="status" className={clsx("mb-4 rounded-xl px-4 py-3 text-sm ring-1", notice.error ? "bg-rose-50 text-rose-700 ring-rose-100" : "bg-fjord-50 text-fjord-900 ring-fjord-100")}>{notice.text}</div>}
      {engine.error && <div className="mb-4 rounded-xl bg-sol-50 px-4 py-3 text-sm text-sol-600 ring-1 ring-sol-200">Prismotoren svarte ikke for alle eiendommer ({engine.error}). Der vises bare dagens pris.</div>}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-muted">Belegg neste 30 dager</p><p className="mt-1 text-2xl font-semibold tabular-nums">{Math.round(occupancy(today, 30))} %</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Ledige netter neste 30 dager</p><p className="mt-1 text-2xl font-semibold tabular-nums">{freeNights30}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Korte hull neste 30 dager</p><p className="mt-1 text-2xl font-semibold tabular-nums">{gaps(30).length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Eiendommer på halvautomatisk</p><p className="mt-1 text-2xl font-semibold tabular-nums">{Object.values(auto).filter(Boolean).length}/{properties.length}</p></Card>
      </div>

      <Card className="mb-6 overflow-hidden">
        <CardHeader title="Anbefalte priser neste 14 dager" subtitle="Tallet er dagens pris. Pilen viser forslaget. Hold over en natt for begrunnelsen." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-xs">
            <thead>
              <tr className="border-y border-sand-200 bg-sand-50 text-muted">
                <th className="px-4 py-2 text-left font-medium">Eiendom</th>
                <th className="px-2 py-2 font-medium" title={`Forslag: du godkjenner alle priser. Halvautomatisk: endringer på inntil ${SEMI_AUTO_MAX_CHANGE_PCT} % brukes av den daglige prisjobben, større venter på deg.`}>AI-nivå</th>
                {days.map((day) => <th key={+day} className="px-1 py-2 font-medium"><div className="capitalize">{d(day, "EEE")}</div><div>{day.getDate()}</div></th>)}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {properties.map((x) => (
                <tr key={x.id} className={clsx("border-b border-sand-100", p.id === x.id && "bg-fjord-50/50")}>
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
                      onChange={(v) => setAuto(x.id, v)}
                      label={`AI-nivå for ${x.nickname}`}
                      hints={{
                        draft: "Du godkjenner alle prisendringer selv.",
                        semi: `Endringer på inntil ${SEMI_AUTO_MAX_CHANGE_PCT} % brukes av den daglige prisjobben. Større endringer venter på deg.`,
                      }}
                    />
                  </td>
                  {days.map((day) => {
                    const r = recommend(x.id, day);
                    const diff = r.current ? (r.rec - r.current) / r.current : 0;
                    return (
                      <td key={+day} className="px-0.5 py-1.5">
                        <div
                          className={clsx(
                            "rounded-lg px-1 py-1.5 text-center tabular-nums",
                            r.booked ? "bg-sand-100 text-muted line-through decoration-sand-300" : diff > 0.03 ? "bg-emerald-50 text-emerald-800" : diff < -0.03 ? "bg-rose-50 text-rose-700" : "bg-white ring-1 ring-sand-200",
                          )}
                          title={r.booked ? "Booket" : [`Nå ${kr(r.current)}`, r.rec !== r.current ? `Forslag ${kr(r.rec)}` : "", ...r.reasons].filter(Boolean).join("\n")}
                        >
                          <div className="font-semibold">{Math.round(r.current).toLocaleString("nb-NO")}</div>
                          {!r.booked && Math.abs(diff) > 0.03 && (
                            <div className="text-[9px]">{diff > 0 ? "▲" : "▼"} {Math.round(Math.abs(diff) * 100)} %</div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-3">
                    {applied[x.id] ? <Badge tone="green"><Check className="h-3 w-3" />Lagret</Badge> : <Button size="sm" disabled={!!busy || engine.loading} onClick={() => apply([x.id])}>{busy === x.id ? "…" : "Bruk"}</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={`${p.name}: neste 60 dager`} subtitle="Dagens pris og anbefalt pris for ledige netter" />
            <div className="h-72 px-2 pb-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chart} margin={{ left: 8, right: 16 }}>
                  <CartesianGrid vertical={false} stroke="#ede7db" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} interval={6} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                  <YAxis tickLine={false} axisLine={false} width={50} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                  <Tooltip formatter={(v) => kr(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 }} />
                  <Line type="stepAfter" dataKey="Nåpris" stroke="#ddd3c1" strokeWidth={2} dot={false} />
                  <Line type="stepAfter" dataKey="Anbefalt" stroke="#255fac" strokeWidth={2.5} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <EventsCard
            events={events}
            properties={properties.map((x) => ({ id: x.id, name: x.nickname || x.name }))}
            loadError={eventsError}
            minDate={iso(today)}
            onAdd={(e) => setEvents((list) => [...list, e].sort((a, b) => a.from.localeCompare(b.from)))}
            onRemove={(id) => setEvents((list) => list.filter((e) => e.id !== id))}
          />
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-sm font-semibold text-ink">Hvorfor denne prisen?</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Forslagene bygger på eget belegg, hull mellom bookinger, ukedag, helligdager og skoleferier, tid til ankomst og arrangementer du legger inn selv. Vi bruker ikke markedsdata eller konkurrentpriser.
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-sand-50 p-3"><dt className="text-muted">Belegg neste 30 dager</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{sel ? `${sel.occupancyPct} %` : `${Math.round(occupancy(today, 30, p.id))} %`}</dd></div>
              <div className="rounded-xl bg-sand-50 p-3"><dt className="text-muted">Nye bookinger siste 30 dager</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{pace.last30} <span className="font-normal text-muted">({pace.previous30} de 30 før)</span></dd></div>
            </dl>
            {sel?.aiUsed && sel.summary && <p className="mt-3 rounded-xl bg-fjord-50 p-3 text-sm text-fjord-900">{sel.summary}</p>}
            {engine.loading && !sel ? (
              <p className="mt-3 text-xs text-muted">Regner ut forslag …</p>
            ) : why.length === 0 ? (
              <p className="mt-3 text-xs text-muted">Ingen forslag til endring for {p.nickname} akkurat nå.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {why.map((n) => (
                  <li key={n.date} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="font-medium capitalize text-ink">{d(noon(n.date), "EEE d. MMM")}</span>
                      <span className="block text-muted">{n.reasons.join(" · ")}</span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="block font-semibold">{kr(n.price)}</span>
                      {n.price !== n.currentPrice && <span className="text-muted line-through">{kr(n.currentPrice)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {aiNote && <p className="mt-3 text-xs text-muted">{aiNote}</p>}
            <Button size="sm" className="mt-4" disabled={aiBusy || engine.loading} onClick={reviewWithAi}>
              {aiBusy ? "Ser over …" : "La AI se over prisene"}
            </Button>
          </Card>

          <Card>
            <CardHeader title="Helligdager og skoleferier" subtitle="Faste datoer det neste halvåret. Skoleferier varierer litt mellom fylker." icon={<CalendarDays className="h-4 w-4 text-fjord-500" />} />
            <ul className="space-y-2 px-5 pb-5">
              {periods.map((e) => (
                <li key={`${e.kind}-${e.name}-${e.from}`} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm">
                  <div className="min-w-0 flex-1"><p className="font-medium">{e.name}</p><p className="text-xs text-muted">{span(e.from, e.to)}</p></div>
                  <Badge tone={e.kind === "helligdag" ? "fjord" : "neutral"}>{e.kind === "helligdag" ? "Helligdag" : "Skoleferie"}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function EventsCard({
  events,
  properties,
  loadError,
  minDate,
  onAdd,
  onRemove,
}: {
  events: PricingEvent[];
  properties: { id: string; name: string }[];
  loadError: string | null;
  minDate: string;
  onAdd: (e: PricingEvent) => void;
  onRemove: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pct, setPct] = useState("20");
  const [propertyId, setPropertyId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(loadError);
  const field = "mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400";

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const adjustPct = Number(pct.replace(",", "."));
    if (!name.trim() || !from || !Number.isFinite(adjustPct)) return setError("Fyll inn navn, dato og justering.");
    setBusy(true);
    const res = await addPricingEventAction({ name, from, to: to || from, adjustPct, propertyId: propertyId || null });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onAdd(res.data);
    setName("");
    setFrom("");
    setTo("");
  }
  async function remove(id: string) {
    setError(null);
    const res = await removePricingEventAction(id);
    if (!res.ok) return setError(res.error);
    onRemove(id);
  }
  const propName = (id: string | null) => (id ? (properties.find((p) => p.id === id)?.name ?? "Én eiendom") : "Alle eiendommer");

  return (
    <Card>
      <CardHeader title="Egne arrangementer" subtitle="Konserter, messer, festivaler og andre datoer du vet gir mer eller mindre etterspørsel. Prisforslagene tar hensyn til dem." />
      <div className="px-5 pb-5">
        {events.length === 0 ? (
          <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">Du har ikke lagt inn noen arrangementer.</p>
        ) : (
          <ul className="space-y-2">
            {events.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{e.name}</p><p className="text-xs text-muted">{span(e.from, e.to)} · {propName(e.propertyId)}</p></div>
                <Badge tone={e.adjustPct >= 0 ? "green" : "amber"}>{e.adjustPct > 0 ? "+" : ""}{e.adjustPct} %</Badge>
                <button onClick={() => remove(e.id)} className="rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-rose-700 cursor-pointer" aria-label={`Slett ${e.name}`}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-6">
          <label className="block text-xs font-medium text-muted sm:col-span-3">Navn
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="F.eks. Bergenfest" className={field} />
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-3">Gjelder
            <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className={field}>
              <option value="">Alle eiendommer</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-2">Fra og med
            <input type="date" value={from} min={minDate} onChange={(e) => setFrom(e.target.value)} className={field} />
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-2">Til og med
            <input type="date" value={to} min={from || minDate} onChange={(e) => setTo(e.target.value)} className={field} />
          </label>
          <label className="block text-xs font-medium text-muted sm:col-span-2">Prisjustering i prosent
            <input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d.,+-]/g, ""))} className={field} />
          </label>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-6">{error}</p>}
          <div className="sm:col-span-6"><Button type="submit" disabled={busy}><Plus className="h-4 w-4" />{busy ? "Lagrer …" : "Legg til arrangement"}</Button></div>
        </form>
      </div>
    </Card>
  );
}
