import type { Metadata } from "next";
import { ArrowRightLeft, CalendarCheck, FileSpreadsheet, HeartHandshake } from "lucide-react";
import { Button, Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { CtaBand, Faq } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Bytt til Fjordly", description: "Flytt fra et annet utleiesystem eller fra regneark. Vi hjelper deg med flyttingen." };

export default function SwitchPage() {
  return (
    <>
      <PageHero
        eyebrow="Bytt til Fjordly"
        title="Vi hjelper deg med å flytte."
        text="Kommer du fra et annet utleiesystem, rene kanalkalendere eller et regneark? Vi hjelper deg med å legge inn enhetene og hente fremtidige bookinger fra kanalene."
        photo="harbourHouses"
      >
        <Button href="/demo?emne=bytte" size="lg" arrow>Planlegg flyttingen</Button>
      </PageHero>
      <section className="py-20 sm:py-28">
        <Container>
          <SectionHeading align="center" eyebrow="Slik gjør vi det" title="Fire steg." />
          <ol className="mt-14 grid gap-5 md:grid-cols-4">
            {[
              { icon: FileSpreadsheet, t: "Vi henter dataene", d: "iCal-lenker fra kanalene, og eksport fra det gamle systemet der det finnes." },
              { icon: ArrowRightLeft, t: "Vi setter opp sammen", d: "Enheter, priser, meldingsmaler og gjesteguide." },
              { icon: CalendarCheck, t: "Parallellkjøring", d: "La det gamle systemet gå ved siden av til du er trygg." },
              { icon: HeartHandshake, t: "Opplæring", d: "Gjennomgang med deg og teamet ditt." },
            ].map(({ icon: Icon, t, d }, i) => (
              <li key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <span className="text-sm font-semibold text-sol-500">Steg {i + 1}</span>
                <Icon className="mt-4 h-7 w-7 text-fjord-600" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold text-fjord-900">{t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
      <Faq
        title="Spørsmål om bytte"
        items={[
          { q: "Koster flyttingen noe?", a: "Nei. Hjelp med flyttingen er med i alle planer: Start, Proff og Byrå." },
          { q: "Mister jeg anmeldelser eller annonser?", a: "Nei. Annonsene dine på Airbnb, Booking.com og Vrbo blir liggende. Vi kobler oss bare på dem." },
          { q: "Hva med bookinger som allerede er gjort?", a: "Fremtidige bookinger hentes inn fra kanalenes kalendere. Med iCal følger bare datoene med, så gjestenavn og beløp må du se hos kanalen eller legge inn selv." },
        ]}
      />
      <CtaBand title="Klar for å bytte?" text="Fortell oss hva du bruker i dag, så lager vi en plan." />
    </>
  );
}
