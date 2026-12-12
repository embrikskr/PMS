import type { Metadata } from "next";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { PricingCards, CompareTable } from "@/components/marketing/Pricing";
import { CtaBand, Faq } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "Priser",
  description: "Fast pris for utleiere med 1–3 enheter. Tilbud tilpasset større utleiere og byråer.",
};

export default function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Priser"
        title="Fast pris for de små. Tilbud til resten."
        text="Leier du ut én til tre enheter, ser du prisen her og kan starte med en gang. Har du flere, lager vi et tilbud som passer størrelsen og behovene deres."
      />
      <section className="py-16 sm:py-24">
        <Container>
          <PricingCards />
          <p className="mt-8 text-center text-sm text-muted">
            Prisen er eks. mva. Vi tar ikke provisjon på bookinger. Gebyrer fra Vipps, Stripe og lignende trekkes direkte av leverandøren.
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
          { q: "Hvorfor står det ikke pris på Proff og Byrå?", a: "Større utleiere har svært ulike behov: antall enheter, eiere, team og integrasjoner. Vi lager heller et tilbud etter en kort prat enn å presse alle inn i samme prisliste." },
          { q: "Hvor raskt får jeg et tilbud?", a: "Vanligvis innen én arbeidsdag etter at du har sendt skjemaet eller hatt en demo." },
          { q: "Tar dere provisjon på bookinger?", a: "Nei. Du betaler bare abonnementet. På direktebookinger beholder du hele beløpet, minus gebyret til betalingsleverandøren." },
          { q: "Hva skjer etter prøveperioden?", a: "Du velger pakke og legger inn betaling. Gjør du ingenting, pauses kontoen, og ingenting slettes på 90 dager." },
          { q: "Hva skjer hvis jeg får flere enheter?", a: "Da tar vi kontakt og lager et tilbud på Proff. Du kan fortsette som før mens vi finner ut av det." },
        ]}
      />
      <CtaBand />
    </>
  );
}
