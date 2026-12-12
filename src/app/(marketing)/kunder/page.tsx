import type { Metadata } from "next";
import { Gift, MessagesSquare, Rocket, Users } from "lucide-react";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";

export const metadata: Metadata = { title: "Pilotprogram", description: "Bli pilotkunde: bruk Fjordly gratis i seks måneder og form produktet sammen med oss." };

export default function PilotPage() {
  return (
    <>
      <PageHero
        eyebrow="Pilotprogram"
        title="Bli med fra start. Form Fjordly sammen med oss."
        text="Vi søker 25 utleiere i Norden som vil bruke Fjordly gratis i seks måneder. Til gjengjeld ber vi om ærlige tilbakemeldinger, også de ubehagelige."
        photo="lofotenCabin"
      />
      <section className="py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow="Det får du" title="Mer enn bare gratis." />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Gift, t: "6 måneder gratis", d: "Full Proff-pakke for alle enhetene dine." },
              { icon: Users, t: "Direkte linje", d: "Egen kanal til teamet som bygger produktet." },
              { icon: Rocket, t: "Først ut", d: "Nye funksjoner, som Los autopilot, før alle andre." },
              { icon: MessagesSquare, t: "Du påvirker", d: "Ønsker fra pilotkunder går først i køen." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <Icon className="h-7 w-7 text-sol-500" aria-hidden />
                <h3 className="mt-5 font-display text-xl font-semibold text-fjord-900">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
      <section className="bg-sand-100 py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading eyebrow="Søk" title="Søk om plass." text="Vi går gjennom søknadene fortløpende og tar kontakt innen en uke." />
          <LeadForm
            submitLabel="Send søknad"
            success="Søknaden er mottatt. Vi tar kontakt innen en uke."
            fields={[
              { name: "navn", label: "Navn", required: true, half: true },
              { name: "epost", label: "E-post", type: "email", required: true, half: true },
              { name: "enheter", label: "Antall enheter", type: "number", required: true, half: true },
              { name: "type", label: "Type utleie", type: "select", options: ["Leiligheter", "Feriehus og hytter", "Begge deler", "Byrå for andre eiere"], required: true, half: true },
              { name: "kanaler", label: "Hvilke kanaler bruker du?", required: true },
              { name: "hvorfor", label: "Hva er det mest slitsomme med utleie i dag?", type: "textarea" },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
