import type { Metadata } from "next";
import { ArrowRightLeft, CalendarCheck, FileSpreadsheet, HeartHandshake } from "lucide-react";
import { Button, Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { CtaBand, Faq } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Bytt til Birchstay", description: "Flytt fra et annet utleiesystem eller fra regneark. Vi gjør jobben, gratis." };

export default function SwitchPage() {
  return (
    <>
      <PageHero
        eyebrow="Bytt til Birchstay"
        title="Vi flytter dataene for deg."
        text="Kommer du fra et annet utleiesystem, rene kanalkalendere eller et regneark? Vi flytter enheter, bookinger og gjester for deg, uten at en eneste booking forsvinner."
        photo="harbourHouses"
      >
        <Button href="/demo?emne=bytte" size="lg" arrow>Planlegg flyttingen</Button>
      </PageHero>
      <section className="py-20 sm:py-28">
        <Container>
          <SectionHeading align="center" eyebrow="Slik gjør vi det" title="Fire steg, som regel ferdig på en uke." />
          <ol className="mt-14 grid gap-5 md:grid-cols-4">
            {[
              { icon: FileSpreadsheet, t: "Vi henter dataene", d: "Eksport fra gammelt system, iCal-lenker eller regneark." },
              { icon: ArrowRightLeft, t: "Vi setter opp alt", d: "Enheter, priser, meldingsmaler og gjesteguider." },
              { icon: CalendarCheck, t: "Parallellkjøring", d: "Begge systemer går side om side til du er trygg." },
              { icon: HeartHandshake, t: "Opplæring", d: "Gjennomgang med deg og teamet ditt." },
            ].map(({ icon: Icon, t, d }, i) => (
              <li key={t} className="rounded-xl bg-white p-7 ring-1 ring-fjord-800/5">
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
          { q: "Koster flyttingen noe?", a: "Nei. Vi flytter deg gratis på alle pakker, og byråer får i tillegg opplæring av teamet." },
          { q: "Mister jeg anmeldelser eller annonser?", a: "Nei. Annonsene dine på Airbnb, Booking.com og Vrbo blir liggende. Vi kobler oss bare på dem." },
          { q: "Hva med bookinger som allerede er gjort?", a: "Alle fremtidige bookinger hentes inn, med gjest, beløp og meldingshistorikk der kanalen tillater det." },
        ]}
      />
      <CtaBand title="Klar for å bytte?" text="Fortell oss hva du bruker i dag, så lager vi en plan." />
    </>
  );
}
