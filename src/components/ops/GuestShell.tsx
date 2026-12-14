import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

/** Ramme for gjestesider uten innlogging (ID-sjekk, tillegg). */
export function GuestShell({ children, badge, footer }: { children: React.ReactNode; badge: string; footer: string }) {
  return (
    <div className="min-h-screen bg-sand-50">
      <header className="border-b border-sand-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/" aria-label="Northguest">
            <Logo />
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="h-3.5 w-3.5" /> {badge}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">{children}</main>
      <footer className="px-4 pb-10 text-center text-xs text-muted">{footer}</footer>
    </div>
  );
}
