"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Image from "next/image";
import { ChevronDown, Menu, X } from "lucide-react";
import { photos } from "@/lib/marketing/images";
import { Logo } from "@/components/brand/Logo";
import { features, featureGroups } from "@/lib/marketing/features";
import { solutions } from "@/lib/marketing/content";
import { FeatureIcon } from "./FeatureIcon";

type MenuKey = "plattform" | "losninger" | "ressurser";

const resources = [
  { href: "/blogg", name: "Blogg", text: "Guider og nyheter for utleiere" },
  { href: "/hjelp", name: "Hjelpesenter", text: "Svar på det meste, på norsk" },
  { href: "/kunder", name: "Pilotprogram", text: "Bli med og form Fjordly" },
  { href: "/bytt", name: "Bytt til Fjordly", text: "Gratis flytting fra andre system" },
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
        scrolled || open ? "border-fjord-800/10 bg-sand-50/95 backdrop-blur" : "border-transparent bg-sand-50/0",
      )}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" aria-label="Fjordly forside">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Hovedmeny">
          <NavButton label="Plattform" active={open === "plattform"} onClick={() => toggle("plattform")} />
          <NavButton label="Løsninger" active={open === "losninger"} onClick={() => toggle("losninger")} />
          <Link href="/ai" className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            Los AI
          </Link>
          <Link href="/integrasjoner" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            Integrasjoner
          </Link>
          <Link href="/priser" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            Priser
          </Link>
          <NavButton label="Ressurser" active={open === "ressurser"} onClick={() => toggle("ressurser")} />
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link href="/logg-inn" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            Logg inn
          </Link>
          <Link href="/demo" className="rounded-lg border border-fjord-800/15 bg-white px-4 py-2 text-sm font-medium text-fjord-800 hover:border-fjord-800/30">
            Bestill demo
          </Link>
          <Link href="/registrer" className="rounded-lg bg-fjord-800 px-4 py-2 text-sm font-medium text-white hover:bg-fjord-700">
            Prøv gratis
          </Link>
        </div>

        <button
          type="button"
          className="rounded-full p-2 text-fjord-900 hover:bg-fjord-50 lg:hidden"
          aria-label={mobile ? "Lukk meny" : "Åpne meny"}
          aria-expanded={mobile}
          onClick={() => setMobile((m) => !m)}
        >
          {mobile ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mega-menyer */}
      {open && (
        <div className="absolute inset-x-0 top-full hidden border-b border-fjord-800/10 bg-sand-50 shadow-xl shadow-fjord-900/5 lg:block">
          <div className="mx-auto max-w-7xl px-8 py-8 animate-rise-in">
            {open === "plattform" && (
              <div className="grid grid-cols-[1fr_1fr_1fr_0.9fr] gap-8">
                {(Object.keys(featureGroups) as (keyof typeof featureGroups)[]).map((g) => (
                  <div key={g}>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-fjord-500">{featureGroups[g].name}</p>
                    <ul className="mt-4 space-y-1">
                      {features
                        .filter((f) => f.group === g)
                        .map((f) => (
                          <li key={f.slug}>
                            <Link href={`/funksjoner/${f.slug}`} className="flex gap-3 rounded-xl p-2.5 hover:bg-white">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fjord-50 text-fjord-700">
                                <FeatureIcon name={f.icon} className="h-4 w-4" />
                              </span>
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
                <Link href="/funksjoner" className="group relative flex flex-col justify-end overflow-hidden rounded-xl p-6 text-white">
                  <Image src={photos.snowCabin.src} alt="" fill sizes="300px" className="-z-10 object-cover" />
                  <span className="absolute inset-0 -z-10 bg-gradient-to-t from-fjord-950/90 to-fjord-950/10" />
                  <p className="font-display text-2xl font-semibold">Alle funksjoner</p>
                  <p className="mt-1 text-sm text-fjord-100">Se hele oversikten →</p>
                </Link>
              </div>
            )}
            {open === "losninger" && (
              <div className="grid grid-cols-4 gap-4">
                {solutions.map((s) => (
                  <Link key={s.slug} href={`/losninger/${s.slug}`} className="rounded-2xl border border-fjord-800/10 bg-white p-5 hover:border-fjord-800/25">
                    <p className="font-display text-lg font-semibold text-fjord-900">{s.name}</p>
                    <p className="mt-1.5 text-sm text-muted">{s.short}</p>
                  </Link>
                ))}
              </div>
            )}
            {open === "ressurser" && (
              <div className="grid grid-cols-3 gap-2">
                {resources.map((r) => (
                  <Link key={r.href} href={r.href} className="rounded-xl p-3 hover:bg-white">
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
            <Link href="/registrer" className="rounded-lg bg-fjord-800 px-4 py-3 text-center font-medium text-white">Prøv gratis i 30 dager</Link>
            <Link href="/logg-inn" className="rounded-lg border border-fjord-800/15 bg-white px-4 py-3 text-center font-medium text-fjord-800">Logg inn</Link>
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
        "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50",
        active && "bg-fjord-50",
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
