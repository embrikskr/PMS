"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, CalendarPlus, Clock, Inbox, Menu, MessageSquare, Search, Sparkles } from "lucide-react";
import { Avatar, Button } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { useAiDrawer } from "./AiDrawer";
import { useData } from "@/lib/app/store";
import { useAppT } from "./AppI18n";
import { buildNotifications, type NotificationItem, type NotificationKind } from "./notifications";
import { ago } from "@/lib/app/format";
import { shellText } from "@/i18n/messages/app/shell";
import { LanguageSwitcher } from "@/components/marketing/LanguageSwitcher";

const ICONS: Record<NotificationKind, React.ReactNode> = {
  booking: <CalendarPlus className="h-4 w-4 text-emerald-600" />,
  request: <Inbox className="h-4 w-4 text-sol-600" />,
  message: <MessageSquare className="h-4 w-4 text-fjord-500" />,
  task: <Clock className="h-4 w-4 text-rose-600" />,
  sync: <AlertTriangle className="h-4 w-4 text-rose-600" />,
};

const SEEN_KEY = "app.notifications.seen.v1";

/** Hvilke varsler brukeren har sett (per nettleser). Prikken på bjella vises bare for nye. */
function useSeen() {
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
      if (Array.isArray(raw)) setSeen(raw.filter((x) => typeof x === "string"));
    } catch {}
  }, []);
  const markSeen = (ids: string[]) => {
    setSeen(ids);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    } catch {}
  };
  return [seen, markSeen] as const;
}

export function Topbar({
  onMenu,
  allowedHrefs,
  extraNotifications,
}: {
  onMenu: () => void;
  allowedHrefs?: string[];
  /** Varsler fra andre deler (dobbeltbooking fra kanallaget). */
  extraNotifications?: NotificationItem[];
}) {
  const [palette, setPalette] = useState(false);
  const [bell, setBell] = useState(false);
  const ai = useAiDrawer();
  const { user, bookings, conversations, tasks, today, guestFor, getGuest, getProperty } = useData();
  const { a, locale } = useAppT();
  const t = shellText[locale];
  const [seen, markSeen] = useSeen();
  // Begrensede roller (vasker) ser ikke Polaris AI eller innstillinger.
  const allowed = (href: string) => !allowedHrefs || allowedHrefs.includes(href);
  const canAi = allowed("/app/ai");

  // Varslene bygges fra ekte hendelser: nye bookinger, forespørsler, uleste meldinger og forfalte oppgaver.
  const notifications = useMemo(
    () =>
      buildNotifications({
        bookings,
        conversations,
        tasks,
        today,
        guestName: (b) => guestFor(b).name,
        guestNameById: (id) => getGuest(id).name,
        propertyName: (id) => {
          const p = getProperty(id);
          return p.nickname || p.name;
        },
        extra: extraNotifications,
        text: t.notifications,
      }),
    [bookings, conversations, tasks, today, guestFor, getGuest, getProperty, extraNotifications, t],
  );
  const unseen = notifications.filter((n) => !seen.includes(n.id)).length;
  const toggleBell = () => {
    if (!bell) markSeen(notifications.map((n) => n.id));
    setBell((b) => !b);
  };

  useEffect(() => {
    if (!bell) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBell(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bell]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        if (canAi) ai.open();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [ai, canAi]);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-sand-200 bg-sand-50/85 px-4 backdrop-blur lg:px-6">
      <button className="rounded-lg p-1.5 text-muted hover:bg-sand-100 lg:hidden" onClick={onMenu} aria-label={a.shell.menu}>
        <Menu className="h-5 w-5" />
      </button>
      <button
        onClick={() => setPalette(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-xl bg-white px-3 text-sm text-muted ring-1 ring-sand-200 hover:ring-sand-300 cursor-pointer"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left truncate">{a.shell.search}</span>
        <kbd className="hidden rounded bg-sand-100 px-1.5 py-0.5 text-[10px] sm:inline">⌘K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        <LanguageSwitcher className="hidden md:inline-flex" />
        {canAi && (
          <Button variant="ai" onClick={() => ai.open()} aria-label={a.shell.askAi} className="px-2.5 sm:px-3.5">
            <Sparkles className="h-4 w-4" /> <span className="hidden sm:inline">{a.shell.askAi}</span>
          </Button>
        )}
        <div className="relative">
          <button onClick={toggleBell} aria-expanded={bell} className="relative rounded-xl p-2 text-muted hover:bg-sand-100 cursor-pointer" aria-label={unseen ? `${a.shell.notifications} (${unseen})` : a.shell.notifications}>
            <Bell className="h-5 w-5" />
            {unseen > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-sand-50" />}
          </button>
          {bell && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setBell(false)} />
              <div className="absolute right-0 top-11 z-20 max-h-[70vh] w-80 overflow-y-auto rounded-2xl bg-white p-2 shadow-xl ring-1 ring-black/5">
                <p className="px-2 py-1.5 text-xs font-semibold text-muted">{a.shell.notifications}</p>
                {notifications.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted">{t.topbar.noNotifications}</p>}
                {notifications.map((n) => (
                  <Link key={n.id} href={n.href} onClick={() => setBell(false)} className="flex gap-3 rounded-xl px-2 py-2 hover:bg-sand-50">
                    <span className="mt-0.5 shrink-0">{ICONS[n.kind]}</span>
                    <div className="min-w-0">
                      <p className="text-sm leading-snug">{n.text}</p>
                      <p className="text-[11px] text-muted" suppressHydrationWarning>{ago(n.at)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
        {allowed("/app/innstillinger") ? (
          <Link href="/app/innstillinger" className="hidden sm:block" aria-label={a.nav["/app/innstillinger"] ?? t.topbar.settings}>
            <Avatar name={user.name || t.topbar.you} color="#22426d" size={32} />
          </Link>
        ) : (
          <span className="hidden sm:block">
            <Avatar name={user.name || t.topbar.you} color="#22426d" size={32} />
          </span>
        )}
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} allowedHrefs={allowedHrefs} />
    </header>
  );
}
