import type { Metadata } from "next";
import { Compass, Heart, Mountain, ShieldCheck } from "lucide-react";
import { Container, Photo, SectionHeading, PageHero, Button } from "@/components/marketing/ui";
import { CtaBand } from "@/components/marketing/sections";
import { photos } from "@/lib/marketing/images";

export const metadata: Metadata = { title: "Om oss", description: "Birchstay er et nordisk selskap som lager utleiesystem for hytter og leiligheter." };

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Om oss"
        title="Vi lager verktøyet vi selv savnet."
        text="Birchstay startet med en hytte, tre kanaler og et regneark som aldri stemte. Nå bygger vi utleiesystemet vi skulle ønske fantes: enkelt, nordisk og ærlig."
        photo="redHouse"
      />
      <section className="py-20 sm:py-28">
        <Container className="grid gap-16 lg:grid-cols-2">
          <SectionHeading eyebrow="Historien" title="Store systemer, laget for andre markeder." />
          <div className="space-y-5 text-lg leading-relaxed text-muted">
            <p>
              De største utleiesystemene i verden er laget for amerikanske byråer med hundrevis av enheter. De er kraftige, men dyre, kompliserte og
              lite tilpasset hvordan vi leier ut i Norden.
            </p>
            <p>
              Her leier vi ut hytter med vedovn og badstue, leiligheter i byen i fellesferien og rorbuer til turister som kommer for nordlyset. Vi
              betaler med Vipps og Swish, og vi vil at dataene våre skal bli i Europa.
            </p>
            <p>Birchstay er bygget for akkurat det, med AI i bunnen fra første dag.</p>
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
              { icon: ShieldCheck, t: "Ærlig og trygt", d: "Ingen skjulte gebyrer. Data i EU. Klar tale om hva AI gjør." },
              { icon: Compass, t: "Nordisk i hjertet", d: "Bygget her, for her, med folk som selv leier ut." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-xl bg-white p-7 ring-1 ring-fjord-800/5">
                <Icon className="h-7 w-7 text-sol-500" aria-hidden />
                <h3 className="mt-5 font-display text-xl font-semibold text-fjord-900">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
      <section className="py-20 sm:py-28">
        <Container className="grid items-center gap-14 lg:grid-cols-2">
          <Photo name="team" className="aspect-[4/3]" />
          <div>
            <SectionHeading eyebrow="Teamet" title="Lite team, kort vei." text="Vi er en liten gjeng med bakgrunn fra utleie, reiseliv og programvare. Du snakker med de som lager produktet." />
            <div className="mt-8 flex gap-3">
              <Button href="/karriere" variant="secondary" arrow>Jobb hos oss</Button>
              <Button href="/kontakt" variant="ghost">Kontakt oss</Button>
            </div>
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
