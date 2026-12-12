import type { Metadata } from "next";
import { Container, PageHero } from "@/components/marketing/ui";
import { IntegrationGrid } from "@/components/marketing/IntegrationGrid";
import { CtaBand } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "Integrasjoner",
  description: "Kalendersynk med Airbnb, Booking.com og Vrbo, kortbetaling med Stripe og eksport som CSV-fil til Fiken og Tripletex.",
};

export default function IntegrationsPage() {
  return (
    <>
      <PageHero
        eyebrow="Integrasjoner"
        title="Koble til det du allerede bruker."
        text="Kanaler, betaling og regnskap. Her ser du hva som virker i dag, og hva som kommer."
      />
      <section className="py-16 sm:py-24">
        <Container>
          <IntegrationGrid />
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
