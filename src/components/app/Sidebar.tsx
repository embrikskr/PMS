"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { LogoMark } from "@/components/brand/Logo";
import { navGroups, bottomNav, type NavItem } from "./nav";
import { ChevronsUpDown, X } from "lucide-react";
import { initials } from "@/lib/app/format";
import { useData } from "@/lib/app/store";
import { useAppT } from "./AppI18n";

function Item({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const path = usePathname();
  const active = item.href === "/app" ? path === "/app" : path.startsWith(item.href);
  const Icon = item.icon;
  const ai = item.href === "/app/ai";
  const { a } = useAppT();
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={clsx(
        "group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition",
        active ? "bg-white/10 text-white" : "text-fjord-100/70 hover:bg-white/5 hover:text-white",
      )}
    >
      <Icon className={clsx("h-4 w-4 shrink-0", ai ? "text-[#b8a6ff]" : active ? "text-sol-300" : "text-fjord-300/70 group-hover:text-fjord-200")} />
      <span className="flex-1 truncate">{a.nav[item.href] ?? item.label}</span>
      {item.badge && <span className="rounded-full bg-sol-400 px-1.5 text-[10px] font-semibold text-fjord-950">{item.badge}</span>}
      {ai && <span className="rounded-full bg-[#7c5cff]/30 px-1.5 text-[10px] font-semibold text-[#d8ceff]">{a.shell.new}</span>}
    </Link>
  );
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { org, properties, mode } = useData();
  const { a } = useAppT();
  return (
    <>
      <div
        className={clsx("fixed inset-0 z-40 bg-fjord-950/50 backdrop-blur-sm lg:hidden", open ? "block" : "hidden")}
        onClick={onClose}
      />
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-fjord-900 text-white transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <Link href="/app" className="flex items-center gap-2">
            <LogoMark className="h-7 w-7 ring-1 ring-white/10 rounded-[9px]" />
            <span className="font-display text-lg font-semibold tracking-tight">Fjordly</span>
          </Link>
          <button className="lg:hidden text-fjord-200" onClick={onClose} aria-label={a.shell.closeMenu}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <button className="mx-3 mb-3 flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2 text-left ring-1 ring-white/10 hover:bg-white/10">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sol-400 text-xs font-bold text-fjord-950">{initials(org.name)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{org.name}</span>
            <span className="block text-[11px] text-fjord-200/70">{a.shell.properties(properties.length)}{mode === "demo" ? ` · ${a.shell.demo}` : ""}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 text-fjord-200/60" />
        </button>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {navGroups.map((g) => (
            <div key={g.label}>
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-fjord-300/50">{a.groups[g.label] ?? g.label}</div>
              <div className="space-y-0.5">
                {g.items.map((i) => (
                  <Item key={i.href} item={i} onNavigate={onClose} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-0.5 border-t border-white/10 px-3 py-3">
          {bottomNav.map((i) => (
            <Item key={i.href} item={i} onNavigate={onClose} />
          ))}
          <div className="mt-3 rounded-xl bg-[linear-gradient(135deg,rgba(124,92,255,0.35),rgba(35,113,108,0.35))] p-3 ring-1 ring-white/10">
            <p className="text-xs font-semibold">{a.shell.aiSavedTitle}</p>
            <p className="mt-0.5 text-[11px] text-fjord-100/70">{a.shell.aiSavedText}</p>
          </div>
        </div>
      </aside>
    </>
  );
}
