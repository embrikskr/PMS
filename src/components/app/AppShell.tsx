"use client";
import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { AiDrawerProvider } from "./AiDrawer";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [menu, setMenu] = useState(false);
  return (
    <AiDrawerProvider>
      <div className="min-h-screen bg-sand-50">
        <Sidebar open={menu} onClose={() => setMenu(false)} />
        <div className="lg:pl-64">
          <Topbar onMenu={() => setMenu(true)} />
          <main className="mx-auto max-w-[1500px] px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </AiDrawerProvider>
  );
}
