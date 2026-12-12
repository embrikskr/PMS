import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1600&q=80";

/** Delt ramme for innloggingssidene: skjema til venstre, bilde og sitat til høyre. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit" aria-label="Til forsiden">
          <Logo />
        </Link>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-fjord-900">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-muted">{footer}</div>}
        </main>
        <p className="text-xs text-muted">
          © {new Date().getFullYear()} Fjordly · Data lagres i EU ·{" "}
          <Link href="/personvern" className="underline-offset-2 hover:underline">
            Personvern
          </Link>
        </p>
      </div>
      <aside
        className="relative hidden overflow-hidden bg-fjord-800 bg-cover bg-center lg:block"
        style={{ backgroundImage: `url(${HERO_IMAGE})` }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-fjord-950/90 via-fjord-900/40 to-fjord-900/10" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-white">
          <blockquote className="max-w-lg font-display text-2xl leading-snug">
            «Før brukte jeg søndagene på å svare gjester og flytte bookinger mellom kalendere. Nå tar Fjordly
            seg av det, og jeg får tid til hytta igjen.»
          </blockquote>
          <p className="mt-4 text-sm text-fjord-100">Eksempel på utleier · 6 hytter i Hallingdal</p>
          <ul className="mt-8 flex flex-wrap gap-2 text-xs">
            {["Airbnb", "Booking.com", "Vrbo", "Kortbetaling", "AI-innboks"].map((t) => (
              <li key={t} className="rounded-full bg-white/10 px-3 py-1 backdrop-blur">
                {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
