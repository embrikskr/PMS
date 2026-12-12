import type { Metadata } from "next";
import { Brush, Calculator, Building2, Plug } from "lucide-react";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";

import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.partners;
  return pageMetadata({ path: "/partnere", locale, title: p.metaTitle, description: p.metaDescription });
}

// Ikonene følger rekkefølgen på tekstene i src/lib/marketing/i18n/<språk>.ts.
const icons = [Brush, Calculator, Building2, Plug];

export default async function PartnersPage() {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.partners;
  // Verdiene i nedtrekkslisten sendes inn på norsk.
  const nbTypes = getMarketingText("nb").pages.partners.types;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} text={p.text} photo="modernLiving" />
      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {p.items.map(({ t, d }, i) => {
              const Icon = icons[i];
              return (
              <div key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <Icon className="h-7 w-7 text-fjord-600" aria-hidden />
                <h3 className="mt-5 font-display text-xl font-semibold text-fjord-900">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
              </div>
              );
            })}
          </div>
        </Container>
      </section>
      <section className="bg-sand-100 py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading eyebrow={p.formEyebrow} title={p.formTitle} />
          <LeadForm
            kind="partner"
            submitLabel={p.submit}
            success={p.success}
            fields={[
              { name: "firma", label: p.fields.firma, required: true, half: true },
              { name: "navn", label: p.fields.navn, required: true, half: true },
              { name: "epost", label: p.fields.epost, type: "email", required: true, half: true },
              { name: "type", label: p.fields.type, type: "select", options: nbTypes.map((value, i) => ({ value, label: p.types[i] ?? value })), required: true, half: true },
              { name: "melding", label: p.fields.melding, type: "textarea" },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
