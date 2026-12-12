"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown, Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { BRAND } from "@/lib/brand";
import { features, featureGroups } from "@/lib/marketing/features";
import { solutions } from "@/lib/marketing/content";
import { FeatureIcon } from "./FeatureIcon";

type MenuKey = "plattform" | "losninger" | "ressurser";

const resources = [
  { href: "/blogg", name: "Blogg", text: "Guider og nyheter for utleiere" },
  { href: "/hjelp", name: "Hjelpesenter", text: "Svar på det meste, på norsk" },
  { href: "/kunder", name: "Pilotprogram", text: `Bli med og form ${BRAND.name}` },
  { href: "/bytt", name: `Bytt til ${BRAND.name}`, text: "Gratis flytting fra andre system" },
  { href: "/partnere", name: "Partnere", text: "For renhold, regnskap og byråer" },
  { href: "/sikkerhet", name: "Sikkerhet og personvern", text: "Data i EU, GDPR" },
];

export function Header() {
  const [open, setOpen] = useState<MenuKey | null>(null);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(null);
    setMobile(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const toggle = (k: MenuKey) => setOpen((o) => (o === k ? null : k));

  return (
    <header
      ref={ref}
      className={clsx(
        "sticky top-0 z-50 border-b transition-colors",
        scrolled || open ? "border-fjord-900/10 bg-sand-50/90 backdrop-blur-md" : "border-transparent bg-sand-50",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" aria-label={`${BRAND.name} forside`}>
          <Logo />
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Hovedmeny">
          <NavButton label="Plattform" active={open === "plattform"} onClick={() => toggle("plattform")} />
          <NavButton label="Løsninger" active={open === "losninger"} onClick={() => toggle("losninger")} />
          <Link href="/ai" className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-fjord-800 hover:bg-fjord-900/5">
            Los AI
          </Link>
          <Link href="/integrasjoner" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-800 hover:bg-fjord-900/5">
            Integrasjoner
          </Link>
          <Link href="/priser" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-800 hover:bg-fjord-900/5">
            Priser
          </Link>
          <NavButton label="Ressurser" active={open === "ressurser"} onClick={() => toggle("ressurser")} />
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link href="/logg-inn" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-800 hover:bg-fjord-900/5">
            Logg inn
          </Link>
          <Link href="/demo" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-800 hover:bg-fjord-900/5">
            Bestill demo
          </Link>
          <Link href="/registrer" className="ml-1 inline-flex h-9 items-center rounded-md bg-fjord-900 px-3.5 text-sm font-medium text-white hover:bg-fjord-700">
            Prøv gratis
          </Link>
        </div>

        <button
          type="button"
          className="rounded-full p-2 text-fjord-800 hover:bg-fjord-900/5 lg:hidden"
          aria-label={mobile ? "Lukk meny" : "Åpne meny"}
          aria-expanded={mobile}
          onClick={() => setMobile((m) => !m)}
        >
          {mobile ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mega-menyer */}
      {open && (
        <div className="absolute inset-x-0 top-full hidden border-b border-fjord-900/10 bg-sand-50 lg:block">
          <div className="mx-auto max-w-7xl px-8 py-8 animate-rise-in">
            {open === "plattform" && (
              <div className="grid grid-cols-[1fr_1fr_1fr_0.9fr] gap-8">
                {(Object.keys(featureGroups) as (keyof typeof featureGroups)[]).map((g) => (
                  <div key={g}>
                    <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-fjord-400 uppercase">{featureGroups[g].name}</p>
                    <ul className="mt-4 space-y-1">
                      {features
                        .filter((f) => f.group === g)
                        .map((f) => (
                          <li key={f.slug}>
                            <Link href={`/funksjoner/${f.slug}`} className="flex gap-3 rounded-md p-2.5 hover:bg-fjord-900/[0.04]">
                              <FeatureIcon name={f.icon} className="mt-0.5 h-4 w-4 shrink-0 text-fjord-400" />
                              <span>
                                <span className="block text-sm font-semibold text-fjord-900">{f.name}</span>
                                <span className="block text-xs leading-snug text-muted">{f.tagline}</span>
                              </span>
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
                <Link href="/funksjoner" className="group flex flex-col justify-between rounded-md bg-fjord-900 p-6 text-white">
                  <p className="font-mono text-[11px] tracking-[0.08em] text-fjord-300 uppercase">12 moduler</p>
                  <div>
                    <p className="font-display text-2xl font-semibold tracking-[-0.03em]">Alle funksjoner</p>
                    <p className="mt-1 text-sm text-fjord-300 group-hover:text-white">Se hele oversikten →</p>
                  </div>
                </Link>
              </div>
            )}
            {open === "losninger" && (
              <div className="grid grid-cols-4 gap-4">
                {solutions.map((s) => (
                  <Link key={s.slug} href={`/losninger/${s.slug}`} className="border-l border-fjord-900/10 py-1 pr-4 pl-5 hover:border-sol-500">
                    <p className="font-display text-lg font-semibold tracking-[-0.02em] text-fjord-900">{s.name}</p>
                    <p className="mt-1.5 text-sm text-muted">{s.short}</p>
                  </Link>
                ))}
              </div>
            )}
            {open === "ressurser" && (
              <div className="grid grid-cols-3 gap-2">
                {resources.map((r) => (
                  <Link key={r.href} href={r.href} className="rounded-md p-3 hover:bg-fjord-900/[0.04]">
                    <p className="text-sm font-semibold text-fjord-900">{r.name}</p>
                    <p className="text-sm text-muted">{r.text}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobilmeny */}
      {mobile && (
        <div className="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-fjord-800/10 bg-sand-50 px-5 pb-8 lg:hidden">
          <MobileGroup title="Plattform" links={features.map((f) => ({ href: `/funksjoner/${f.slug}`, name: f.name }))} />
          <MobileGroup title="Løsninger" links={solutions.map((s) => ({ href: `/losninger/${s.slug}`, name: s.name }))} />
          <MobileGroup
            title="Mer"
            links={[
              { href: "/ai", name: "Los AI" },
              { href: "/integrasjoner", name: "Integrasjoner" },
              { href: "/priser", name: "Priser" },
              ...resources.map((r) => ({ href: r.href, name: r.name })),
              { href: "/om-oss", name: "Om oss" },
              { href: "/kontakt", name: "Kontakt" },
            ]}
          />
          <div className="mt-6 grid gap-3">
            <Link href="/registrer" className="rounded-lg bg-fjord-900 px-4 py-3 text-center font-medium text-white">Prøv gratis i 30 dager</Link>
            <Link href="/logg-inn" className="rounded-md border border-fjord-900/15 px-4 py-3 text-center font-medium text-fjord-800">Logg inn</Link>
          </div>
        </div>
      )}
    </header>
  );
}

function NavButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-expanded={active}
      className={clsx(
        "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-fjord-800 hover:bg-fjord-900/5",
        active && "bg-fjord-900/5",
      )}
    >
      {label}
      <ChevronDown className={clsx("h-4 w-4 transition", active && "rotate-180")} aria-hidden />
    </button>
  );
}

function MobileGroup({ title, links }: { title: string; links: { href: string; name: string }[] }) {
  return (
    <details className="group border-b border-fjord-800/10 py-3" open={title === "Mer"}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-2 font-semibold text-fjord-900">
        {title}
        <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="grid grid-cols-2 gap-1 pb-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="block rounded-lg px-2 py-2 text-sm text-fjord-900 hover:bg-white">
              {l.name}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
