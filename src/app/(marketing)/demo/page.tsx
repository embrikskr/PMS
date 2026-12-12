import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Container, Eyebrow, Photo } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";

export const metadata: Metadata = { title: "Bestill demo", description: "Se Fjordly i en personlig demo på 30 minutter, tilpasset din utleie." };

export default function DemoPage() {
  return (
    <section className="relative overflow-hidden bg-sand-100">
      <div className="topo-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <Container className="relative grid gap-14 py-16 sm:py-24 lg:grid-cols-2">
        <div>
          <Eyebrow>Demo</Eyebrow>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-fjord-900 sm:text-6xl">30 minutter. Din utleie. Ingen salgsmanus.</h1>
          <p className="mt-6 text-lg leading-relaxed text-muted">
            Vi viser Fjordly med eksempler som ligner dine egne enheter, og svarer ærlig på om vi passer for deg.
          </p>
          <ul className="mt-8 space-y-3">
            {["Gjennomgang av kalender, innboks og Los", "Plan for å flytte fra dagens system", "Prisforslag for din portefølje"].map((t) => (
              <li key={t} className="flex gap-3 text-fjord-900">
                <Check className="h-5 w-5 shrink-0 text-fjord-500" aria-hidden /> {t}
              </li>
            ))}
          </ul>
          <Photo name="workspace" className="mt-10 hidden aspect-[16/10] lg:block" />
        </div>
        <LeadForm
          submitLabel="Book demo"
          success="Vi sender deg en kalenderinvitasjon i løpet av én arbeidsdag."
          fields={[
            { name: "navn", label: "Navn", required: true, half: true },
            { name: "epost", label: "E-post", type: "email", required: true, half: true },
            { name: "telefon", label: "Telefon", type: "tel", half: true },
            { name: "land", label: "Land", type: "select", options: ["Norge", "Sverige", "Danmark", "Finland", "Island", "Annet"], half: true },
            { name: "enheter", label: "Antall enheter", type: "select", options: ["1–3", "4–10", "11–30", "31–100", "Over 100"], required: true },
            { name: "system", label: "Hva bruker du i dag?", type: "select", options: ["Ingenting / regneark", "Bare Airbnb/Booking.com", "Et annet utleiesystem", "Vet ikke"] },
            { name: "melding", label: "Noe vi bør vite?", type: "textarea" },
          ]}
        />
      </Container>
    </section>
  );
}
