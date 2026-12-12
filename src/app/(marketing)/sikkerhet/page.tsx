import type { Metadata } from "next";
import { Bot, KeyRound, Lock, ShieldCheck, UserCheck, Building2 } from "lucide-react";
import { Container, PageHero } from "@/components/marketing/ui";
import { LocalLink } from "@/components/marketing/LocalLink";
import { CtaBand } from "@/components/marketing/sections";
import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.security;
  return pageMetadata({ path: "/sikkerhet", locale, title: p.metaTitle, description: p.metaDescription });
}

// Ikonene følger rekkefølgen på tekstene i src/lib/marketing/i18n/<språk>.ts.
const icons = [Lock, KeyRound, UserCheck, ShieldCheck, Building2, Bot];

export default async function SecurityPage() {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.security;
  const r = p.readMore;
  const link = "font-medium text-fjord-700 underline";
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} text={p.text} />
      <section className="py-16 sm:py-24">
        <Container className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {p.items.map(({ t, d }, i) => {
            const Icon = icons[i];
            return (
              <div key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <Icon className="h-7 w-7 text-fjord-600" aria-hidden />
                <h2 className="mt-5 text-lg font-semibold text-fjord-900">{t}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
              </div>
            );
          })}
        </Container>
        <Container className="mt-10">
          <p className="text-sm text-muted">
            {r[0]}
            <LocalLink href="/personvern" className={link}>{r[1]}</LocalLink>
            {r[2]}
            <LocalLink href="/databehandleravtale" className={link}>{r[3]}</LocalLink>
            {r[4]}
            <LocalLink href="/underleverandorer" className={link}>{r[5]}</LocalLink>
            {r[6]}
          </p>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
