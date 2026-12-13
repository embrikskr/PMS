import { joinHref } from "@/lib/features";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { Container, PageHero, Button, SectionHeading } from "@/components/marketing/ui";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { LocalLink } from "@/components/marketing/LocalLink";
import { CtaBand } from "@/components/marketing/sections";
import { featureGroups } from "@/lib/marketing/features";
import { getI18n } from "@/i18n/server";
import { getFeatures, getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.features;
  return pageMetadata({ path: "/funksjoner", locale, title: p.metaTitle, description: p.metaDescription });
}

export default async function FeaturesPage() {
  const { locale, t } = await getI18n();
  const mt = getMarketingText(locale);
  const p = mt.pages.features;
  const features = getFeatures(locale);
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} text={p.text}>
        <Button href={joinHref} size="lg" arrow>{t.common.getStarted}</Button>
        <Button href="/demo" size="lg" variant="secondary">{t.common.bookDemo}</Button>
      </PageHero>

      {(Object.keys(featureGroups) as (keyof typeof featureGroups)[]).map((g, gi) => (
        <section key={g} className={gi % 2 ? "bg-sand-100 py-20 sm:py-28" : "py-20 sm:py-28"}>
          <Container>
            <SectionHeading eyebrow={`0${gi + 1}`} title={t.featureGroups[g]} text={mt.featureGroupText[g]} />
            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              {features
                .filter((f) => f.group === g)
                .map((f) => (
                  <LocalLink
                    key={f.slug}
                    href={`/funksjoner/${f.slug}`}
                    className="group flex gap-5 rounded-lg bg-white p-7 ring-1 ring-fjord-800/5 transition hover:ring-fjord-800/20"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-fjord-800 text-sol-300">
                      <FeatureIcon name={f.icon} className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-fjord-900">{f.name}</h3>
                      <p className="mt-1 font-medium text-fjord-600">{f.tagline}</p>
                      <p className="mt-3 leading-relaxed text-muted">{f.summary}</p>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-fjord-700">
                        {p.readMore} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                      </span>
                    </div>
                  </LocalLink>
                ))}
            </div>
          </Container>
        </section>
      ))}
      <CtaBand />
    </>
  );
}
