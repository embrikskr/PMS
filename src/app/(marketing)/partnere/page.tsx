import type { Metadata } from "next";
import { Brush, Calculator, Building2, Plug } from "lucide-react";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";

export const metadata: Metadata = { title: "Partnere", description: "Bli partner med Birchstay: renhold, regnskap, byråer og teknologi." };

export default function PartnersPage() {
  return (
    <>
      <PageHero eyebrow="Partnere" title="Sammen gjør vi utleie enklere." text="Vi samarbeider med de som hjelper utleiere hver dag, og deler gjerne inntekter med dem." photo="modernLiving" />
      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Brush, t: "Renholdsbyråer", d: "Få oppdrag rett i mobilen og bli anbefalt til utleiere i ditt område." },
              { icon: Calculator, t: "Regnskapsførere", d: "Gratis tilgang til kundenes rapporter og eksport til regnskapssystemet." },
              { icon: Building2, t: "Eiendomsmeglere og byråer", d: "Anbefal Birchstay og få provisjon på hver kunde." },
              { icon: Plug, t: "Teknologipartnere", d: "Bygg en integrasjon og nå nordiske utleiere." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-xl bg-white p-7 ring-1 ring-fjord-800/5">
                <Icon className="h-7 w-7 text-fjord-600" aria-hidden />
                <h3 className="mt-5 font-display text-xl font-semibold text-fjord-900">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
      <section className="bg-sand-100 py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading eyebrow="Bli partner" title="Fortell oss om deg." />
          <LeadForm
            submitLabel="Send"
            success="Takk! Vi tar kontakt for en prat."
            fields={[
              { name: "firma", label: "Firma", required: true, half: true },
              { name: "navn", label: "Kontaktperson", required: true, half: true },
              { name: "epost", label: "E-post", type: "email", required: true, half: true },
              { name: "type", label: "Type partner", type: "select", options: ["Renhold", "Regnskap", "Megler / byrå", "Teknologi", "Annet"], required: true, half: true },
              { name: "melding", label: "Hvordan vil du samarbeide?", type: "textarea" },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
