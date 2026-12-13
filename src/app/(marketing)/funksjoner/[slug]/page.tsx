import { joinHref } from "@/lib/features";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { Button, Container, Eyebrow, Photo, SectionHeading } from "@/components/marketing/ui";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { LocalLink } from "@/components/marketing/LocalLink";
import { features as allFeatures } from "@/lib/marketing/features";
import { getI18n } from "@/i18n/server";
import { fill, getFeature, getFeatures, getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allFeatures.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await getI18n();
  const f = getFeature((await params).slug, locale);
  return f ? pageMetadata({ path: `/funksjoner/${f.slug}`, locale, title: f.name, description: f.summary }) : {};
}

export default async function FeaturePage({ params }: Props) {
  const { locale, t } = await getI18n();
  const p = getMarketingText(locale).pages.feature;
  const f = getFeature((await params).slug, locale);
  if (!f) notFound();
  const others = getFeatures(locale).filter((o) => o.slug !== f.slug).slice(0, 3);
  return (
    <>
      <section className="relative overflow-hidden bg-sand-100">
        <div className="topo-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <Container className="relative grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2">
          <div>
            <LocalLink href="/funksjoner" className="text-sm font-medium text-fjord-600 hover:underline">{p.back}</LocalLink>
            <div className="mt-6 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-fjord-800 text-sol-300">
                <FeatureIcon name={f.icon} className="h-5 w-5" />
              </span>
              <Eyebrow>{f.name}</Eyebrow>
            </div>
            <h1 className="mt-5 font-display text-4xl leading-[1.05] font-semibold tracking-tight text-balance text-fjord-900 sm:text-6xl">{f.tagline}</h1>
            <p className="mt-6 text-lg leading-relaxed text-muted sm:text-xl">{f.summary}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href={joinHref} size="lg" arrow>{t.common.getStarted}</Button>
              <Button href="/demo" size="lg" variant="secondary">{p.demoCta}</Button>
            </div>
          </div>
          <Photo name={f.photo} priority className="aspect-[4/3]" />
        </Container>
      </section>

      <section className="py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow={p.getEyebrow} title={fill(p.getTitle, { name: f.name })} />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {f.highlights.map((h) => (
              <div key={h.title} className="rounded-lg bg-white p-8 ring-1 ring-fjord-800/5">
                <Check className="h-6 w-6 rounded-full bg-sol-100 p-1 text-sol-600" aria-hidden />
                <h3 className="mt-5 text-xl font-semibold text-fjord-900">{h.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{h.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {f.steps && (
        <section className="bg-fjord-900 py-20 text-white sm:py-28">
          <Container>
            <SectionHeading tone="light" eyebrow={p.howEyebrow} title={p.howTitle} />
            <ol className="mt-12 grid gap-5 md:grid-cols-4">
              {f.steps.map((s, i) => (
                <li key={s} className="rounded-lg bg-white/5 p-6 ring-1 ring-white/10">
                  <span className="font-display text-4xl font-semibold text-sol-300">{i + 1}</span>
                  <p className="mt-4 text-lg font-medium">{s}</p>
                </li>
              ))}
            </ol>
          </Container>
        </section>
      )}

      {f.faq && <Faq items={f.faq} title={fill(p.faqTitle, { name: f.name.toLowerCase() })} />}

      <section className="bg-sand-100 py-20">
        <Container>
          <h2 className="font-display text-3xl font-semibold text-fjord-900">{p.worksWith}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {others.map((o) => (
              <LocalLink key={o.slug} href={`/funksjoner/${o.slug}`} className="flex items-center gap-4 rounded-lg bg-white p-5 ring-1 ring-fjord-800/5 hover:ring-fjord-800/20">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-fjord-50 text-fjord-700">
                  <FeatureIcon name={o.icon} className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold text-fjord-900">{o.name}</span>
                  <span className="block text-sm text-muted">{o.tagline}</span>
                </span>
              </LocalLink>
            ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
