import type { Metadata } from "next";
import { Bot, BrainCircuit, Eye, FileText, Gauge, Languages, Lock, MessageSquareReply, Sparkles, TrendingUp } from "lucide-react";
import { Button, Container, Eyebrow, Photo, SectionHeading } from "@/components/marketing/ui";
import { AiDemo } from "@/components/marketing/AiDemo";
import { CtaBand, Faq } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "Los – AI for utleiere",
  description: "Los svarer gjester, foreslår priser, skriver annonser og holder oversikt over driften. AI bygget inn i hele Birchstay.",
};

const levels = [
  { icon: Eye, name: "Forslag", text: "Los skriver utkast. Du leser, justerer og sender. Perfekt for å bli trygg.", tag: "Standard" },
  { icon: MessageSquareReply, name: "Halvautomatisk", text: "Enkle spørsmål om wifi, parkering og innsjekk besvares selv. Resten venter på deg.", tag: "Mest populær" },
  { icon: Bot, name: "Autopilot", text: "Los svarer på alt den har fakta om, også om natta. Klager og refusjoner går alltid til deg.", tag: "For erfarne" },
];

const skills = [
  { icon: MessageSquareReply, t: "Gjestesvar", d: "Svar med fakta fra dine egne guider, på gjestens språk." },
  { icon: TrendingUp, t: "Prisforslag", d: "Forslag per natt basert på sesong, arrangementer og konkurrenter." },
  { icon: FileText, t: "Annonsetekster", d: "Skriv én beskrivelse, få versjoner tilpasset Airbnb, Booking.com og egen side." },
  { icon: Gauge, t: "Driftsoversikt", d: "Spør i vanlig språk: «Hva tjente vi i juli?» eller «Hvem vasker fredag?»" },
  { icon: Languages, t: "Oversettelse", d: "Meldinger, gjesteguider og husregler på over 30 språk." },
  { icon: BrainCircuit, t: "Anmeldelser", d: "Forslag til svar på anmeldelser, og oppsummering av hva gjestene liker og ikke liker." },
];

export default function AiPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-fjord-950 text-white">
        <Photo name="auroraCabin" rounded={false} priority sizes="100vw" className="!absolute inset-0 opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-r from-fjord-950 via-fjord-950/85 to-fjord-950/40" aria-hidden />
        <Container className="relative grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-2">
          <div>
            <Eyebrow className="text-sol-300">Los AI</Eyebrow>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] font-semibold tracking-tight text-balance sm:text-7xl">
              Los svarer gjestene mens du sover.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-fjord-100">
              Los er assistenten i Birchstay. Den leser husreglene og gjesteguiden din, svarer på det den vet, og spør deg om resten. Den
              hjelper også med priser og annonsetekster.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href="/registrer" variant="light" size="lg" arrow>Prøv Los gratis</Button>
              <Button href="/demo" size="lg" variant="secondary" className="!border-white/20 !bg-white/5 !text-white">Se demo</Button>
            </div>
          </div>
          <AiDemo />
        </Container>
      </section>

      <section className="py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow="Hva Los kan" title="Det Los hjelper med i dag" />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {skills.map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-xl bg-white p-8 ring-1 ring-fjord-800/5">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-nordlys/10 text-nordlys">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-6 font-display text-2xl font-semibold text-fjord-900">{t}</h3>
                <p className="mt-2 leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-sand-100 py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow="Du har kontrollen" title="Velg hvor mye Los skal gjøre selv." text="Start forsiktig, og skru opp når du ser at svarene sitter. Du kan velge nivå per enhet og per type melding." />
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {levels.map(({ icon: Icon, name, text, tag }, i) => (
              <div key={name} className={i === 1 ? "rounded-xl bg-fjord-800 p-8 text-white" : "rounded-xl bg-white p-8 ring-1 ring-fjord-800/5"}>
                <div className="flex items-center justify-between">
                  <Icon className={i === 1 ? "h-7 w-7 text-sol-300" : "h-7 w-7 text-fjord-600"} aria-hidden />
                  <span className={i === 1 ? "rounded-full bg-sol-400 px-3 py-1 text-xs font-semibold text-fjord-950" : "rounded-full bg-sand-100 px-3 py-1 text-xs font-semibold text-fjord-700"}>{tag}</span>
                </div>
                <h3 className="mt-8 font-display text-2xl font-semibold">{name}</h3>
                <p className={i === 1 ? "mt-2 leading-relaxed text-fjord-100" : "mt-2 leading-relaxed text-muted"}>{text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20 sm:py-28">
        <Container className="grid items-center gap-14 lg:grid-cols-2">
          <Photo name="fireplace" className="aspect-[4/3]" />
          <div>
            <SectionHeading eyebrow="Trygg bruk av AI" title="Los gjetter ikke." />
            <ul className="mt-8 space-y-5">
              {[
                { icon: FileText, t: "Svarer bare fra dine fakta", d: "Los bruker gjesteguide, husregler og tidligere svar. Finnes ikke svaret, spør den deg." },
                { icon: Lock, t: "Data i EU, aldri til trening", d: "Gjestedata behandles i EU og brukes ikke til å trene AI-modeller." },
                { icon: Sparkles, t: "Alt merkes og logges", d: "Du ser hvilke svar Los har sendt, og hvorfor. Du kan alltid ta over samtalen." },
              ].map(({ icon: Icon, t, d }) => (
                <li key={t} className="flex gap-4">
                  <Icon className="mt-1 h-6 w-6 shrink-0 text-nordlys" aria-hidden />
                  <div>
                    <p className="text-lg font-semibold text-fjord-900">{t}</p>
                    <p className="mt-1 leading-relaxed text-muted">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <Faq
        title="Spørsmål om Los"
        items={[
          { q: "Koster Los ekstra?", a: "Los er inkludert i Proff- og Byrå-pakkene. I Start-pakken får du AI-forslag til meldinger." },
          { q: "Hvilken AI-modell bruker dere?", a: "Vi bruker ledende språkmodeller med databehandling i EU, og bytter til den som gir best og tryggest svar. Leverandører er listet i personvernerklæringen." },
          { q: "Kan Los sende meldinger på Airbnb?", a: "Ja, når Airbnb er koblet med API. Med iCal-tilkobling kan Los skrive forslag som du limer inn." },
          { q: "Hva hvis Los svarer feil?", a: "Du kan rette svaret, og Los lærer av rettelsen. I autopilot sendes usikre svar alltid til deg først." },
        ]}
      />
      <CtaBand title="Prøv Los på dine egne gjester." />
    </>
  );
}
