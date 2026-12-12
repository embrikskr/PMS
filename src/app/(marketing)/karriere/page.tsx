import type { Metadata } from "next";
import { LocalLink } from "@/components/marketing/LocalLink";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";

import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.careers;
  return pageMetadata({ path: "/karriere", locale, title: p.metaTitle, description: p.metaDescription });
}

export default async function CareersPage() {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.careers;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} text={p.text} />
      <section className="py-20 sm:py-28">
        <Container className="max-w-4xl">
          <SectionHeading eyebrow={p.openEyebrow} title={p.openTitle} />
          <p className="mt-8 text-muted">
            {p.body}{" "}
            <LocalLink href="/kontakt?emne=jobb" className="font-medium text-fjord-700 underline">{p.contact}</LocalLink>.
          </p>
        </Container>
      </section>
    </>
  );
}
