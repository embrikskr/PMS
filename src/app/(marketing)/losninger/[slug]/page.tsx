import { joinHref } from "@/lib/features";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { X, Check } from "lucide-react";
import type { PhotoKey } from "@/lib/marketing/images";
import { Button, Container, Photo, SectionHeading, PageHero } from "@/components/marketing/ui";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { CtaBand } from "@/components/marketing/sections";
import { LocalLink } from "@/components/marketing/LocalLink";
import { solutions as allSolutions } from "@/lib/marketing/content";
import { getI18n } from "@/i18n/server";
import { fill, getFeature, getMarketingText, getSolution, getSolutions } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allSolutions.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await getI18n();
  const s = getSolution((await params).slug, locale);
  return s ? pageMetadata({ path: `/losninger/${s.slug}`, locale, title: s.title, description: s.short }) : {};
}

/** Bilder på funksjonskortene, tilpasset målgruppen: leiligheter får interiør og by, hytter får hytter og natur. */
const CARD_PHOTOS: Record<string, PhotoKey[]> = {
  leiligheter: ["heroLiving", "bedroom", "heroKitchen", "armchair"],
  hytteutleie: ["modernLiving", "fireplace", "lofotenCabin", "armchair"],
};

export default async function SolutionPage({ params }: Props) {
  const { locale, t } = await getI18n();
  const pt = getMarketingText(locale).pages.solution;
  const s = getSolution((await params).slug, locale);
  if (!s) notFound();
  const cardPhotos = CARD_PHOTOS[s.slug] ?? CARD_PHOTOS.leiligheter;
  return (
    <>
      <PageHero eyebrow={s.name} title={s.title} text={s.intro} photo={s.photo}>
        <Button href={joinHref} size="lg" arrow>{t.common.getStarted}</Button>
        <Button href="/demo" size="lg" variant="secondary">{pt.talk}</Button>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div className="rounded-lg bg-white p-8 ring-1 ring-fjord-800/5 sm:p-10">
            <p className="text-sm font-semibold uppercase tracking-wider text-muted">{pt.recognise}</p>
            <ul className="mt-6 space-y-4">
              {s.pains.map((p) => (
                <li key={p} className="flex items-start gap-3 text-lg text-fjord-900">
                  <X className="mt-1 h-5 w-5 shrink-0 rounded-full bg-red-50 p-0.5 text-red-500" aria-hidden /> {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg bg-tint p-8 text-fjord-950 sm:p-10">
            <p className="text-sm font-semibold uppercase tracking-wider text-fjord-700">{pt.withProduct}</p>
            <ul className="mt-6 space-y-6">
              {s.points.map((p) => (
                <li key={p.title} className="flex items-start gap-3">
                  <Check className="mt-1 h-5 w-5 shrink-0 rounded-full bg-sol-400 p-0.5 text-fjord-950" aria-hidden />
                  <div>
                    <p className="text-lg font-semibold">{p.title}</p>
                    <p className="mt-1 text-fjord-900/75">{p.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <section className="bg-sand-100 py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow={pt.mostUsedEyebrow} title={fill(pt.mostUsedTitle, { name: s.name.toLowerCase() })} />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {s.features.map((slug, i) => {
              const f = getFeature(slug, locale)!;
              return (
                <LocalLink key={slug} href={`/funksjoner/${slug}`} className="overflow-hidden rounded-lg bg-white ring-1 ring-fjord-800/5 hover:ring-fjord-800/20">
                  <Photo name={cardPhotos[i % cardPhotos.length]} rounded={false} className="aspect-[4/3]" sizes="25vw" />
                  <div className="p-6">
                    <FeatureIcon name={f.icon} className="h-5 w-5 text-fjord-600" />
                    <h3 className="mt-3 text-lg font-semibold text-fjord-900">{f.name}</h3>
                    <p className="mt-1 text-sm text-muted">{f.tagline}</p>
                  </div>
                </LocalLink>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <p className="text-sm font-semibold text-muted">{pt.others}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {getSolutions(locale)
              .filter((o) => o.slug !== s.slug && (o.slug === "leiligheter" || o.slug === "hytteutleie"))
              .map((o) => (
                <LocalLink key={o.slug} href={`/losninger/${o.slug}`} className="rounded-md border border-fjord-800/15 bg-white px-5 py-2.5 font-medium text-fjord-800 hover:border-fjord-800/30">
                  {o.name}
                </LocalLink>
              ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
