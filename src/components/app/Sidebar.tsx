"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { LogoMark } from "@/components/brand/Logo";
import { BRAND } from "@/lib/brand";
import { navGroups, bottomNav, type NavItem } from "./nav";
import { ChevronDown, ChevronsUpDown, X } from "lucide-react";
import { initials } from "@/lib/app/format";
import { useData } from "@/lib/app/store";

const isActive = (href: string, path: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

function Item({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const path = usePathname();
  const active = isActive(item.href, path);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "group flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] transition",
        active ? "bg-white font-medium text-fjord-900 ring-1 ring-fjord-900/[0.08]" : "text-fjord-600 hover:bg-fjord-900/[0.04] hover:text-fjord-900",
      )}
    >
      <Icon className={clsx("h-4 w-4 shrink-0", active ? "text-fjord-900" : "text-fjord-400 group-hover:text-fjord-700")} aria-hidden />
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge && <span className="rounded-[4px] bg-sol-500 px-1.5 text-[10px] font-semibold tabular-nums text-white">{item.badge}</span>}
    </Link>
  );
}

const STORE = "app.nav.closed";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { org, properties, mode } = useData();
  const path = usePathname();
  // Grupper kan lukkes (som Hostaways nye meny). Gruppen med aktiv side er alltid åpen.
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => {
    try {
      setClosed(JSON.parse(localStorage.getItem(STORE) ?? "[]"));
    } catch {}
  }, []);
  const toggle = (label: string) =>
    setClosed((c) => {
      const next = c.includes(label) ? c.filter((x) => x !== label) : [...c, label];
      localStorage.setItem(STORE, JSON.stringify(next));
      return next;
    });

  return (
    <>
      <div
        className={clsx("fixed inset-0 z-40 bg-fjord-950/30 lg:hidden", open ? "block" : "hidden")}
        onClick={onClose}
      />
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-fjord-900/[0.08] bg-sand-50 text-fjord-900 transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <Link href="/app" className="flex items-center gap-2">
            <LogoMark className="h-6 w-6" />
            <span className="font-display text-[17px] font-semibold tracking-[-0.03em]">{BRAND.name}</span>
          </Link>
          <button className="text-fjord-500 lg:hidden" onClick={onClose} aria-label="Lukk meny">
            <X className="h-5 w-5" />
          </button>
        </div>

        <button className="mx-3 mb-3 flex items-center gap-2.5 rounded-md bg-white px-2.5 py-2 text-left ring-1 ring-fjord-900/[0.08] hover:ring-fjord-900/20">
          <span className="flex h-7 w-7 items-center justify-center rounded-[5px] bg-fjord-900 text-[11px] font-semibold text-white">{initials(org.name)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{org.name}</span>
            <span className="block font-mono text-[10px] text-fjord-400">
              {properties.length} {properties.length === 1 ? "eiendom" : "eiendommer"}
              {mode === "demo" ? " · demo" : ""}
            </span>
          </span>
          <ChevronsUpDown className="h-4 w-4 text-fjord-400" />
        </button>

        <nav className="flex-1 space-y-3 overflow-y-auto px-3 pb-4">
          {navGroups.map((g) => {
            const hasActive = g.items.some((i) => isActive(i.href, path));
            const isClosed = closed.includes(g.label) && !hasActive;
            return (
              <div key={g.label}>
                <button
                  onClick={() => toggle(g.label)}
                  aria-expanded={!isClosed}
                  className="group flex w-full items-center px-2.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-fjord-400 hover:text-fjord-700 cursor-pointer"
                >
                  <span className="flex-1 text-left">{g.label}</span>
                  <ChevronDown className={clsx("h-3 w-3 opacity-0 transition group-hover:opacity-100", isClosed && "-rotate-90 opacity-100")} />
                </button>
                {!isClosed && (
                  <div className="space-y-px">
                    {g.items.map((i) => (
                      <Item key={i.href} item={i} onNavigate={onClose} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="space-y-px border-t border-fjord-900/[0.08] px-3 py-3">
          {bottomNav.map((i) => (
            <Item key={i.href} item={i} onNavigate={onClose} />
          ))}
          <div className="mt-3 border-t border-dashed border-fjord-900/10 px-2.5 pt-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-fjord-400">Denne måneden</p>
            <p className="mt-1 text-[12px] leading-snug text-fjord-600">
              Los har svart på <b className="font-semibold text-fjord-900">212</b> meldinger og spart deg <b className="font-semibold text-fjord-900">14 timer</b>.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
