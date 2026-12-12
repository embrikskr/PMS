import type { Metadata } from "next";
import { Mail, MapPin, LifeBuoy } from "lucide-react";
import Link from "next/link";
import { Container, PageHero } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Kontakt oss", description: `Spørsmål om ${company.product}? Skriv til oss.` };

const topics = ["Spørsmål om produktet", "Support", "Salg og byrå", "Integrasjoner", "Jobb", "Presse", "Annet"];
// Lenker som /kontakt?emne=support velger emnet på forhånd.
const topicFromQuery: Record<string, string> = { support: "Support", jobb: "Jobb", api: "Integrasjoner", salg: "Salg og byrå" };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ emne?: string }> }) {
  const { emne } = await searchParams;
  const cards = [
    ...(company.email ? [{ icon: Mail, t: "E-post", d: company.email, href: `mailto:${company.email}` }] : []),
    { icon: LifeBuoy, t: "Hjelpesenter", d: "Svar på de vanligste spørsmålene", href: "/hjelp" },
    ...(company.address ? [{ icon: MapPin, t: "Adresse", d: company.address, href: undefined }] : []),
  ];
  return (
    <>
      <PageHero eyebrow="Kontakt" title="Snakk med oss." text="Send oss en melding, så svarer vi på e-post så snart vi kan." />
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
                <Link key={t} href={href} className="flex items-center gap-4 rounded-lg bg-white p-5 ring-1 ring-fjord-800/5 hover:ring-fjord-800/20">{inner}</Link>
              ) : (
                <div key={t} className="flex items-center gap-4 rounded-lg bg-white p-5 ring-1 ring-fjord-800/5">{inner}</div>
              );
            })}
          </div>
          <LeadForm
            kind="kontakt"
            submitLabel="Send melding"
            success="Vi har fått meldingen din og svarer så snart vi kan."
            defaults={emne && topicFromQuery[emne] ? { emne: topicFromQuery[emne] } : undefined}
            fields={[
              { name: "navn", label: "Navn", required: true, half: true },
              { name: "epost", label: "E-post", type: "email", required: true, half: true },
              { name: "emne", label: "Hva gjelder det?", type: "select", options: topics, required: true },
              { name: "melding", label: "Melding", type: "textarea", required: true },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
