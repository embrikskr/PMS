"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Oversikt" },
  { href: "/admin/foresporsler", label: "Forespørsler" },
  { href: "/admin/kunder", label: "Kunder" },
  { href: "/admin/tilbud", label: "Tilbud" },
  { href: "/admin/tilgang", label: "Tilgang" },
];

export function AdminNav({ newLeads }: { newLeads: number }) {
  const path = usePathname();
  if (path.startsWith("/admin/logg-inn")) return null;
  return (
    <nav className="flex gap-1 overflow-x-auto text-sm">
      {LINKS.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={clsx(
              "flex h-14 items-center gap-1.5 border-b-2 px-3 whitespace-nowrap",
              active ? "border-fjord-800 font-medium text-fjord-900" : "border-transparent text-muted hover:text-fjord-900",
            )}
          >
            {l.label}
            {l.href === "/admin/foresporsler" && newLeads > 0 && (
              <span className="rounded-sm bg-sol-400 px-1.5 text-[11px] leading-[18px] font-semibold text-fjord-900">{newLeads}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
