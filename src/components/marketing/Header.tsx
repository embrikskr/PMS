"use client";

import { joinHref } from "@/lib/features";
import { LocalLink } from "./LocalLink";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Image from "next/image";
import { ChevronDown, Menu, Sparkles, X } from "lucide-react";
import { photos } from "@/lib/marketing/images";
import { Logo } from "@/components/brand/Logo";
import { features, featureGroups } from "@/lib/marketing/features";
import { mainSolutions as solutions } from "@/lib/marketing/content";
import { FeatureIcon } from "./FeatureIcon";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useI18n } from "@/i18n/client";

type MenuKey = "plattform" | "losninger" | "ressurser";

export function Header() {
  const [open, setOpen] = useState<MenuKey | null>(null);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  const c = t.common;
  const resources = [
    { href: "/blogg", name: t.nav.blog, text: t.nav.blogText },
    { href: "/hjelp", name: t.nav.help, text: t.nav.helpText },
    { href: "/bytt", name: t.nav.switch, text: t.nav.switchText },
    { href: "/partnere", name: t.nav.partners, text: t.nav.partnersText },
    { href: "/sikkerhet", name: t.nav.security, text: t.nav.securityText },
  ];
  const fName = (slug: string) => t.features[slug]?.name ?? slug;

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
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <LocalLink href="/" aria-label={c.homeLabel}>
          <Logo />
        </LocalLink>

        <nav className="hidden items-center gap-1 whitespace-nowrap xl:flex" aria-label={c.mainMenu}>
          <NavButton label={c.platform} active={open === "plattform"} onClick={() => toggle("plattform")} />
          <NavButton label={c.solutions} active={open === "losninger"} onClick={() => toggle("losninger")} />
          <LocalLink href="/ai" className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            <Sparkles className="h-4 w-4 text-sol-500" aria-hidden />
            {c.losAi}
          </LocalLink>
          <LocalLink href="/integrasjoner" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            {c.integrations}
          </LocalLink>
          <LocalLink href="/priser" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            {c.pricing}
          </LocalLink>
          <NavButton label={c.resources} active={open === "ressurser"} onClick={() => toggle("ressurser")} />
        </nav>

        <div className="hidden items-center gap-2 whitespace-nowrap xl:flex">
          <LanguageSwitcher className="mr-1" />
          <LocalLink href="/logg-inn" className="rounded-md px-3 py-2 text-sm font-medium text-fjord-900 hover:bg-fjord-50">
            {c.logIn}
          </LocalLink>
          <LocalLink href="/demo" className="rounded-lg border border-fjord-800/15 bg-white px-4 py-2 text-sm font-medium text-fjord-800 hover:border-fjord-800/30">
            {c.bookDemo}
          </LocalLink>
          <LocalLink href={joinHref} className="rounded-lg bg-fjord-800 px-4 py-2 text-sm font-medium text-white hover:bg-fjord-700">
            {c.getStarted}
          </LocalLink>
        </div>

        <button
          type="button"
          className="rounded-full p-2 text-fjord-900 hover:bg-fjord-50 xl:hidden"
          aria-label={mobile ? c.closeMenu : c.openMenu}
          aria-expanded={mobile}
          onClick={() => setMobile((m) => !m)}
        >
          {mobile ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mega-menyer */}
      {open && (
        <div className="absolute inset-x-0 top-full hidden border-b border-fjord-800/10 bg-sand-50 shadow-xl shadow-fjord-900/5 xl:block">
          <div className="mx-auto max-w-7xl px-8 py-8 animate-rise-in">
            {open === "plattform" && (
              <div className="grid grid-cols-[1fr_1fr_1fr_0.9fr] gap-8">
                {(Object.keys(featureGroups) as (keyof typeof featureGroups)[]).map((g) => (
                  <div key={g}>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-fjord-500">{t.featureGroups[g]}</p>
                    <ul className="mt-4 space-y-1">
                      {features
                        .filter((f) => f.group === g)
                        .map((f) => (
                          <li key={f.slug}>
                            <LocalLink href={`/funksjoner/${f.slug}`} className="flex gap-3 rounded-lg p-2.5 hover:bg-white">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fjord-50 text-fjord-700">
                                <FeatureIcon name={f.icon} className="h-4 w-4" />
                              </span>
                              <span>
                                <span className="block text-sm font-semibold text-fjord-900">{fName(f.slug)}</span>
                                <span className="block text-xs leading-snug text-muted">{t.features[f.slug]?.tagline ?? f.tagline}</span>
                              </span>
                            </LocalLink>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
                <LocalLink href="/funksjoner" className="group relative flex flex-col justify-end overflow-hidden rounded-lg p-6 text-white">
                  <Image src={photos.heroLiving.src} alt="" fill sizes="300px" className="-z-10 object-cover" />
                  <span className="absolute inset-0 -z-10 bg-fjord-950/60" />
                  <p className="font-display text-2xl font-semibold">{c.allFeatures}</p>
                  <p className="mt-1 text-sm text-fjord-100">{c.seeOverview}</p>
                </LocalLink>
              </div>
            )}
            {open === "losninger" && (
              <div className="grid max-w-2xl grid-cols-2 gap-4">
                {solutions.map((s) => (
                  <LocalLink key={s.slug} href={`/losninger/${s.slug}`} className="rounded-lg border border-fjord-800/10 bg-white p-5 hover:border-fjord-800/25">
                    <p className="font-display text-lg font-semibold text-fjord-900">{t.solutions[s.slug]?.name ?? s.name}</p>
                    <p className="mt-1.5 text-sm text-muted">{t.solutions[s.slug]?.short ?? s.short}</p>
                  </LocalLink>
                ))}
              </div>
            )}
            {open === "ressurser" && (
              <div className="grid grid-cols-3 gap-2">
                {resources.map((r) => (
                  <LocalLink key={r.href} href={r.href} className="rounded-lg p-3 hover:bg-white">
                    <p className="text-sm font-semibold text-fjord-900">{r.name}</p>
                    <p className="text-sm text-muted">{r.text}</p>
                  </LocalLink>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobilmeny */}
      {mobile && (
        <div className="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-fjord-800/10 bg-sand-50 px-5 pb-8 xl:hidden">
          <MobileGroup title={c.platform} links={features.map((f) => ({ href: `/funksjoner/${f.slug}`, name: fName(f.slug) }))} />
          <MobileGroup title={c.solutions} links={solutions.map((s) => ({ href: `/losninger/${s.slug}`, name: t.solutions[s.slug]?.name ?? s.name }))} />
          <MobileGroup
            title={c.more}
            open
            links={[
              { href: "/ai", name: c.losAi },
              { href: "/integrasjoner", name: c.integrations },
              { href: "/priser", name: c.pricing },
              ...resources.map((r) => ({ href: r.href, name: r.name })),
              { href: "/om-oss", name: t.nav.about },
              { href: "/kontakt", name: t.nav.contact },
            ]}
          />
          <div className="border-b border-fjord-800/10 py-4">
            <LanguageSwitcher />
          </div>
          <div className="mt-6 grid gap-3">
            <LocalLink href={joinHref} className="rounded-lg bg-fjord-800 px-4 py-3 text-center font-medium text-white">{c.getStarted}</LocalLink>
            <LocalLink href="/logg-inn" className="rounded-lg border border-fjord-800/15 bg-white px-4 py-3 text-center font-medium text-fjord-800">{c.logIn}</LocalLink>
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

function MobileGroup({ title, links, open }: { title: string; links: { href: string; name: string }[]; open?: boolean }) {
  return (
    <details className="group border-b border-fjord-800/10 py-3" open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-2 font-semibold text-fjord-900">
        {title}
        <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="grid grid-cols-2 gap-1 pb-2">
        {links.map((l) => (
          <li key={l.href}>
            <LocalLink href={l.href} className="block rounded-lg px-2 py-2 text-sm text-fjord-900 hover:bg-white">
              {l.name}
            </LocalLink>
          </li>
        ))}
      </ul>
    </details>
  );
}
