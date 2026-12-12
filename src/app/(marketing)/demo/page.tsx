import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Container, Eyebrow, Photo } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Bestill demo eller be om tilbud", description: `Se ${company.product} i en demo, eller be om tilbud for flere enheter.` };

const planNames: Record<string, string> = { proff: "Proff", byra: "Byrå" };

/** /demo er demo-skjema. /demo?pakke=proff eller ?pakke=byra (fra prissiden) er tilbudsskjema. */
export default async function DemoPage({ searchParams }: { searchParams: Promise<{ pakke?: string; emne?: string }> }) {
  const { pakke, emne } = await searchParams;
  const plan = pakke ? planNames[pakke] : undefined;
  const quote = Boolean(plan);
  const points = quote
    ? ["Pris ut fra antall enheter og hva dere trenger", "Gebyr på direktebooking: 0,5 % på Proff, 0 % på Byrå", "Kortgebyr kommer i tillegg"]
    : ["Gjennomgang av kalender, innboks og Los", "Plan for å flytte fra dagens system", "Prisforslag for din portefølje"];
  return (
    <section className="relative overflow-hidden bg-sand-100">
      <div className="topo-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <Container className="relative grid gap-14 py-16 sm:py-24 lg:grid-cols-2">
        <div>
          <Eyebrow>{quote ? `Tilbud på ${plan}` : "Demo"}</Eyebrow>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] font-semibold tracking-tight text-fjord-900 sm:text-6xl">
            {quote ? "Be om tilbud." : "30 minutter. Din utleie. Ingen salgsmanus."}
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-muted">
            {quote
              ? "Fortell oss hvor mange enheter dere har og hva dere trenger, så sender vi et tilbud på e-post."
              : `Vi viser ${company.product} med eksempler som ligner dine egne enheter, og svarer ærlig på om vi passer for deg.`}
          </p>
          <ul className="mt-8 space-y-3">
            {points.map((t) => (
              <li key={t} className="flex gap-3 text-fjord-900">
                <Check className="h-5 w-5 shrink-0 text-fjord-500" aria-hidden /> {t}
              </li>
            ))}
          </ul>
          <Photo name="workspace" className="mt-10 hidden aspect-[16/10] lg:block" />
        </div>
        <LeadForm
          kind={quote ? "tilbud" : "demo"}
          submitLabel={quote ? "Be om tilbud" : "Book demo"}
          success={quote ? "Vi har fått forespørselen og sender deg et tilbud på e-post." : "Vi har fått forespørselen og tar kontakt for å avtale tid."}
          hidden={{ ...(plan ? { pakke: plan } : {}), ...(emne === "bytte" ? { emne: "Bytte fra annet system" } : {}) }}
          fields={[
            { name: "navn", label: "Navn", required: true, half: true },
            { name: "epost", label: "E-post", type: "email", required: true, half: true },
            { name: "telefon", label: "Telefon", type: "tel", half: true },
            { name: "land", label: "Land", type: "select", options: ["Norge", "Sverige", "Danmark", "Finland", "Island", "Annet"], half: true },
            { name: "enheter", label: "Antall enheter", type: "number", required: true },
            { name: "system", label: "Hva bruker du i dag?", type: "select", options: ["Ingenting / regneark", "Bare Airbnb/Booking.com", "Et annet utleiesystem", "Vet ikke"] },
            { name: "melding", label: "Noe vi bør vite?", type: "textarea" },
          ]}
        />
      </Container>
    </section>
  );
}
