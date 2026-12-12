import type { Metadata } from "next";
import { Mail, MapPin, LifeBuoy } from "lucide-react";
import { Container, PageHero } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";
import { LocalLink } from "@/components/marketing/LocalLink";
import { company } from "@/lib/company";
import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.contact;
  return pageMetadata({ path: "/kontakt", locale, title: p.metaTitle, description: p.metaDescription });
}

// Lenker som /kontakt?emne=support velger emnet på forhånd. Verdiene er de norske emnene (sendes inn på norsk).
const topicFromQuery: Record<string, string> = { support: "Support", jobb: "Jobb", api: "Integrasjoner", salg: "Salg og byrå" };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ emne?: string }> }) {
  const { emne } = await searchParams;
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.contact;
  const nbTopics = getMarketingText("nb").pages.contact.topics;
  const cards = [
    ...(company.email ? [{ icon: Mail, t: p.email, d: company.email, href: `mailto:${company.email}` }] : []),
    { icon: LifeBuoy, t: p.helpCenter, d: p.helpCenterText, href: "/hjelp" },
    ...(company.address ? [{ icon: MapPin, t: p.address, d: company.address, href: undefined }] : []),
  ];
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} text={p.text} />
      <section className="py-16 sm:py-24">
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="space-y-4">
            {cards.map(({ icon: Icon, t, d, href }) => {
              const inner = (
                <>
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-fjord-50 text-fjord-700">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-semibold text-fjord-900">{t}</span>
                    <span className="block text-sm text-muted">{d}</span>
                  </span>
                </>
              );
              return href ? (
                <LocalLink key={t} href={href} className="flex items-center gap-4 rounded-lg bg-white p-5 ring-1 ring-fjord-800/5 hover:ring-fjord-800/20">{inner}</LocalLink>
              ) : (
                <div key={t} className="flex items-center gap-4 rounded-lg bg-white p-5 ring-1 ring-fjord-800/5">{inner}</div>
              );
            })}
          </div>
          <LeadForm
            kind="kontakt"
            submitLabel={p.submit}
            success={p.success}
            defaults={emne && topicFromQuery[emne] ? { emne: topicFromQuery[emne] } : undefined}
            fields={[
              { name: "navn", label: p.fields.navn, required: true, half: true },
              { name: "epost", label: p.fields.epost, type: "email", required: true, half: true },
              { name: "emne", label: p.fields.emne, type: "select", options: nbTopics.map((value, i) => ({ value, label: p.topics[i] ?? value })), required: true },
              { name: "melding", label: p.fields.melding, type: "textarea", required: true },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
