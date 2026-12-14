import type { Metadata } from "next";
import { Compass, Heart, Mountain, ShieldCheck } from "lucide-react";
import { Container, SectionHeading, PageHero, Button } from "@/components/marketing/ui";
import { CtaBand } from "@/components/marketing/sections";
import { photos } from "@/lib/marketing/images";

import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.about;
  return pageMetadata({ path: "/om-oss", locale, title: p.metaTitle, description: p.metaDescription });
}

// Ikonene følger rekkefølgen på tekstene i src/lib/marketing/i18n/<språk>.ts.
const valueIcons = [Mountain, Heart, ShieldCheck, Compass];

export default async function AboutPage() {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.about;
  return (
    <>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        text={p.text}
        photo="heroLiving"
      />
      <section className="py-20 sm:py-28">
        <Container className="grid gap-16 lg:grid-cols-2">
          <SectionHeading eyebrow={p.whyEyebrow} title={p.whyTitle} />
          {/* TODO(Embrik): skriv inn den egentlige historien bak selskapet her (hvem, hvorfor, når). Teksten under er bevisst generell og uten personnavn. */}
          <div className="space-y-5 text-lg leading-relaxed text-muted">
            {p.why.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </Container>
      </section>
      <section className="bg-sand-100 py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow={p.valuesEyebrow} title={p.valuesTitle} />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {p.values.map(({ t, d }, i) => {
              const Icon = valueIcons[i];
              return (
              <div key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <Icon className="h-7 w-7 text-sol-500" aria-hidden />
                <h3 className="mt-5 font-display text-xl font-semibold text-fjord-900">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
              </div>
              );
            })}
          </div>
          <div className="mt-10">
            <Button href="/kontakt" variant="secondary" arrow>{p.contact}</Button>
          </div>
        </Container>
      </section>
      <section id="bildekreditt" className="border-t border-fjord-800/10 py-12">
        <Container>
          <p className="text-sm font-semibold text-fjord-900">{p.creditTitle}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            {p.creditLead}{" "}
            {Object.values(photos).map((ph, i, arr) => (
              <span key={ph.page}>
                <a href={ph.page} className="underline hover:text-fjord-700" rel="noopener noreferrer" target="_blank">{ph.credit}</a>
                {i < arr.length - 1 ? ", " : "."}
              </span>
            ))}{" "}
            {p.creditEnd}
          </p>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
