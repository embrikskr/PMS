import Link from "next/link";
import { Suspense } from "react";
import { Eye } from "lucide-react";
import { company } from "@/lib/company";
import { imageUrl } from "@/lib/site/config";
import type { LoadedSite } from "@/lib/site/load";
import { headingFont } from "./theme";
import { LangCookie } from "./LangCookie";
import { LanguagePicker } from "./LanguagePicker";
import { PreviewBridge } from "./PreviewBridge";

/**
 * Topp og bunn på vertens nettside, på gjestens språk. Vertens logo og navn står i topp og bunn;
 * plattformen nevnes bare diskret helt nederst.
 */
export function SiteShell({ s, children }: { s: LoadedSite; children: React.ReactNode }) {
  const { config: c, t, href } = s;
  const nav = [
    { href: href("/enheter"), label: t.units },
    ...(c.showAbout ? [{ href: href("/om-oss"), label: t.about }] : []),
    ...(c.showContact ? [{ href: href("/kontakt"), label: t.contact }] : []),
  ];
  const dark = c.template === "kveld";
  const logo = c.logo ? imageUrl(c.logo, 400) : "";

  return (
    <>
      {s.preview && (
        <div className="flex items-center justify-center gap-2 bg-[#fff4d6] px-4 py-1.5 text-xs text-[#6b4e0a]">
          <Eye className="h-3.5 w-3.5" /> {s.published ? t.preview : t.previewUnpublished}
        </div>
      )}
      {s.preview && <PreviewBridge />}
      {s.langInUrl && <LangCookie lang={s.lang} />}
      <header className={`sticky top-0 z-30 border-b border-[var(--line)] ${dark ? "bg-[#14120f]/90" : "bg-[var(--bg)]/90"} backdrop-blur`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Link href={href()} className="flex min-w-0 items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={c.name} decoding="async" className="h-9 w-auto max-w-[160px] object-contain" />
            ) : (
              <span className={`truncate text-xl ${headingFont(c)}`}>{c.name}</span>
            )}
          </Link>
          <nav aria-label={t.menu} className="flex items-center gap-1 text-sm">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="hidden rounded-md px-3 py-2 text-[var(--muted)] hover:text-[var(--fg)] sm:block">
                {n.label}
              </Link>
            ))}
            <Link href={href("/enheter")} className="ml-2 rounded-lg bg-[var(--p)] px-4 py-2 font-semibold text-[var(--on-p)] hover:opacity-90">
              {t.bookNow}
            </Link>
          </nav>
        </div>
        <nav aria-label={t.menu} className="flex gap-1 overflow-x-auto px-3 pb-2 text-sm sm:hidden">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="shrink-0 rounded-md px-3 py-1.5 text-[var(--muted)]">{n.label}</Link>
          ))}
        </nav>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="mt-20 border-t border-[var(--line)]">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={c.name} loading="lazy" decoding="async" className="h-9 w-auto max-w-[160px] object-contain" />
            ) : (
              <p className={`text-lg ${headingFont(c)}`}>{c.name}</p>
            )}
            {logo && <p className="mt-2 font-medium">{c.name}</p>}
            {c.address && <p className="mt-2 whitespace-pre-line text-[var(--muted)]">{c.address}</p>}
            <p className="mt-4 text-[var(--muted)]">{t.securePay}</p>
          </div>
          <div className="space-y-2">
            <Link href={href()} className="block text-[var(--muted)] hover:text-[var(--fg)]">{t.home}</Link>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="block text-[var(--muted)] hover:text-[var(--fg)]">{n.label}</Link>
            ))}
          </div>
          <div className="space-y-2 text-[var(--muted)]">
            {c.email && <a href={`mailto:${c.email}`} className="block hover:text-[var(--fg)]">{c.email}</a>}
            {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="block hover:text-[var(--fg)]">{c.phone}</a>}
            <div className="pt-2">
              <Suspense fallback={null}>
                <LanguagePicker lang={s.lang} label={t.language} />
              </Suspense>
            </div>
          </div>
        </div>
        <p className="border-t border-[var(--line)] py-3 text-center text-[11px] text-[var(--muted)] opacity-70">
          {t.poweredBy} {company.product}
        </p>
      </footer>
    </>
  );
}
