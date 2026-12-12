import Link from "next/link";
import { notFound } from "next/navigation";
import { Eye } from "lucide-react";
import { loadSite } from "@/lib/site/load";
import { imageUrl } from "@/lib/site/config";
import { headingFont, themeVars } from "@/components/site/theme";
import { LanguagePicker } from "@/components/site/LanguagePicker";
import { PreviewBridge } from "@/components/site/PreviewBridge";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s) return {};
  const { config: c } = s;
  return {
    title: { absolute: c.seoTitle || `${c.name} · ${c.heroTitle}` },
    description: c.seoDescription || c.heroSubtitle,
    openGraph: { title: c.seoTitle || c.name, description: c.seoDescription || c.heroSubtitle, images: c.heroImage ? [imageUrl(c.heroImage, 1200)] : [] },
    icons: c.logo ? { icon: imageUrl(c.logo) } : undefined,
  };
}

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s) notFound();
  const { config: c, base, t } = s;
  const nav = [
    { href: `${base}/enheter`, label: t.units },
    ...(c.showAbout ? [{ href: `${base}/om-oss`, label: t.about }] : []),
    ...(c.showContact ? [{ href: `${base}/kontakt`, label: t.contact }] : []),
  ];
  const dark = c.template === "kveld";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--fg)]" style={themeVars(c)}>
      {s.draft && (
        <div className="flex items-center justify-center gap-2 bg-[#fff4d6] px-4 py-1.5 text-xs text-[#6b4e0a]">
          <Eye className="h-3.5 w-3.5" /> {t.preview}
        </div>
      )}
      {s.draft && <PreviewBridge />}
      <header className={`sticky top-0 z-30 border-b border-[var(--line)] ${dark ? "bg-[#14120f]/90" : "bg-[var(--bg)]/90"} backdrop-blur`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Link href={base || "/"} className="flex min-w-0 items-center gap-3">
            {c.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl(c.logo)} alt={c.name} className="h-9 w-auto max-w-[160px] object-contain" />
            ) : null}
            {(!c.logo || c.name) && <span className={`truncate text-xl ${headingFont(c)}`}>{c.name}</span>}
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="hidden rounded-md px-3 py-2 text-[var(--muted)] hover:text-[var(--fg)] sm:block">
                {n.label}
              </Link>
            ))}
            <Link href={`${base}/enheter`} className="ml-2 rounded-lg bg-[var(--p)] px-4 py-2 font-semibold text-[var(--on-p)] hover:opacity-90">
              {t.bookNow}
            </Link>
          </nav>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 text-sm sm:hidden">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="shrink-0 rounded-md px-3 py-1.5 text-[var(--muted)]">{n.label}</Link>
          ))}
        </nav>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="mt-20 border-t border-[var(--line)]">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <p className={`text-lg ${headingFont(c)}`}>{c.name}</p>
            {c.address && <p className="mt-2 whitespace-pre-line text-[var(--muted)]">{c.address}</p>}
            <p className="mt-4 text-[var(--muted)]">{t.securePay}</p>
          </div>
          <div className="space-y-2">
            <Link href={base || "/"} className="block text-[var(--muted)] hover:text-[var(--fg)]">{t.home}</Link>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="block text-[var(--muted)] hover:text-[var(--fg)]">{n.label}</Link>
            ))}
          </div>
          <div className="space-y-2 text-[var(--muted)]">
            {c.email && <a href={`mailto:${c.email}`} className="block hover:text-[var(--fg)]">{c.email}</a>}
            {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="block hover:text-[var(--fg)]">{c.phone}</a>}
            <div className="pt-2"><LanguagePicker locale={s.locale} label={t.language} /></div>
          </div>
        </div>
        <p className="border-t border-[var(--line)] py-4 text-center text-xs text-[var(--muted)]">
          {t.poweredBy} <a href="https://fjordly.no" className="underline-offset-2 hover:underline">Fjordly</a>
        </p>
      </footer>
    </div>
  );
}
