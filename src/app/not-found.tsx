import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { getLocale } from "@/i18n/server";
import { localizedHref } from "@/i18n/routing";
import { getMarketingText } from "@/lib/marketing/i18n";

export default async function NotFound() {
  const locale = await getLocale();
  const t = getMarketingText(locale).notFound;
  const home = localizedHref("/", locale);
  return (
    <div className="topo-lines flex min-h-screen flex-col items-center justify-center bg-sand-100 px-6 text-center">
      <Link href={home} aria-label={t.homeLabel}><Logo /></Link>
      <p className="mt-12 font-display text-8xl font-semibold text-fjord-800">404</p>
      <h1 className="mt-4 font-display text-3xl font-semibold text-fjord-900">{t.title}</h1>
      <p className="mt-3 max-w-md text-muted">{t.text}</p>
      <div className="mt-8 flex gap-3">
        <Link href={home} className="rounded-lg bg-fjord-800 px-5 py-3 font-medium text-white hover:bg-fjord-700">{t.home}</Link>
        <Link href={localizedHref("/kontakt", locale)} className="rounded-lg bg-white px-5 py-3 font-medium text-fjord-800 ring-1 ring-fjord-800/15">{t.contact}</Link>
      </div>
    </div>
  );
}
