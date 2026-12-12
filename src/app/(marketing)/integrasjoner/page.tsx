import type { Metadata } from "next";
import { Code2, Webhook } from "lucide-react";
import { Button, Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { IntegrationGrid } from "@/components/marketing/IntegrationGrid";
import { CtaBand } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "Integrasjoner",
  description: "Koble Birchstay til Airbnb, Booking.com, Vrbo, Vipps, Stripe, Fiken, smartlåser og mer.",
};

export default function IntegrationsPage() {
  return (
    <>
      <PageHero
        eyebrow="Integrasjoner"
        title="Koble til det du allerede bruker."
        text="Kanaler, betaling, regnskap og drift. Og finnes ikke integrasjonen ennå, kan du bygge den selv med API-et vårt."
      />
      <section className="py-16 sm:py-24">
        <Container>
          <IntegrationGrid />
        </Container>
      </section>
      <section className="bg-fjord-950 py-20 text-white sm:py-28">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <SectionHeading
            tone="light"
            eyebrow="For utviklere"
            title="Et åpent API, fra dag én."
            text="Hent enheter, bookinger og gjester, og få varsler med webhooks når noe endres. REST, JSON og god dokumentasjon."
          />
          <div className="rounded-xl bg-black/30 p-6 font-mono text-sm leading-relaxed ring-1 ring-white/10">
            <div className="mb-4 flex gap-3 text-fjord-200">
              <Code2 className="h-5 w-5" aria-hidden /> <Webhook className="h-5 w-5" aria-hidden />
            </div>
            <pre className="overflow-x-auto text-fjord-100">
{`GET /v1/reservations?from=2027-02-15

{
  "data": [{
    "id": "res_8Hq2",
    "unit": "Bjørkelia",
    "channel": "airbnb",
    "guest": { "name": "Lena M.", "language": "de" },
    "check_in": "2027-02-15",
    "check_out": "2027-02-18",
    "total": { "amount": 6420, "currency": "NOK" }
  }]
}`}
            </pre>
          </div>
        </Container>
        <Container className="mt-10">
          <Button href="/kontakt?emne=api" variant="light" arrow>Få tilgang til API-et</Button>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
