"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Menu, Plus, Search, Sparkles, CalendarPlus, MessageSquareWarning, Star, CreditCard } from "lucide-react";
import { Avatar, Button } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { useAiDrawer } from "./AiDrawer";
import { useData } from "@/lib/app/store";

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
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-fjord-900/[0.08] bg-white/90 px-4 backdrop-blur lg:px-8">
      <button className="rounded-lg p-1.5 text-muted hover:bg-sand-100 lg:hidden" onClick={onMenu} aria-label="Meny">
        <Menu className="h-5 w-5" />
      </button>
      <button
        onClick={() => setPalette(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-md bg-sand-50 px-3 text-sm text-muted ring-1 ring-fjord-900/[0.08] hover:ring-fjord-900/20 cursor-pointer"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left truncate">Søk etter gjest, booking eller side …</span>
        <kbd className="hidden rounded-[4px] bg-white px-1.5 py-0.5 font-mono text-[10px] ring-1 ring-fjord-900/10 sm:inline">⌘K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        <Button variant="secondary" onClick={() => ai.open()} aria-label="Spør Los" className="px-2.5 sm:px-3">
          <Sparkles className="h-4 w-4 text-sol-500" /> <span className="hidden sm:inline">Spør Los</span>
          <kbd className="hidden font-mono text-[10px] text-fjord-400 lg:inline">⌘J</kbd>
        </Button>
        <Link href="/app/bookinger?ny=1" className="hidden md:block">
          <Button variant="primary">
            <Plus className="h-4 w-4" /> Ny booking
          </Button>
        </Link>
        <div className="relative">
          <button onClick={() => setBell((b) => !b)} className="relative rounded-md p-2 text-fjord-500 hover:bg-sand-100 cursor-pointer" aria-label="Varsler">
            <Bell className="h-5 w-5" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-sol-500 ring-2 ring-white" />
          </button>
          {bell && (
            <div className="absolute right-0 top-11 w-80 rounded-lg bg-white p-2 shadow-[0_20px_50px_-20px_rgb(12_15_13/0.35)] ring-1 ring-fjord-900/10">
              <p className="px-2 py-1.5 text-xs font-semibold text-muted">Varsler</p>
              {notifications.map((n, i) => (
                <div key={i} className="flex gap-3 rounded-md px-2 py-2 hover:bg-sand-50">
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
          <Avatar name={user.name || "Deg"} color="#151a17" size={32} />
        </Link>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </header>
  );
}
