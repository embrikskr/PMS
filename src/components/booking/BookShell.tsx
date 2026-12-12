import Link from "next/link";
import type { BookingSite } from "@/lib/booking";
import { bt } from "@/lib/booking/i18n";
import { company } from "@/lib/company";
import type { GuestLang } from "@/lib/guest-lang";
import { LangSwitcher } from "./LangSwitcher";

/** Ramme for bookingsidene: vertens navn og logo øverst, språkvelger, og leverandøren diskret nederst. */
export function BookShell({ site, lang, children }: { site: Pick<BookingSite, "slug" | "name" | "logo">; lang: GuestLang; children: React.ReactNode }) {
  const t = bt(lang);
  return (
    <div className="flex min-h-screen flex-col bg-sand-50 text-ink" lang={lang}>
      <header className="border-b border-sand-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Link href={`/book/${site.slug}?lang=${lang}`} className="flex min-w-0 items-center gap-3">
            {site.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={site.logo} alt="" className="h-9 w-auto max-w-[140px] object-contain" />
            )}
            <span className="truncate font-display text-lg font-semibold">{site.name}</span>
          </Link>
          <LangSwitcher lang={lang} label={t.language} />
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="pb-8 pt-10 text-center text-[11px] text-muted">{t.poweredBy(company.product)}</footer>
    </div>
  );
}
