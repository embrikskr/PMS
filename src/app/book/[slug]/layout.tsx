import Link from "next/link";
import { notFound } from "next/navigation";
import { getBookingRepo } from "@/lib/booking";

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getBookingRepo().getSite(slug);
  if (!site) notFound();
  return (
    <div className="min-h-screen bg-sand-50" style={{ ["--accent" as string]: site.accent }}>
      <header className="sticky top-0 z-30 border-b border-sand-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href={`/book/${site.slug}`} className="font-display text-xl font-semibold tracking-tight" style={{ color: site.accent }}>
            {site.name}
          </Link>
          {site.email && (
            <a href={`mailto:${site.email}`} className="text-sm text-muted hover:text-ink">
              Kontakt oss
            </a>
          )}
        </div>
      </header>
      {children}
      <footer className="mt-16 border-t border-sand-200 py-8 text-center text-xs text-muted">
        Trygg betaling med Vipps MobilePay og kort · Drevet av{" "}
        <Link href="/" className="font-medium text-fjord-700 hover:underline">
          Fjordly
        </Link>
      </footer>
    </div>
  );
}
