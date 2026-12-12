import type { Metadata } from "next";
import { Compass, Heart, Mountain, ShieldCheck } from "lucide-react";
import { Container, SectionHeading, PageHero, Button } from "@/components/marketing/ui";
import { CtaBand } from "@/components/marketing/sections";
import { photos } from "@/lib/marketing/images";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Om oss", description: `${company.product} er et utleiesystem for korttidsutleie i Norden.` };

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Om oss"
        title="Et utleiesystem laget for Norden."
        text={`${company.product} er et system for deg som leier ut leiligheter, feriehus og hytter på korttid. Vi er et lite, norsk selskap i en tidlig fase.`}
        photo="redHouse"
      />
      <section className="py-20 sm:py-28">
        <Container className="grid gap-16 lg:grid-cols-2">
          <SectionHeading eyebrow="Hvorfor" title="Store systemer, laget for andre markeder." />
          {/* TODO(Embrik): skriv inn den egentlige historien bak selskapet her (hvem, hvorfor, når). Teksten under er bevisst generell og uten personnavn. */}
          <div className="space-y-5 text-lg leading-relaxed text-muted">
            <p>
              De største utleiesystemene er laget for store byråer i andre markeder. De kan mye, men er ofte dyre, kompliserte og lite tilpasset
              hvordan vi leier ut i Norden.
            </p>
            <p>
              Her leier vi ut hytter med vedovn og badstue, leiligheter i byen i fellesferien og rorbuer til turister som kommer for nordlyset. Vi
              har egne ferieuker, lokale avgifter og regnskapssystem som Fiken og Tripletex.
            </p>
            <p>Det er dette vi bygger for. Produktet er nytt, og vi sier fra om hva som er klart og hva som kommer.</p>
          </div>
        </Container>
      </section>
      <section className="bg-sand-100 py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow="Verdier" title="Det vi står for." />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Mountain, t: "Enkelt først", d: "Hvis en funksjon trenger en manual, har vi ikke gjort jobben vår." },
              { icon: Heart, t: "Gjesten i fokus", d: "Fornøyde gjester gir gode anmeldelser og faste kunder." },
              { icon: ShieldCheck, t: "Ærlig og trygt", d: "Ingen skjulte gebyrer. Klar tale om hva som finnes, og om hva AI gjør." },
              { icon: Compass, t: "Nordisk", d: "Laget i Norge, for utleiere i Norden." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <Icon className="h-7 w-7 text-sol-500" aria-hidden />
                <h3 className="mt-5 font-display text-xl font-semibold text-fjord-900">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-10">
            <Button href="/kontakt" variant="secondary" arrow>Kontakt oss</Button>
          </div>
        </Container>
      </section>
      <section id="bildekreditt" className="border-t border-fjord-800/10 py-12">
        <Container>
          <p className="text-sm font-semibold text-fjord-900">Bildekreditt</p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Foto fra Unsplash:{" "}
            {Object.values(photos).map((p, i, arr) => (
              <span key={p.page}>
                <a href={p.page} className="underline hover:text-fjord-700" rel="noopener noreferrer" target="_blank">{p.credit}</a>
                {i < arr.length - 1 ? ", " : "."}
              </span>
            ))}{" "}
            Merkelogoer fra Simple Icons (CC0). Varemerker tilhører sine respektive eiere.
          </p>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
