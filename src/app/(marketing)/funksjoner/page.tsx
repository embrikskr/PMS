import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, PageHero, Button, SectionHeading } from "@/components/marketing/ui";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { CtaBand } from "@/components/marketing/sections";
import { features, featureGroups } from "@/lib/marketing/features";

export const metadata: Metadata = {
  title: "Funksjoner",
  description: "Kanalstyring, felles innboks, AI, dynamisk prising, Vipps-betaling, renhold og eieroppgjør i ett utleiesystem.",
};

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Plattformen"
        title="Alt utleien din trenger. Ingenting den ikke trenger."
        text="Tolv moduler som henger sammen, slik at en booking på Airbnb automatisk blir til en velkomstmelding, en vaskeoppgave og en linje i eieroppgjøret."
      >
        <Button href="/registrer" size="lg" arrow>Prøv gratis</Button>
        <Button href="/demo" size="lg" variant="secondary">Bestill demo</Button>
      </PageHero>

      {(Object.keys(featureGroups) as (keyof typeof featureGroups)[]).map((g, gi) => (
        <section key={g} className={gi % 2 ? "bg-sand-100 py-20 sm:py-28" : "py-20 sm:py-28"}>
          <Container>
            <SectionHeading eyebrow={`0${gi + 1}`} title={featureGroups[g].name} text={featureGroups[g].text} />
            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              {features
                .filter((f) => f.group === g)
                .map((f) => (
                  <Link
                    key={f.slug}
                    href={`/funksjoner/${f.slug}`}
                    className="group flex gap-5 rounded-3xl bg-white p-7 ring-1 ring-fjord-800/5 transition hover:shadow-xl hover:shadow-fjord-900/5"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-fjord-800 text-sol-300">
                      <FeatureIcon name={f.icon} className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-fjord-900">{f.name}</h3>
                      <p className="mt-1 font-medium text-fjord-600">{f.tagline}</p>
                      <p className="mt-3 leading-relaxed text-muted">{f.summary}</p>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-fjord-700">
                        Les mer <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                      </span>
                    </div>
                  </Link>
                ))}
            </div>
          </Container>
        </section>
      ))}
      <CtaBand />
    </>
  );
}
