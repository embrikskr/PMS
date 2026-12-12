import Link from "next/link";
import { ArrowRight, Check, Clock, Languages, ShieldCheck, Wallet } from "lucide-react";
import { Button, Container, Eyebrow, Photo, SectionHeading } from "@/components/marketing/ui";
import { ProductMock } from "@/components/marketing/ProductMock";
import { AiDemo } from "@/components/marketing/AiDemo";
import { ChannelStrip, BrandIcon, Wordmark } from "@/components/marketing/ChannelLogos";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { features } from "@/lib/marketing/features";
import { solutions, posts } from "@/lib/marketing/content";

export default function Home() {
  const core = features.filter((f) =>
    ["kanalstyring", "kalender", "innboks", "dynamisk-prising", "renhold-og-oppgaver", "betaling"].includes(f.slug),
  );
  return (
    <>
      {/* HERO */}
      <section className="relative">
        <div className="topo-lines pointer-events-none absolute inset-0" aria-hidden />
        <Container className="relative grid items-end gap-12 pt-12 pb-16 lg:grid-cols-[1fr_0.85fr] lg:pt-16">
          <div className="pb-4">
            <p className="text-sm font-medium text-fjord-600">Utleiesystem for hytter og leiligheter i Norden</p>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] font-semibold tracking-tight text-balance text-fjord-900 sm:text-7xl">
              Hytta leies ut. Telefonen kan ligge.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-pretty text-muted sm:text-xl">
              Fjordly samler bookingene fra Airbnb, Booking.com og Vrbo i én kalender, svarer gjestene for deg og tar betalt med Vipps.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button href="/registrer" size="lg" arrow>
                Prøv gratis i 30 dager
              </Button>
              <Button href="/demo" size="lg" variant="ghost">
                eller book en demo
              </Button>
            </div>
            <p className="mt-6 text-sm text-muted">Du trenger ikke betalingskort for å prøve.</p>
          </div>
          <div className="relative">
            <Photo name="fjordCabins" priority className="aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5]" sizes="(min-width:1024px) 40vw, 100vw" />
            <p className="absolute bottom-3 left-3 rounded-md bg-black/40 px-2 py-1 text-[11px] text-white/90 backdrop-blur-sm">
              Utleiehytter ved fjorden
            </p>
          </div>
        </Container>
      </section>

      {/* PRODUKT */}
      <section className="relative bg-fjord-900 pt-20 pb-28 sm:pt-24">
        <Container className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:items-center">
          <div className="text-white">
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Hele sesongen på én skjerm.</h2>
            <p className="mt-4 leading-relaxed text-fjord-100">
              Alle enhetene i én tidslinje, med fargekode for hver kanal. Ser du et hull i februar, ser du det samtidig som prisforslaget.
            </p>
            <Link href="/funksjoner/kalender" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-sol-300 hover:underline">
              Om kalenderen <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <ProductMock className="pb-16 sm:pb-20" />
        </Container>
      </section>

      {/* KANALER */}
      <section className="border-y border-fjord-800/5 bg-white py-12">
        <Container>
          <p className="text-center text-sm font-medium text-muted">Koble til kanalene og betalingene gjestene dine allerede bruker</p>
          <ChannelStrip className="mt-8" />
        </Container>
      </section>

      {/* BILDEMOSAIKK + PROBLEM */}
      <section className="py-24 sm:py-32">
        <Container className="grid items-center gap-16 lg:grid-cols-2">
          <div className="grid grid-cols-6 grid-rows-6 gap-3 sm:gap-4" style={{ aspectRatio: "1 / 1" }}>
            <Photo name="stiltHouse" className="col-span-4 row-span-4" sizes="(min-width:1024px) 33vw, 66vw" />
            <Photo name="bedroom" className="col-span-2 row-span-3" sizes="20vw" />
            <Photo name="armchair" className="col-span-2 row-span-3" sizes="20vw" />
            <Photo name="snowCabin" className="col-span-3 row-span-2" sizes="30vw" />
            <Photo name="copenhagen" className="col-span-1 row-span-2" sizes="15vw" />
          </div>
          <div>
            <SectionHeading
              eyebrow="Hvorfor Fjordly"
              title="Mindre tid på meldinger og regneark."
              text="Mye av tiden går til de samme spørsmålene fra gjester, kalendere som skal holdes like og vask som skal avtales. Det meste av det kan gå automatisk."
            />
            <dl className="mt-10 grid gap-6 sm:grid-cols-2">
              {[
                { icon: Clock, t: "Færre timer på admin", d: "Automatiske meldinger, oppgaver og oppgjør." },
                { icon: Wallet, t: "Høyere inntekt", d: "Smartere priser og flere direktebookinger." },
                { icon: Languages, t: "Gjester fra hele verden", d: "Los svarer på gjestens språk, døgnet rundt." },
                { icon: ShieldCheck, t: "Trygt og lokalt", d: "Data i EU, nordiske betalinger og norsk support." },
              ].map(({ icon: Icon, t, d }) => (
                <div key={t} className="flex gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sol-500" aria-hidden />
                  <div>
                    <dt className="font-semibold text-fjord-900">{t}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-muted">{d}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      {/* FUNKSJONER */}
      <section className="bg-sand-100 py-24 sm:py-32">
        <Container className="grid gap-14 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionHeading eyebrow="Plattformen" title="Det du bruker hver dag." text="Seks av tolv moduler. Resten finner du under funksjoner." />
            <div className="mt-8">
              <Button href="/funksjoner" variant="secondary" arrow>
                Alle funksjoner
              </Button>
            </div>
          </div>
          <ul className="divide-y divide-fjord-800/10 border-y border-fjord-800/10">
            {core.map((f) => (
              <li key={f.slug}>
                <Link href={`/funksjoner/${f.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-start gap-5 py-7">
                  <FeatureIcon name={f.icon} className="mt-1.5 h-5 w-5 text-fjord-500" />
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-fjord-900">{f.name}</h3>
                    <p className="mt-1.5 max-w-xl leading-relaxed text-muted">{f.summary}</p>
                  </div>
                  <ArrowRight className="mt-2 h-5 w-5 text-fjord-300 transition group-hover:translate-x-1 group-hover:text-fjord-700" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* LOS AI */}
      <section className="relative overflow-hidden bg-fjord-950 py-24 text-white sm:py-32">
        <Container className="relative grid items-center gap-14 lg:grid-cols-2">
          <div>
            <Eyebrow className="text-sol-300">Los AI</Eyebrow>
            <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
              Svar til gjestene, på deres språk.
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-fjord-100">
              Los er assistenten i Fjordly. Den skriver svar basert på gjesteguiden og husreglene dine, og du velger om den skal sende selv
              eller vente på deg.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                "Skriver på gjestens språk, også midt på natta",
                "Sier fra når den ikke vet svaret",
                "Gjestedata brukes ikke til å trene modeller",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-fjord-50">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-sol-300" aria-hidden /> {t}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <Button href="/ai" variant="light" size="lg" arrow>
                Bli kjent med Los
              </Button>
            </div>
          </div>
          <AiDemo />
        </Container>
      </section>

      {/* NORDISK */}
      <section className="py-24 sm:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-2">
          <Photo name="snowCabin" className="aspect-[4/5] lg:order-2" />
          <div>
            <SectionHeading
              eyebrow="Laget for Norden"
              title="Vinterferie, Vipps og vedovn."
              text="De store utleiesystemene er laget for det amerikanske markedet. Fjordly er laget for hvordan vi leier ut her."
            />
            <dl className="mt-10 space-y-7">
              <div>
                <dt className="flex flex-wrap items-center gap-x-3 font-semibold text-fjord-900">
                  Nordiske betalinger
                  <span className="text-sm">
                    <Wordmark name="Vipps" color="#FF5B24" /> · <Wordmark name="MobilePay" color="#5A78FF" /> · <Wordmark name="Swish" color="#1E8A3C" />
                  </span>
                </dt>
                <dd className="mt-1 leading-relaxed text-muted">For direktebookinger, depositum og tillegg som sengetøy og ved.</dd>
              </div>
              <div>
                <dt className="font-semibold text-fjord-900">Norsk, svensk, dansk og finsk</dt>
                <dd className="mt-1 leading-relaxed text-muted">Helligdager og ferieuker ligger inne, og rapportene passer skattemeldingen.</dd>
              </div>
              <div>
                <dt className="font-semibold text-fjord-900">Data i EU</dt>
                <dd className="mt-1 leading-relaxed text-muted">Alt lagres i EU. Vi selger ikke data, og gjestedata brukes ikke til AI-trening.</dd>
              </div>
            </dl>
          </div>
        </Container>
      </section>

      {/* LØSNINGER */}
      <section className="bg-sand-100 py-24 sm:py-32">
        <Container>
          <SectionHeading eyebrow="Hvem bruker Fjordly" title="Fra én hytte til hundre enheter." />
          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {solutions.map((s) => (
              <Link key={s.slug} href={`/losninger/${s.slug}`} className="group overflow-hidden rounded-xl bg-white ring-1 ring-fjord-800/5">
                <Photo name={s.photo} rounded={false} className="aspect-[4/3] transition duration-500 group-hover:scale-[1.03]" sizes="(min-width:1024px) 25vw, 50vw" />
                <div className="p-6">
                  <h3 className="font-display text-xl font-semibold text-fjord-900">{s.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{s.short}</p>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* SLIK KOMMER DU I GANG */}
      <section className="py-24 sm:py-32">
        <Container className="grid gap-16 lg:grid-cols-[1fr_1fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionHeading
              eyebrow="Kom i gang"
              title="Slik kommer du i gang."
              text="Start med kalenderlenker i dag, og gå over til full tilkobling når du vil. Vi flytter dataene dine gratis."
            />
            <Photo name="hostLaptop" className="mt-10 aspect-[16/10]" />
          </div>
          <ol className="space-y-5">
            {[
              { t: "Opprett konto", d: "Du trenger bare navn, e-post og antall enheter." },
              { t: "Koble kanalene", d: "Lim inn iCal-lenker fra Airbnb, Booking.com og Vrbo, eller koble direkte med API." },
              { t: "Hent bookinger og gjester", d: "Fremtidige opphold dukker opp i kalenderen og innboksen med én gang." },
              { t: "Lær opp Los", d: "Last opp husregler og gjesteguide. Los foreslår svar fra første melding." },
              { t: "Len deg tilbake", d: "Meldinger, vask og betaling går av seg selv. Du følger med fra mobilen." },
            ].map((s, i) => (
              <li key={s.t} className="flex gap-6 rounded-xl bg-white p-7 ring-1 ring-fjord-800/5">
                <span className="font-display text-4xl font-semibold text-sol-400">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="text-lg font-semibold text-fjord-900">{s.t}</h3>
                  <p className="mt-1 leading-relaxed text-muted">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* BILDE-BÅND MED SITAT (pilotprogram) */}
      <section className="relative isolate overflow-hidden">
        <Photo name="auroraCabin" rounded={false} className="absolute inset-0 -z-10" sizes="100vw" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-fjord-950/90 via-fjord-950/70 to-fjord-950/20" aria-hidden />
        <Container className="py-28 sm:py-36">
          <div className="max-w-2xl text-white">
            <Eyebrow className="text-sol-300">Pilotprogram</Eyebrow>
            <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Bli en av de første, og form Fjordly sammen med oss.
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-fjord-100">
              Vi ser etter 25 utleiere i Norge, Sverige og Danmark som vil teste Fjordly gratis i seks måneder, mot ærlige tilbakemeldinger.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href="/kunder" variant="light" size="lg" arrow>
                Søk om plass
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* INTEGRASJONER */}
      <section className="py-24 sm:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <SectionHeading
            eyebrow="Integrasjoner"
            title="Koblinger til det du allerede bruker."
            text="Kanaler, betaling, regnskap, smartlåser og automatisering. Og et åpent API for alt annet."
          />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {(["airbnb", "booking", "expedia", "google", "tripadvisor", "stripe", "klarna", "whatsapp", "gmail", "zapier", "xero", "googlecalendar"] as const).map((k) => (
              <div key={k} className="flex aspect-square items-center justify-center rounded-2xl bg-white ring-1 ring-fjord-800/5">
                <BrandIcon name={k} className="h-9 w-9" />
              </div>
            ))}
          </div>
        </Container>
        <Container className="mt-10">
          <Button href="/integrasjoner" variant="secondary" arrow>
            Se alle integrasjoner
          </Button>
        </Container>
      </section>

      {/* BLOGG */}
      <section className="bg-sand-100 py-24 sm:py-32">
        <Container>
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
            <SectionHeading eyebrow="Fra bloggen" title="Lær mer om utleie." />
            <Button href="/blogg" variant="secondary" arrow>
              Alle artikler
            </Button>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {posts.slice(0, 3).map((p) => (
              <Link key={p.slug} href={`/blogg/${p.slug}`} className="group">
                <Photo name={p.photo} className="aspect-[16/10]" sizes="(min-width:768px) 33vw, 100vw" />
                <p className="mt-5 text-xs font-semibold tracking-wide text-fjord-500 uppercase">{p.category}</p>
                <h3 className="mt-2 font-display text-xl font-semibold text-fjord-900 group-hover:underline">{p.title}</h3>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <Faq />
      <CtaBand />
    </>
  );
}
