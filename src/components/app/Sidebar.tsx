"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { LogoMark } from "@/components/brand/Logo";
import { filterNav, type NavItem } from "./nav";
import { navBadges } from "./notifications";
import { company } from "@/lib/company";
import { X } from "lucide-react";
import { initials } from "@/lib/app/format";
import { useData } from "@/lib/app/store";
import { useAppT } from "./AppI18n";

function Item({ item, badge, onNavigate }: { item: NavItem; badge?: number; onNavigate?: () => void }) {
  const path = usePathname();
  const active = item.href === "/app" ? path === "/app" : path.startsWith(item.href);
  const Icon = item.icon;
  const { a } = useAppT();
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={clsx(
        "group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition",
        active ? "bg-fjord-100 text-fjord-900" : "text-ink/70 hover:bg-sand-100 hover:text-ink",
      )}
    >
      <Icon className={clsx("h-4 w-4 shrink-0", active ? "text-fjord-700" : "text-ink/40 group-hover:text-ink/70")} />
      <span className="flex-1 truncate">{a.nav[item.href] ?? item.label}</span>
      {/* Tall fra ekte data. Skjules når det er 0. */}
      {!!badge && <span className="rounded-full bg-sol-400 px-1.5 text-[10px] font-semibold tabular-nums text-fjord-950">{badge > 99 ? "99+" : badge}</span>}
    </Link>
  );
}

export function Sidebar({ open, onClose, allowedHrefs, homeHref = "/app" }: { open: boolean; onClose: () => void; allowedHrefs?: string[]; homeHref?: string }) {
  const { org, properties, mode, bookings, conversations, tasks, today } = useData();
  const { a } = useAppT();
  const nav = filterNav(allowedHrefs);
  const badges = navBadges({ bookings, conversations, tasks, today });
  return (
    <>
      <div
        className={clsx("fixed inset-0 z-40 bg-fjord-950/20 backdrop-blur-sm lg:hidden", open ? "block" : "hidden")}
        onClick={onClose}
      />
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-fjord-900/10 bg-white text-ink transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <Link href={homeHref} className="flex items-center gap-2">
            <LogoMark className="h-7 w-7" />
            <span className="font-[family-name:var(--font-tight)] text-xl font-semibold tracking-[-0.045em] lowercase">{company.product}</span>
          </Link>
          <button className="lg:hidden text-ink/60" onClick={onClose} aria-label={a.shell.closeMenu}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-3 mb-3 flex items-center gap-2.5 rounded-xl bg-sol-50 px-3 py-2 text-left ring-1 ring-sol-200">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sol-400 text-xs font-bold text-fjord-950">{initials(org.name)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{org.name}</span>
            <span className="block text-[11px] text-muted">{a.shell.properties(properties.length)}{mode === "demo" ? ` · ${a.shell.demo}` : ""}</span>
          </span>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {nav.groups.map((g) => (
            <div key={g.label}>
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink/40">{a.groups[g.label] ?? g.label}</div>
              <div className="space-y-0.5">
                {g.items.map((i) => (
                  <Item key={i.href} item={i} badge={badges[i.href]} onNavigate={onClose} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-0.5 border-t border-fjord-900/10 px-3 py-3">
          {nav.bottom.map((i) => (
            <Item key={i.href} item={i} onNavigate={onClose} />
          ))}
        </div>
      </aside>
    </>
  );
}
