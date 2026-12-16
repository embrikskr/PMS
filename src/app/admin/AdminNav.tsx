"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

const GROUPS: { title?: string; links: { href: string; label: string; badge?: "leads" }[] }[] = [
  { links: [{ href: "/admin", label: "Oversikt" }, { href: "/admin/aktivitet", label: "Aktivitet" }] },
  {
    title: "Salg",
    links: [
      { href: "/admin/foresporsler", label: "Forespørsler", badge: "leads" },
      { href: "/admin/tilgang", label: "Gi tilgang" },
      { href: "/admin/tilbud", label: "Tilbud" },
    ],
  },
  { title: "Kunder", links: [{ href: "/admin/kunder", label: "Alle kunder" }] },
  {
    title: "Plattform",
    links: [
      { href: "/admin/priser", label: "Priser og planer" },
      { href: "/admin/system", label: "Systemstatus" },
    ],
  },
];

export function AdminNav({ newLeads, problems }: { newLeads: number; problems: number }) {
  const path = usePathname();
  return (
    <nav className="space-y-5 text-sm">
      {GROUPS.map((g, i) => (
        <div key={i}>
          {g.title && <div className="mb-1 px-3 text-[11px] font-medium tracking-wide text-muted uppercase">{g.title}</div>}
          <ul>
            {g.links.map((l) => {
              const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
              const count = l.badge === "leads" ? newLeads : l.href === "/admin/system" ? problems : 0;
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className={clsx(
                      "flex h-8 items-center justify-between rounded-md px-3",
                      active ? "bg-fjord-800 font-medium text-white" : "text-fjord-800 hover:bg-sand-100",
                    )}
                  >
                    {l.label}
                    {count > 0 && (
                      <span className={clsx("min-w-5 rounded-sm px-1.5 text-center text-[11px] leading-[18px] font-semibold", l.badge ? "bg-sol-400 text-fjord-900" : "bg-rose-600 text-white")}>
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
