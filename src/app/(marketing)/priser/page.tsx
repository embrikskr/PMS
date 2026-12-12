import type { Metadata } from "next";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { PricingCards, CompareTable } from "@/components/marketing/Pricing";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { getI18n } from "@/i18n/server";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ path: "/priser", locale, title: t.pricing.metaTitle, description: t.pricing.metaDescription });
}

export default async function PricingPage() {
  const { t } = await getI18n();
  const pt = t.pricing;
  return (
    <>
      <PageHero eyebrow={pt.eyebrow} title={pt.title} text={pt.text} />
      <section className="py-16 sm:py-24">
        <Container>
          <PricingCards />
          <p className="mt-8 text-center text-sm text-muted">{pt.note}</p>
        </Container>
      </section>
      <section className="bg-sand-100 py-20 sm:py-28">
        <Container>
          <SectionHeading align="center" eyebrow={pt.compareEyebrow} title={pt.compareTitle} />
          <div className="mt-12">
            <CompareTable />
          </div>
        </Container>
      </section>
      <Faq title={pt.faqTitle} items={pt.faq} />
      <CtaBand />
    </>
  );
}
