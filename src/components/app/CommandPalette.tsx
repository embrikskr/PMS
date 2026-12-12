"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Home, User, BookOpenCheck, CornerDownLeft, Sparkles } from "lucide-react";
import clsx from "clsx";
import { filterNav } from "./nav";
import { useData } from "@/lib/app/store";
import { range } from "@/lib/app/format";
import { useAiDrawer } from "./AiDrawer";
import { useAppT } from "./AppI18n";
import { shellText } from "@/i18n/messages/app/shell";

type Hit = { id: string; label: string; sub?: string; href?: string; icon: React.ReactNode; ai?: string };

export function CommandPalette({ open, onClose, allowedHrefs }: { open: boolean; onClose: () => void; allowedHrefs?: string[] }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const router = useRouter();
  const ai = useAiDrawer();
  const { properties, bookings, guests, guestFor, getProperty } = useData();
  const { a, locale } = useAppT();
  const t = shellText[locale].palette;

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase();
    const pages: Hit[] = filterNav(allowedHrefs).all
      .filter((n) => !s || (a.nav[n.href] ?? n.label).toLowerCase().includes(s))
      .map((n) => ({ id: n.href, label: a.nav[n.href] ?? n.label, sub: t.page, href: n.href, icon: <n.icon className="h-4 w-4" /> }));
    if (!s) return pages.slice(0, 8);
    // Begrensede roller søker bare i sidene de har tilgang til.
    const allowed = (href: string) => !allowedHrefs || allowedHrefs.includes(href);
    const props: Hit[] = (allowed("/app/eiendommer") ? properties : [])
      .filter((p) => (p.name + p.city).toLowerCase().includes(s))
      .map((p) => ({ id: p.id, label: p.name, sub: p.city, href: `/app/eiendommer/${p.id}`, icon: <Home className="h-4 w-4" /> }));
    const gs: Hit[] = (allowed("/app/gjester") ? guests : [])
      .filter((g) => g.name.toLowerCase().includes(s))
      .slice(0, 5)
      .map((g) => ({ id: g.id, label: g.name, sub: `${g.flag} ${g.country}`, href: `/app/gjester?g=${g.id}`, icon: <User className="h-4 w-4" /> }));
    const bs: Hit[] = (allowed("/app/bookinger") ? bookings : [])
      .filter((b) => b.code.toLowerCase().includes(s) || guestFor(b).name.toLowerCase().includes(s))
      .slice(0, 5)
      .map((b) => ({
        id: b.id,
        label: `${b.code} · ${guestFor(b).name}`,
        sub: `${getProperty(b.propertyId).nickname} · ${range(b.checkIn, b.checkOut)}`,
        href: `/app/bookinger/${b.id}`,
        icon: <BookOpenCheck className="h-4 w-4" />,
      }));
    return [
      ...pages,
      ...props,
      ...bs,
      ...gs,
      ...(allowed("/app/ai") ? [{ id: "ai", label: t.askAi(q), sub: t.ai, icon: <Sparkles className="h-4 w-4" />, ai: q }] : []),
    ];
  }, [q, properties, bookings, guests, guestFor, getProperty, a, allowedHrefs, t]);

  useEffect(() => {
    setSel(0);
  }, [q]);
  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  function go(h: Hit) {
    onClose();
    if (h.ai) ai.open(h.ai);
    else if (h.href) router.push(h.href);
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-fjord-950/40 p-4 pt-[12vh] backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-sand-200 px-4">
          <Search className="h-4 w-4 text-muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(s + 1, hits.length - 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(s - 1, 0));
              }
              if (e.key === "Enter" && hits[sel]) go(hits[sel]);
              if (e.key === "Escape") onClose();
            }}
            placeholder={t.placeholder}
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
          <kbd className="rounded bg-sand-100 px-1.5 py-0.5 text-[10px] text-muted">ESC</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {hits.map((h, i) => (
            <li key={h.id + i}>
              <button
                onMouseEnter={() => setSel(i)}
                onClick={() => go(h)}
                className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm cursor-pointer", i === sel ? "bg-fjord-50" : "")}
              >
                <span className="text-fjord-500">{h.icon}</span>
                <span className="flex-1 truncate">{h.label}</span>
                {h.sub && <span className="text-xs text-muted">{h.sub}</span>}
                {i === sel && <CornerDownLeft className="h-3.5 w-3.5 text-muted" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
