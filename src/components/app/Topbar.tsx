"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Menu, Plus, Search, Sparkles, CalendarPlus, MessageSquareWarning, Star, CreditCard } from "lucide-react";
import { Avatar, Button } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { useAiDrawer } from "./AiDrawer";
import { useData } from "@/lib/app/store";
import { useAppT } from "./AppI18n";
import { LanguageSwitcher } from "@/components/marketing/LanguageSwitcher";

const notifications = [
  { icon: <CalendarPlus className="h-4 w-4 text-emerald-600" />, text: "Ny booking fra Airbnb – Trysil Ski-in Lodge, 5 netter", time: "4 min siden" },
  { icon: <MessageSquareWarning className="h-4 w-4 text-rose-600" />, text: "Gjest melder at Wi-Fi er nede på Bryggeloftet", time: "22 min siden" },
  { icon: <Star className="h-4 w-4 text-sol-500" />, text: "Ny 5-stjerners anmeldelse på Reine Rorbu", time: "1 t siden" },
  { icon: <CreditCard className="h-4 w-4 text-sky-600" />, text: "Utbetaling fra Booking.com: 48 210 kr", time: "3 t siden" },
];

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const [palette, setPalette] = useState(false);
  const [bell, setBell] = useState(false);
  const ai = useAiDrawer();
  const { user } = useData();
  const { a } = useAppT();

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        ai.open();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [ai]);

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
        <Button variant="ai" onClick={() => ai.open()} aria-label={a.shell.askAi} className="px-2.5 sm:px-3.5">
          <Sparkles className="h-4 w-4" /> <span className="hidden sm:inline">{a.shell.askAi}</span>
        </Button>
        <Link href="/app/bookinger?ny=1" className="hidden md:block">
          <Button variant="primary">
            <Plus className="h-4 w-4" /> {a.shell.newBooking}
          </Button>
        </Link>
        <div className="relative">
          <button onClick={() => setBell((b) => !b)} className="relative rounded-xl p-2 text-muted hover:bg-sand-100 cursor-pointer" aria-label={a.shell.notifications}>
            <Bell className="h-5 w-5" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-sand-50" />
          </button>
          {bell && (
            <div className="absolute right-0 top-11 w-80 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-black/5">
              <p className="px-2 py-1.5 text-xs font-semibold text-muted">{a.shell.notifications}</p>
              {notifications.map((n, i) => (
                <div key={i} className="flex gap-3 rounded-xl px-2 py-2 hover:bg-sand-50">
                  <span className="mt-0.5">{n.icon}</span>
                  <div>
                    <p className="text-sm leading-snug">{n.text}</p>
                    <p className="text-[11px] text-muted">{n.time}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <Link href="/app/innstillinger" className="hidden sm:block">
          <Avatar name={user.name || "Deg"} color="#0f3d3e" size={32} />
        </Link>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </header>
  );
}
