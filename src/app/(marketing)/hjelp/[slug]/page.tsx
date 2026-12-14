import type { Metadata } from "next";
import { LocalLink } from "@/components/marketing/LocalLink";
import { notFound } from "next/navigation";
import { ArrowLeft, Lightbulb } from "lucide-react";
import { Container } from "@/components/marketing/ui";
import { helpArticles } from "@/lib/marketing/help";
import { getHelpArticle, getHelpArticles, helpLabels } from "@/lib/marketing/help-i18n";
import { getHelpTopics } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";
import { getI18n } from "@/i18n/server";

export function generateStaticParams() {
  return helpArticles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { locale } = await getI18n();
  const a = getHelpArticle((await params).slug, locale);
  return a ? pageMetadata({ path: `/hjelp/${a.slug}`, locale, title: `${a.title} · ${helpLabels[locale].help}`, description: a.intro }) : {};
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { locale } = await getI18n();
  const a = getHelpArticle((await params).slug, locale);
  if (!a) notFound();
  const l = helpLabels[locale];
  const topic = getHelpTopics(locale).find((t) => t.slug === a.topic);
  const related = getHelpArticles(locale).filter((r) => r.topic === a.topic && r.slug !== a.slug);

  return (
    <section className="py-14 sm:py-20">
      <Container className="grid gap-14 lg:grid-cols-[1fr_18rem]">
        <article className="max-w-2xl">
          <LocalLink href={`/hjelp#${a.topic}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-fjord-600 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden /> {l.center} · {topic?.title}
          </LocalLink>
          <h1 className="mt-5 font-display text-4xl font-semibold tracking-tight text-balance text-fjord-900 sm:text-5xl">{a.title}</h1>
          <p className="mt-5 text-lg leading-relaxed text-muted">{a.intro}</p>
          {a.steps && (
            <ol className="mt-10 space-y-4">
              {a.steps.map((s, i) => (
                <li key={s} className="flex gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-fjord-800 text-sm font-semibold text-white">{i + 1}</span>
                  <p className="pt-0.5 leading-relaxed text-ink">{s}</p>
                </li>
              ))}
            </ol>
          )}
          {a.sections?.map((s) => (
            <div key={s.h} className="mt-10">
              <h2 className="font-display text-2xl font-semibold text-fjord-900">{s.h}</h2>
              <p className="mt-3 leading-relaxed text-ink">{s.p}</p>
            </div>
          ))}
          {a.tip && (
            <p className="mt-10 flex gap-3 rounded-lg bg-sol-50 p-5 text-sm leading-relaxed text-fjord-900">
              <Lightbulb className="h-5 w-5 shrink-0 text-sol-600" aria-hidden /> {a.tip}
            </p>
          )}
          <p className="mt-12 border-t border-fjord-800/10 pt-6 text-sm text-muted">
            {l.stuck} <LocalLink href="/kontakt?emne=support" className="font-medium text-fjord-700 underline">{l.writeSupport}</LocalLink>{l.weHelp}
          </p>
        </article>
        {related.length > 0 && (
          <aside className="lg:pt-12">
            <p className="text-sm font-semibold text-fjord-900">{l.moreAbout(topic?.title ?? "")}</p>
            <ul className="mt-4 space-y-3">
              {related.map((r) => (
                <li key={r.slug}>
                  <LocalLink href={`/hjelp/${r.slug}`} className="text-sm text-fjord-700 hover:underline">
                    {r.title}
                  </LocalLink>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </Container>
    </section>
  );
}
