import type { Metadata } from "next";
import { LocalLink } from "@/components/marketing/LocalLink";
import { Search, BookOpen, MessageCircle } from "lucide-react";
import { Container, Eyebrow } from "@/components/marketing/ui";
import { helpArticles } from "@/lib/marketing/help";
import { localizedHref } from "@/i18n/routing";

import { getI18n } from "@/i18n/server";
import { fill, getHelpTopics, getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.help;
  return pageMetadata({ path: "/hjelp", locale, title: p.metaTitle, description: p.metaDescription });
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD");

export default async function HelpPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim();
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.help;
  const helpTopics = getHelpTopics(locale);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hits = words.length
    ? helpArticles.filter((a) => {
        const text = norm([a.title, a.intro, ...(a.steps ?? []), ...(a.sections ?? []).flatMap((s) => [s.h, s.p]), a.tip ?? ""].join(" "));
        return words.every((w) => text.includes(w));
      })
    : null;

  return (
    <>
      <section className="bg-fjord-800 text-white">
        <Container className="py-20 text-center sm:py-28">
          <Eyebrow className="text-sol-300">{p.eyebrow}</Eyebrow>
          <h1 className="mt-5 font-display text-4xl font-semibold tracking-tight sm:text-6xl">{p.title}</h1>
          <form action={localizedHref("/hjelp", locale)} className="relative mx-auto mt-10 max-w-xl">
            <Search className="absolute top-1/2 left-5 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
            <label htmlFor="sok" className="sr-only">{p.searchLabel}</label>
            <input id="sok" name="q" defaultValue={q} placeholder={p.searchPlaceholder} className="w-full rounded-lg bg-white py-4 pr-5 pl-13 text-ink outline-none focus:ring-4 focus:ring-sol-400/50" />
          </form>
        </Container>
      </section>
      <section className="py-16 sm:py-24">
        <Container>
          {hits && (
            <div className="mb-16">
              <h2 className="font-display text-2xl font-semibold text-fjord-900">
                {hits.length === 0 ? fill(p.noHits, { q }) : fill(p.hits, { n: hits.length, q })}
              </h2>
              <ul className="mt-6 divide-y divide-fjord-800/10 border-y border-fjord-800/10">
                {hits.map((a) => (
                  <li key={a.slug}>
                    <LocalLink href={`/hjelp/${a.slug}`} className="block py-4 hover:bg-white">
                      <span className="font-semibold text-fjord-900">{a.title}</span>
                      <span className="mt-1 block text-sm text-muted">{a.intro}</span>
                    </LocalLink>
                  </li>
                ))}
              </ul>
              {hits.length === 0 && <p className="mt-4 text-muted">{p.tryAgain}</p>}
            </div>
          )}
          {/* Artiklene finnes bare på norsk: si fra på andre språk. */}
          {p.articlesNote && <p className="mb-8 rounded-lg bg-sol-50 px-4 py-3 text-sm text-fjord-900">{p.articlesNote}</p>}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {helpTopics.map((t) => (
              <div key={t.slug} id={t.slug} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <BookOpen className="h-6 w-6 text-fjord-500" aria-hidden />
                <h2 className="mt-4 font-display text-xl font-semibold text-fjord-900">{t.title}</h2>
                <p className="mt-1 text-sm text-muted">{t.text}</p>
                <ul className="mt-5 space-y-2 border-t border-fjord-800/5 pt-4">
                  {helpArticles
                    .filter((a) => a.topic === t.slug)
                    .map((a) => (
                      <li key={a.slug}>
                        <LocalLink href={`/hjelp/${a.slug}`} className="text-sm font-medium text-fjord-700 hover:underline">
                          → {a.title}
                        </LocalLink>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-14 flex flex-col items-center gap-4 rounded-lg bg-sand-100 p-10 text-center">
            <MessageCircle className="h-8 w-8 text-fjord-600" aria-hidden />
            <p className="font-display text-2xl font-semibold text-fjord-900">{p.notFoundTitle}</p>
            <p className="text-muted">{p.notFoundText}</p>
            <LocalLink href="/kontakt?emne=support" className="rounded-lg bg-fjord-800 px-6 py-3 font-medium text-white hover:bg-fjord-700">{p.contactSupport}</LocalLink>
          </div>
        </Container>
      </section>
    </>
  );
}
