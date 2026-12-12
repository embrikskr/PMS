import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { BRAND } from "@/lib/brand";
import { features } from "@/lib/marketing/features";
import { solutions } from "@/lib/marketing/content";
import { BrandIcon } from "./ChannelLogos";

const groups = [
  {
    title: "Plattform",
    links: [
      { href: "/funksjoner", name: "Alle funksjoner" },
      ...features.slice(0, 7).map((f) => ({ href: `/funksjoner/${f.slug}`, name: f.name })),
    ],
  },
  {
    title: "Løsninger",
    links: [
      ...solutions.map((s) => ({ href: `/losninger/${s.slug}`, name: s.name })),
      { href: "/integrasjoner", name: "Integrasjoner" },
      { href: "/priser", name: "Priser" },
      { href: "/bytt", name: `Bytt til ${BRAND.name}` },
    ],
  },
  {
    title: "Ressurser",
    links: [
      { href: "/blogg", name: "Blogg" },
      { href: "/hjelp", name: "Hjelpesenter" },
      { href: "/kunder", name: "Pilotprogram" },
      { href: "/partnere", name: "Partnere" },
      { href: "/demo", name: "Bestill demo" },
    ],
  },
  {
    title: "Selskapet",
    links: [
      { href: "/om-oss", name: "Om oss" },
      { href: "/karriere", name: "Karriere" },
      { href: "/kontakt", name: "Kontakt" },
      { href: "/sikkerhet", name: "Sikkerhet" },
      { href: "/personvern", name: "Personvern" },
      { href: "/vilkar", name: "Vilkår" },
      { href: "/informasjonskapsler", name: "Informasjonskapsler" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="overflow-hidden bg-fjord-950 text-fjord-200">
      <div className="mx-auto max-w-7xl px-5 pt-16 pb-10 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo tone="light" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-fjord-300">
              Utleiesystemet for hytter og leiligheter i Norden. Kanaler, gjester, renhold og betaling, samlet på ett sted.
            </p>
            <p className="mt-6 font-mono text-[11px] tracking-[0.08em] text-fjord-400 uppercase">Laget i Norge · Data lagret i EU</p>
            <div className="mt-6 flex gap-3">
              <a href="https://www.instagram.com" className="rounded-md border border-white/10 p-2.5 hover:border-white/30" aria-label="Instagram">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 2c-2.7 0-3 0-4.1.1C4.3 2.2 2.2 4.3 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.1 3.6 2.2 5.7 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.6-.1 5.7-2.2 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.1-3.6-2.2-5.7-5.8-5.8C15 2 14.7 2 12 2Z"/></svg>
              </a>
              <a href="https://www.linkedin.com" className="rounded-md border border-white/10 p-2.5 hover:border-white/30" aria-label="LinkedIn">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm6.5 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4V9.5Z"/></svg>
              </a>
              <a href="https://www.facebook.com" className="rounded-md border border-white/10 p-2.5 hover:border-white/30" aria-label="Facebook">
                <BrandIcon name="messenger" mono className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {groups.map((g) => (
              <div key={g.title}>
                <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-fjord-400 uppercase">{g.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-sm text-fjord-200 transition hover:text-white">
                        {l.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-8 text-xs text-fjord-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {BRAND.name}. Alle rettigheter forbeholdt.</p>
          <p>Norsk · Svenska · Dansk · Suomi · English</p>
        </div>
      </div>
      <p
        aria-hidden
        className="pointer-events-none -mb-[0.22em] text-center font-display text-[22vw] leading-none font-bold tracking-[-0.06em] text-white/[0.04] select-none"
      >
        {BRAND.wordmark}
      </p>
    </footer>
  );
}
