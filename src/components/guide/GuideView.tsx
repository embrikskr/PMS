"use client";
import { useState } from "react";
import { Car, Check, Clock, Copy, ExternalLink, FileText, Heart, KeyRound, LogOut, MapPin, Phone, ScrollText, Siren, Wifi } from "lucide-react";
import type { PublicGuidebook, SectionKind } from "@/lib/guidebook/types";

const ICONS: Record<SectionKind, React.ComponentType<{ className?: string }>> = {
  welcome: Heart,
  arrival: KeyRound,
  wifi: Wifi,
  rules: ScrollText,
  parking: Car,
  checkout: LogOut,
  tips: MapPin,
  emergency: Siren,
  custom: FileText,
};

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium hover:bg-white/25"
    >
      {done ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {done ? "Kopiert" : "Kopier"}
    </button>
  );
}

function mapsLink(q: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Selve gjesteguiden. Brukes av den offentlige siden og forhåndsvisningen i editoren. */
export function GuideView({ guide, compact = false }: { guide: PublicGuidebook; compact?: boolean }) {
  const f = guide.facts;
  const sections = guide.sections.filter((s) => !s.hidden);
  return (
    <div className="bg-sand-50 text-ink">
      <header className="relative overflow-hidden bg-fjord-900 text-white">
        {guide.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={guide.coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-55" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,26,27,0.15),rgba(6,26,27,0.85))]" />
        <div className={`relative mx-auto max-w-2xl px-5 ${compact ? "pt-16 pb-6" : "pt-28 pb-8 sm:pt-40"}`}>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/70">{[guide.propertyName, guide.city].filter(Boolean).join(" · ")}</p>
          <h1 className={`mt-2 font-display font-semibold leading-tight ${compact ? "text-2xl" : "text-3xl sm:text-4xl"}`}>{guide.title}</h1>
          {guide.intro && <p className="mt-3 max-w-xl text-sm text-white/85 sm:text-base">{guide.intro}</p>}
        </div>
      </header>

      <div className={`mx-auto max-w-2xl px-4 ${compact ? "-mt-3" : "-mt-5"} relative`}>
        <div className={`grid grid-cols-2 gap-2 ${compact ? "" : "sm:grid-cols-4"}`}>
          {(f.checkInTime || f.checkOutTime) && (
            <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand-200">
              <p className="flex items-center gap-1 text-[11px] font-medium text-muted">
                <Clock className="h-3 w-3" />
                Inn / ut
              </p>
              <p className="mt-0.5 text-sm font-semibold">
                {f.checkInTime ?? "–"} / {f.checkOutTime ?? "–"}
              </p>
            </div>
          )}
          {f.wifiName && (
            <div className="col-span-2 rounded-2xl bg-fjord-800 p-3 text-white shadow-sm">
              <p className="flex items-center justify-between text-[11px] font-medium text-white/70">
                <span className="flex items-center gap-1">
                  <Wifi className="h-3 w-3" />
                  Wi-Fi
                </span>
                {f.wifiPassword && <CopyButton text={f.wifiPassword} />}
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold">
                {f.wifiName}
                {f.wifiPassword && <span className="font-normal text-white/80"> · {f.wifiPassword}</span>}
              </p>
            </div>
          )}
          {f.hostPhone && (
            <a href={`tel:${f.hostPhone.replace(/\s/g, "")}`} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand-200 hover:ring-fjord-300">
              <p className="flex items-center gap-1 text-[11px] font-medium text-muted">
                <Phone className="h-3 w-3" />
                {f.hostName ?? "Vert"}
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-fjord-700">{f.hostPhone}</p>
            </a>
          )}
        </div>

        {f.address && (
          <a href={f.mapUrl || mapsLink(f.address)} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 rounded-2xl bg-white p-3 text-sm shadow-sm ring-1 ring-sand-200 hover:ring-fjord-300">
            <MapPin className="h-4 w-4 shrink-0 text-fjord-500" />
            <span className="flex-1">{f.address}</span>
            <span className="text-xs font-medium text-fjord-600">Vis i kart</span>
          </a>
        )}

        {!compact && sections.length > 3 && (
          <nav className="mt-6 flex gap-2 overflow-x-auto pb-1" aria-label="Innhold">
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium ring-1 ring-sand-200 hover:bg-fjord-50">
                {s.title}
              </a>
            ))}
          </nav>
        )}

        <div className="mt-6 space-y-4 pb-16">
          {sections.map((s) => {
            const Icon = ICONS[s.kind] ?? FileText;
            return (
              <section key={s.id} id={s.id} className="scroll-mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand-200">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-fjord-900">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-fjord-50 text-fjord-600">
                    <Icon className="h-4 w-4" />
                  </span>
                  {s.title}
                </h2>
                {s.body && <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink/85">{s.body}</p>}
                {s.items && s.items.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {s.items.map((it, i) => (
                      <li key={i} className="rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">
                              {it.name}
                              {it.category && <span className="ml-2 rounded-full bg-fjord-50 px-2 py-0.5 text-[10px] font-medium text-fjord-700">{it.category}</span>}
                            </p>
                            {it.description && <p className="mt-0.5 text-sm text-ink/75">{it.description}</p>}
                          </div>
                          <a
                            href={it.url || mapsLink(`${it.name} ${guide.city ?? ""}`)}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Åpne ${it.name}`}
                            className="rounded-lg p-1.5 text-fjord-600 hover:bg-white"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
      <footer className="pb-10 text-center text-xs text-muted">
        {guide.orgName} · Laget med <span className="font-semibold text-fjord-700">Fjordly</span>
      </footer>
    </div>
  );
}
