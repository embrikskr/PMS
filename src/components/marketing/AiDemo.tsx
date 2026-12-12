"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { MessageCircle, Sparkles, TrendingUp, BarChart3 } from "lucide-react";

const scenarios = [
  {
    key: "gjest",
    label: "Svar til gjest",
    icon: MessageCircle,
    user: { who: "Gjest via Booking.com, på tysk", text: "Hallo! Gibt es in der Hütte eine Sauna und wie heizen wir sie?" },
    los: "Hallo Anna! Ja, die Hütte hat eine Holzsauna. Holz liegt im Schuppen links vom Eingang. Zünde den Ofen etwa 45 Minuten vorher an, dann ist sie bei ca. 70 °C. Viel Spaß!",
    note: "Hentet fra gjesteguiden: «Badstue» · oversatt fra norsk",
  },
  {
    key: "pris",
    label: "Prisforslag",
    icon: TrendingUp,
    user: { who: "Deg", text: "Hva bør jeg ta for Fjelltoppen i vinterferien uke 8?" },
    los: "Lignende hytter i Trysil er 94 % booket for uke 8, og snittprisen har steget 11 % siden i fjor. Jeg foreslår 3 450 kr per natt (nå 2 900), med minimum 5 netter. Skal jeg oppdatere alle kanaler?",
    note: "Basert på 38 sammenlignbare enheter · du godkjenner før endring",
  },
  {
    key: "drift",
    label: "Spør om driften",
    icon: BarChart3,
    user: { who: "Deg", text: "Hvem vasker før helgen, og mangler noe?" },
    los: "Fredag: Bjørkelia (Kari, kl. 11–14) og Løkka 3B (Renholdsbyrået, kl. 12). Lørdag: Sjøbua (Ahmed, kl. 10). Kari meldte at det er lite oppvaskmiddel i Bjørkelia. Jeg har lagt det til i innkjøpslista.",
    note: "Fra oppgaver og renholdsrapporter denne uka",
  },
];

export function AiDemo() {
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  const s = scenarios[active];

  useEffect(() => {
    setShown(0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(s.los.length);
      return;
    }
    let t: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      t = setInterval(() => {
        setShown((n) => {
          if (n >= s.los.length) {
            if (t) clearInterval(t);
            return n;
          }
          return n + 3;
        });
      }, 18);
    }, 600);
    return () => {
      clearTimeout(start);
      if (t) clearInterval(t);
    };
  }, [active, s.los.length]);

  return (
    <div className="rounded-3xl bg-fjord-900/60 p-2 ring-1 ring-white/10 backdrop-blur">
      <div className="flex flex-wrap gap-1 p-1">
        {scenarios.map((sc, i) => (
          <button
            key={sc.key}
            type="button"
            onClick={() => setActive(i)}
            className={clsx(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
              i === active ? "bg-white text-fjord-900" : "text-fjord-100 hover:bg-white/10",
            )}
          >
            <sc.icon className="h-4 w-4" aria-hidden />
            {sc.label}
          </button>
        ))}
      </div>
      <div className="mt-1 min-h-[300px] rounded-[1.25rem] bg-white p-5 sm:p-6">
        <p className="text-xs font-medium text-muted">{s.user.who}</p>
        <p className="mt-1.5 max-w-[85%] rounded-2xl rounded-tl-sm bg-sand-100 px-4 py-3 text-ink">{s.user.text}</p>
        <div className="mt-5 flex justify-end">
          <div className="max-w-[90%]">
            <p className="flex items-center justify-end gap-1.5 text-xs font-semibold text-nordlys">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Los
            </p>
            <p className="mt-1.5 rounded-2xl rounded-tr-sm bg-fjord-800 px-4 py-3 leading-relaxed text-white" aria-live="polite">
              {s.los.slice(0, shown)}
              {shown < s.los.length && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-sol-300 align-middle" />}
            </p>
            <p className="mt-2 text-right text-xs text-muted">{s.note}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
