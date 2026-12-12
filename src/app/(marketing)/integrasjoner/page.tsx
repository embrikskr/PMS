import type { Metadata } from "next";
import { Container, PageHero } from "@/components/marketing/ui";
import { IntegrationGrid } from "@/components/marketing/IntegrationGrid";
import { CtaBand } from "@/components/marketing/sections";
import { getI18n } from "@/i18n/server";
import { getIntegrations, getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.integrations;
  return pageMetadata({ path: "/integrasjoner", locale, title: p.metaTitle, description: p.metaDescription });
}

export default async function IntegrationsPage() {
  const { locale } = await getI18n();
  const mt = getMarketingText(locale);
  const p = mt.pages.integrations;
  const { all, categories, searchLabel, searchPlaceholder, empty } = mt.integrations;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} text={p.text} />
      <section className="py-16 sm:py-24">
        <Container>
          <IntegrationGrid items={getIntegrations(locale)} labels={{ all, categories, searchLabel, searchPlaceholder, empty }} />
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
