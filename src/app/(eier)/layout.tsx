import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { signOut } from "@/app/(auth)/actions";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Eierportal", template: "%s · Eierportal · Fjordly" },
  robots: { index: false },
};

export default function OwnerPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-sand-50">
      <header className="border-b border-sand-200 bg-white print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-8">
          <Link href="/eier" className="flex items-center gap-3">
            <Logo />
            <span className="hidden rounded-full bg-fjord-50 px-2.5 py-1 text-xs font-medium text-fjord-700 sm:inline">Eierportal</span>
          </Link>
          {isSupabaseConfigured ? (
            <form action={signOut}>
              <button className="cursor-pointer text-sm text-muted hover:text-ink">Logg ut</button>
            </form>
          ) : (
            <Link href="/app/eiere" className="text-sm text-muted hover:text-ink">
              Tilbake til dashboardet
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 lg:px-8">{children}</main>
    </div>
  );
}
