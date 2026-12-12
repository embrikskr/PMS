import type { Metadata } from "next";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { PricingCards, CompareTable } from "@/components/marketing/Pricing";
import { CtaBand, Faq } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "Priser",
  description: "Enkle priser per enhet. Ingen oppstartsgebyr, ingen binding. Prøv Fjordly gratis i 30 dager.",
};

export default function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Priser"
        title="Betal per enhet. Ikke for ting du ikke bruker."
        text="Ingen oppstartsgebyr, ingen binding og ingen provisjon på bookingene dine. 30 dager gratis på alle pakker."
      />
      <section className="py-16 sm:py-24">
        <Container>
          <PricingCards />
          <p className="mt-8 text-center text-sm text-muted">
            Alle priser er eks. mva. Betalingsgebyrer fra Vipps, Stripe og lignende kommer i tillegg og trekkes direkte av leverandøren.
          </p>
        </Container>
      </section>
      <section className="bg-sand-100 py-20 sm:py-28">
        <Container>
          <SectionHeading align="center" eyebrow="Sammenlign" title="Hva er med i hver pakke?" />
          <div className="mt-12">
            <CompareTable />
          </div>
        </Container>
      </section>
      <Faq
        title="Spørsmål om pris"
        items={[
          { q: "Hva regnes som en enhet?", a: "En enhet er noe som kan bookes for seg: en hytte, en leilighet eller et rom. Leier du ut en hytte med anneks separat, er det to enheter." },
          { q: "Tar dere provisjon på bookinger?", a: "Nei. Du betaler bare abonnementet. På direktebookinger beholder du hele beløpet, minus gebyret til betalingsleverandøren." },
          { q: "Hva skjer etter prøveperioden?", a: "Du velger pakke og legger inn betaling. Gjør du ingenting, pauses kontoen, og ingenting slettes på 90 dager." },
          { q: "Kan jeg bytte pakke senere?", a: "Ja, når som helst. Oppgraderer du, gjelder det med en gang. Nedgraderer du, gjelder det fra neste periode." },
          { q: "Har dere rabatt for sesongutleie?", a: "Ja. Leier du bare ut deler av året, kan du pause enheter i lavsesongen og betaler ikke for dem." },
        ]}
      />
      <CtaBand />
    </>
  );
}
