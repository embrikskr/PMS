"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { differenceInCalendarDays, startOfYear, addYears } from "date-fns";
import { AlertTriangle, BadgeCheck, CalendarRange, Info, Landmark, ShieldCheck } from "lucide-react";
import { Badge, Card, CardHeader, PageHeader, Progress } from "@/components/app/ui";
import { useData } from "@/lib/app/store";

/** Kommuner som har fått godkjent besøksbidrag (Regjeringen 28.10.2026), tidligst fra 1.1.2027. */
const VISITOR_LEVY: Record<string, { kommune: string; from: string; rate: number }> = {
  Tromsø: { kommune: "Tromsø", from: "1.1.2027", rate: 3 },
  Svolvær: { kommune: "Vågan", from: "1.1.2027", rate: 3 },
  Henningsvær: { kommune: "Vågan", from: "1.1.2027", rate: 3 },
  Stranda: { kommune: "Stranda", from: "1.1.2027", rate: 3 },
  Geiranger: { kommune: "Stranda", from: "1.1.2027", rate: 3 },
};

const EU_COUNTRIES = ["Sverige", "Danmark"];

export default function RulesPage() {
  const { properties, activeBookings, today } = useData();
  const [regNo, setRegNo] = useState<Record<string, string>>({});
  const [limits, setLimits] = useState<Record<string, number>>({});

  const yearStart = startOfYear(today);
  const yearEnd = addYears(yearStart, 1);
  const nightsThisYear = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of activeBookings) {
      if ((b.kind ?? "reservation") !== "reservation") continue;
      const start = b.checkIn < yearStart ? yearStart : b.checkIn;
      const end = b.checkOut > yearEnd ? yearEnd : b.checkOut;
      const n = Math.max(0, differenceInCalendarDays(end, start));
      m.set(b.propertyId, (m.get(b.propertyId) ?? 0) + n);
    }
    return m;
  }, [activeBookings, yearStart, yearEnd]);

  const needsReg = properties.filter((p) => EU_COUNTRIES.includes(p.country));
  const missingReg = needsReg.filter((p) => !regNo[p.id]);
  const levy = properties.filter((p) => VISITOR_LEVY[p.city]);

  return (
    <div>
      <PageHeader title="Regler og registrering" subtitle="Hold oversikt over registreringsnummer, dagsgrenser og besøksbidrag for hver eiendom." />

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <Card className="flex items-start gap-3 p-4">
          <ShieldCheck className={missingReg.length ? "mt-0.5 h-5 w-5 text-sol-500" : "mt-0.5 h-5 w-5 text-emerald-600"} />
          <div>
            <p className="text-sm font-semibold">{missingReg.length ? `${missingReg.length} mangler registreringsnummer` : "Registrering i orden"}</p>
            <p className="text-xs text-muted">EU-regler for korttidsutleie gjelder i Sverige, Danmark og Finland fra 20. mai 2026.</p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <Landmark className="mt-0.5 h-5 w-5 text-fjord-500" />
          <div>
            <p className="text-sm font-semibold">{levy.length} {levy.length === 1 ? "eiendom" : "eiendommer"} med besøksbidrag</p>
            <p className="text-xs text-muted">Tromsø, Vågan og Stranda kan kreve 3 % fra 1. januar 2027. Beregnes automatisk.</p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <CalendarRange className="mt-0.5 h-5 w-5 text-fjord-500" />
          <div>
            <p className="text-sm font-semibold">Dagsteller for {today.getFullYear()}</p>
            <p className="text-xs text-muted">Danmark innfører grenser på 30, 70 og 100 dager. Du får varsel før grensen nås.</p>
          </div>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Eiendommer" subtitle="Registreringsnummeret vises på bookingsiden og sendes til kanalene" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-y border-sand-200 text-left text-xs text-muted">
                <th className="px-5 py-2.5 font-medium">Eiendom</th>
                <th className="px-3 py-2.5 font-medium">Land</th>
                <th className="px-3 py-2.5 font-medium">Registreringsnummer</th>
                <th className="px-3 py-2.5 font-medium">Besøksbidrag</th>
                <th className="px-3 py-2.5 font-medium">Utleid i år</th>
                <th className="px-5 py-2.5 font-medium">Grense</th>
              </tr>
            </thead>
            <tbody>
              {properties.map((p) => {
                const eu = EU_COUNTRIES.includes(p.country);
                const lv = VISITOR_LEVY[p.city];
                const nights = nightsThisYear.get(p.id) ?? 0;
                const limit = limits[p.id] ?? (p.country === "Danmark" ? 70 : 0);
                const pct = limit ? (nights / limit) * 100 : 0;
                return (
                  <tr key={p.id} className="border-b border-sand-100 align-middle">
                    <td className="px-5 py-3">
                      <Link href={`/app/eiendommer/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                      <p className="text-xs text-muted">{p.city}</p>
                    </td>
                    <td className="px-3 py-3">{p.country}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <input
                          value={regNo[p.id] ?? ""}
                          onChange={(e) => setRegNo({ ...regNo, [p.id]: e.target.value })}
                          placeholder={eu ? "Påkrevd" : "Ikke påkrevd ennå"}
                          className="h-8 w-44 rounded-lg bg-white px-2.5 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400"
                        />
                        {eu && !regNo[p.id] && <AlertTriangle className="h-4 w-4 text-sol-500" aria-label="Mangler" />}
                        {regNo[p.id] && <BadgeCheck className="h-4 w-4 text-emerald-600" aria-label="Lagt inn" />}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {lv ? <Badge tone="amber">{lv.kommune}: {lv.rate} % fra {lv.from}</Badge> : <span className="text-xs text-muted">Ikke innført</span>}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {nights} netter
                      {limit > 0 && <Progress value={pct} className="mt-1 w-28" color={pct >= 90 ? "bg-rose-500" : pct >= 75 ? "bg-sol-400" : "bg-fjord-500"} />}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={limit}
                        onChange={(e) => setLimits({ ...limits, [p.id]: Number(e.target.value) })}
                        className="h-8 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none"
                        aria-label={`Dagsgrense for ${p.name}`}
                      >
                        <option value={0}>Ingen</option>
                        <option value={30}>30 dager</option>
                        <option value={70}>70 dager</option>
                        <option value={100}>100 dager</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="flex items-start gap-3 p-5 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-fjord-500" />
        <div className="space-y-1 text-muted">
          <p><b className="text-ink">Norge:</b> EU-forordningen om korttidsutleie er ikke innført ennå. Besøksbidrag er 3 % av prisen uten mva, og rapport per kommune finner du under <Link href="/app/okonomi" className="text-fjord-600 hover:underline">Økonomi</Link>.</p>
          <p><b className="text-ink">Danmark:</b> Grensen gjelder heltårsboliger. Når grensen er nådd, stenger vi kalenderen hvis du slår det på.</p>
          <p><b className="text-ink">Sverige og Finland:</b> Legg inn nummeret fra kommunen eller myndighetene der det kreves.</p>
          <p className="text-xs">Dette er en oversikt og ikke juridisk råd. Sjekk alltid med kommunen.</p>
        </div>
      </Card>
    </div>
  );
}
