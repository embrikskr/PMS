"use client";
import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { AiDrawerProvider } from "./AiDrawer";
import type { NotificationItem } from "./notifications";

/**
 * Rammen rundt dashbordet. Layouten sender inn:
 *  - allowedHrefs: lenkene rollen får se (visibleNav fra src/lib/permissions.ts). Udefinert = hele menyen.
 *  - extraNotifications: varsler fra andre deler (dobbeltbooking fra kanallaget).
 *  - homeHref: startsiden for rollen (logolenken).
 */
export function AppShell({
  children,
  allowedHrefs,
  extraNotifications,
  homeHref,
}: {
  children: React.ReactNode;
  allowedHrefs?: string[];
  extraNotifications?: NotificationItem[];
  homeHref?: string;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <AiDrawerProvider>
      <div className="min-h-screen bg-sand-50">
        <Sidebar open={menu} onClose={() => setMenu(false)} allowedHrefs={allowedHrefs} homeHref={homeHref} />
        <div className="lg:pl-64">
          <Topbar onMenu={() => setMenu(true)} allowedHrefs={allowedHrefs} extraNotifications={extraNotifications} />
          <main className="mx-auto max-w-[1500px] px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </AiDrawerProvider>
  );
}
