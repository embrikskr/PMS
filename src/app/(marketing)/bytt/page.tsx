import type { Metadata } from "next";
import { ArrowRightLeft, CalendarCheck, FileSpreadsheet, HeartHandshake } from "lucide-react";
import { Button, Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { CtaBand, Faq } from "@/components/marketing/sections";

import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.switch;
  return pageMetadata({ path: "/bytt", locale, title: p.metaTitle, description: p.metaDescription });
}

// Ikonene følger rekkefølgen på tekstene i src/lib/marketing/i18n/<språk>.ts.
const stepIcons = [FileSpreadsheet, ArrowRightLeft, CalendarCheck, HeartHandshake];

export default async function SwitchPage() {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.switch;
  return (
    <>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        text={p.text}
        photo="harbourHouses"
      >
        <Button href="/demo?emne=bytte" size="lg" arrow>{p.cta}</Button>
      </PageHero>
      <section className="py-20 sm:py-28">
        <Container>
          <SectionHeading align="center" eyebrow={p.howEyebrow} title={p.howTitle} />
          <ol className="mt-14 grid gap-5 md:grid-cols-4">
            {p.steps.map(({ t, d }, i) => {
              const Icon = stepIcons[i];
              return (
              <li key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <span className="text-sm font-semibold text-sol-500">{p.step} {i + 1}</span>
                <Icon className="mt-4 h-7 w-7 text-fjord-600" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold text-fjord-900">{t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
              </li>
              );
            })}
          </ol>
        </Container>
      </section>
      <Faq title={p.faqTitle} items={p.faq} />
      <CtaBand title={p.ctaTitle} text={p.ctaText} />
    </>
  );
}
