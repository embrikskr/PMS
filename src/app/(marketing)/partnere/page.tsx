import type { Metadata } from "next";
import { Brush, Calculator, Building2, Plug } from "lucide-react";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Partnere", description: `Samarbeid med ${company.product}: renhold, regnskap, byråer og teknologi.` };

export default function PartnersPage() {
  return (
    <>
      <PageHero eyebrow="Partnere" title="Sammen gjør vi utleie enklere." text="Vi vil gjerne snakke med dere som hjelper utleiere hver dag. Vi har ikke et ferdig partnerprogram ennå, så fortell oss hva dere ser for dere." photo="modernLiving" />
      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Brush, t: "Renholdsbyråer", d: "Renholdere får oppgavene på mobilen via en lenke, med sjekkliste og tidspunkt." },
              { icon: Calculator, t: "Regnskapsførere", d: "Kundene kan eksportere bilag som CSV-fil til Fiken og Tripletex." },
              { icon: Building2, t: "Eiendomsmeglere og byråer", d: "Kjenner dere utleiere som trenger et system? Ta kontakt, så finner vi en ordning." },
              { icon: Plug, t: "Teknologipartnere", d: "Har dere et produkt som passer sammen med vårt? Vi hører gjerne fra dere." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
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
          <SectionHeading eyebrow="Samarbeid" title="Fortell oss om deg." />
          <LeadForm
            kind="partner"
            submitLabel="Send"
            success="Vi har fått henvendelsen og tar kontakt for en prat."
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
