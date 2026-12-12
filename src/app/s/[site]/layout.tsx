import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadSite } from "@/lib/site/load";
import { imageUrl } from "@/lib/site/config";
import { themeVars } from "@/components/site/theme";

export const dynamic = "force-dynamic";

/** Felles for alle sidene: ikon. Tittel, canonical og hreflang settes per side (se src/lib/site/seo.ts). */
export async function generateMetadata({ params }: { params: Promise<{ site: string }> }): Promise<Metadata> {
  const s = await loadSite((await params).site);
  // Finnes ikke / ikke publisert: 404-siden skal aldri indekseres.
  if (!s) return { robots: { index: false, follow: false } };
  return {
    icons: s.config.logo ? { icon: imageUrl(s.config.logo, 96) } : undefined,
    robots: s.published && !s.preview ? undefined : { index: false, follow: false },
  };
}

/** Topp og bunn ligger i SiteShell (på hver side), fordi de følger gjestens språk fra ?lang=. */
export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s) notFound();
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--fg)]" style={themeVars(s.config)}>
      {children}
    </div>
  );
}
