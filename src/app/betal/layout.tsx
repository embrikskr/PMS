import Link from "next/link";
import { Lock } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

export const metadata = { robots: { index: false, follow: false } };

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-sand-50">
      <header className="border-b border-sand-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" aria-label="Fjordly">
            <Logo />
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <Lock className="h-3.5 w-3.5" /> Sikker betaling
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-12">{children}</main>
      <footer className="pb-10 text-center text-xs text-muted">
        Betalingen behandles av Vipps MobilePay, Swish eller Stripe. Fjordly lagrer aldri kortnummeret ditt.
      </footer>
    </div>
  );
}
