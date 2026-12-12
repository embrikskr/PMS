import type { Metadata } from "next";
import { Mail, MessageCircle, MapPin, LifeBuoy } from "lucide-react";
import Link from "next/link";
import { Container, PageHero } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";

export const metadata: Metadata = { title: "Kontakt oss", description: "Spørsmål om Fjordly? Skriv til oss, så svarer et menneske." };

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Kontakt" title="Vi svarer, og vi er mennesker." text="Vanligvis innen en time på hverdager mellom 08 og 20. Om natta tar Los imot, og sender videre til oss." />
      <section className="py-16 sm:py-24">
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="space-y-4">
            {[
              { icon: Mail, t: "E-post", d: "hei@fjordly.no", href: "mailto:hei@fjordly.no" },
              { icon: MessageCircle, t: "Chat", d: "Nede i hjørnet når du er logget inn", href: "/logg-inn" },
              { icon: LifeBuoy, t: "Hjelpesenter", d: "Svar på det meste, døgnet rundt", href: "/hjelp" },
              { icon: MapPin, t: "Adresse", d: "Oslo, Norge", href: undefined },
            ].map(({ icon: Icon, t, d, href }) => {
              const inner = (
                <>
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fjord-50 text-fjord-700">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-semibold text-fjord-900">{t}</span>
                    <span className="block text-sm text-muted">{d}</span>
                  </span>
                </>
              );
              return href ? (
                <Link key={t} href={href} className="flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-fjord-800/5 hover:ring-fjord-800/20">{inner}</Link>
              ) : (
                <div key={t} className="flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-fjord-800/5">{inner}</div>
              );
            })}
          </div>
          <LeadForm
            submitLabel="Send melding"
            success="Vi har fått meldingen din og svarer så snart vi kan."
            fields={[
              { name: "navn", label: "Navn", required: true, half: true },
              { name: "epost", label: "E-post", type: "email", required: true, half: true },
              { name: "emne", label: "Hva gjelder det?", type: "select", options: ["Spørsmål om Fjordly", "Support", "Salg og byrå", "API og integrasjoner", "Presse", "Annet"], required: true },
              { name: "melding", label: "Melding", type: "textarea", required: true },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
