import Link from "next/link";
import { ArrowRight, Check, Clock, Globe2, Languages, Leaf, ShieldCheck, Sparkles, Wallet } from "lucide-react";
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
      <section className="relative overflow-hidden">
        <div className="topo-lines pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-fjord-200/40 blur-3xl" aria-hidden />
        <Container className="relative grid items-center gap-14 pt-14 pb-24 lg:grid-cols-[0.95fr_1.05fr] lg:pt-20 lg:pb-32">
          <div className="animate-rise-in">
            <Link
              href="/ai"
              className="inline-flex items-center gap-2 rounded-full border border-nordlys/20 bg-white/70 py-1 pr-3 pl-1 text-sm text-fjord-900 shadow-sm backdrop-blur hover:border-nordlys/40"
            >
              <span className="rounded-full bg-nordlys px-2 py-0.5 text-xs font-semibold text-white">Nyhet</span>
              Møt Los, AI-assistenten for utleiere
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            <h1 className="mt-7 font-display text-5xl leading-[1.02] font-semibold tracking-tight text-balance text-fjord-900 sm:text-7xl">
              Utleie som går av seg selv.
              <span className="block text-fjord-500 italic">Nesten.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-pretty text-muted sm:text-xl">
              Fjordly samler Airbnb, Booking.com og Vrbo i én kalender, lar AI svare gjestene dine, og tar betalt med Vipps. Laget for hytter og
              leiligheter i Norden.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href="/registrer" size="lg" arrow>
                Prøv gratis i 30 dager
              </Button>
              <Button href="/demo" size="lg" variant="secondary">
                Se en demo
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {["Ingen kort nødvendig", "Oppsett samme dag", "Norsk support"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-fjord-500" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
          <ProductMock className="animate-rise-in pb-16 [animation-delay:150ms] sm:pb-20" />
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
              title="Du leier ut for å tjene penger, ikke for å sitte med telefonen."
              text="De fleste utleiere bruker timer hver uke på å svare på de samme spørsmålene, flytte bookinger mellom kalendere og koordinere vask. Fjordly tar den jobben."
            />
            <dl className="mt-10 grid gap-6 sm:grid-cols-2">
              {[
                { icon: Clock, t: "Færre timer på admin", d: "Automatiske meldinger, oppgaver og oppgjør." },
                { icon: Wallet, t: "Høyere inntekt", d: "Smartere priser og flere direktebookinger." },
                { icon: Languages, t: "Gjester fra hele verden", d: "Los svarer på gjestens språk, døgnet rundt." },
                { icon: ShieldCheck, t: "Trygt og lokalt", d: "Data i EU, nordiske betalinger og norsk support." },
              ].map(({ icon: Icon, t, d }) => (
                <div key={t} className="flex gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sol-100 text-sol-600">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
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
        <Container>
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <SectionHeading eyebrow="Plattformen" title="Alt du trenger for å drive utleie, i ett system." />
            <Button href="/funksjoner" variant="secondary" arrow>
              Se alle funksjoner
            </Button>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {core.map((f) => (
              <Link
                key={f.slug}
                href={`/funksjoner/${f.slug}`}
                className="group relative flex flex-col overflow-hidden rounded-3xl bg-white p-7 ring-1 ring-fjord-800/5 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-fjord-900/5"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-fjord-800 text-sol-300">
                  <FeatureIcon name={f.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-6 font-display text-2xl font-semibold text-fjord-900">{f.name}</h3>
                <p className="mt-2 leading-relaxed text-muted">{f.summary}</p>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-fjord-600">
                  Les mer <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* LOS AI */}
      <section className="relative overflow-hidden bg-fjord-950 py-24 text-white sm:py-32">
        <div className="pointer-events-none absolute inset-0 opacity-50" aria-hidden>
          <div className="absolute -top-20 left-1/4 h-96 w-[600px] -rotate-12 rounded-full bg-nordlys/30 blur-[100px]" />
          <div className="absolute top-20 right-0 h-80 w-[500px] rotate-12 rounded-full bg-fjord-400/40 blur-[100px]" />
        </div>
        <Container className="relative grid items-center gap-14 lg:grid-cols-2">
          <div>
            <Eyebrow className="text-sol-300">Los AI</Eyebrow>
            <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
              En los som kjenner farvannet ditt.
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-fjord-100">
              Los er AI-assistenten bygget inn i hele Fjordly. Den svarer gjester med fakta fra dine egne guider, foreslår priser og holder
              oversikt over driften. Du bestemmer hvor mye den gjør selv.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                "Svarer på over 30 språk, døgnet rundt",
                "Finner aldri på ting: sier fra når den ikke vet",
                "Data behandles i EU og brukes ikke til trening",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-fjord-50">
                  <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-sol-300" aria-hidden /> {t}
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
        <Container>
          <SectionHeading
            align="center"
            eyebrow="Laget for Norden"
            title="De store systemene er laget for Miami. Fjordly er laget for Hemsedal."
            text="Vi har bygget det du savner i amerikanske verktøy, fra Vipps til vinterferie."
          />
          <div className="mt-16 grid gap-5 lg:grid-cols-3">
            <div className="rounded-3xl bg-white p-8 ring-1 ring-fjord-800/5">
              <div className="flex items-center gap-3 text-xl">
                <Wordmark name="Vipps" color="#FF5B24" />
                <Wordmark name="MobilePay" color="#5A78FF" />
                <Wordmark name="Swish" color="#1E8A3C" />
              </div>
              <h3 className="mt-6 font-display text-2xl font-semibold text-fjord-900">Betaling gjestene kjenner</h3>
              <p className="mt-2 leading-relaxed text-muted">Vipps MobilePay og Swish for direktebookinger, depositum og tillegg, i tillegg til kort.</p>
            </div>
            <div className="rounded-3xl bg-white p-8 ring-1 ring-fjord-800/5">
              <div className="flex gap-2 text-2xl" aria-hidden>
                🇳🇴 🇸🇪 🇩🇰 🇫🇮 🇮🇸
              </div>
              <h3 className="mt-6 font-display text-2xl font-semibold text-fjord-900">Ditt språk, dine regler</h3>
              <p className="mt-2 leading-relaxed text-muted">
                Norsk, svensk, dansk og finsk. Helligdager, ferieuker, MVA og rapporter som passer skattemeldingen.
              </p>
            </div>
            <div className="rounded-3xl bg-white p-8 ring-1 ring-fjord-800/5">
              <div className="flex items-center gap-2 text-fjord-600">
                <Globe2 className="h-7 w-7" aria-hidden />
                <Leaf className="h-7 w-7" aria-hidden />
              </div>
              <h3 className="mt-6 font-display text-2xl font-semibold text-fjord-900">Data i EU</h3>
              <p className="mt-2 leading-relaxed text-muted">Alt lagres i EU, og vi følger GDPR. Gjestedata selges aldri og brukes aldri til AI-trening.</p>
            </div>
          </div>
        </Container>
      </section>

      {/* LØSNINGER */}
      <section className="bg-sand-100 py-24 sm:py-32">
        <Container>
          <SectionHeading eyebrow="Løsninger" title="Fra én hytte til hundre enheter." />
          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {solutions.map((s) => (
              <Link key={s.slug} href={`/losninger/${s.slug}`} className="group overflow-hidden rounded-3xl bg-white ring-1 ring-fjord-800/5">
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
              title="I gang før kaffen er kald."
              text="Start med kalenderlenker i dag, og gå over til full tilkobling når du vil. Vi flytter dataene dine gratis."
            />
            <Photo name="hostLaptop" className="mt-10 aspect-[16/10]" />
          </div>
          <ol className="space-y-5">
            {[
              { t: "Opprett konto", d: "Navn, e-post og antall enheter. Ingen kort." },
              { t: "Koble kanalene", d: "Lim inn iCal-lenker fra Airbnb, Booking.com og Vrbo, eller koble direkte med API." },
              { t: "Hent bookinger og gjester", d: "Fremtidige opphold dukker opp i kalenderen og innboksen med én gang." },
              { t: "Lær opp Los", d: "Last opp husregler og gjesteguide. Los foreslår svar fra første melding." },
              { t: "Len deg tilbake", d: "Meldinger, vask og betaling går av seg selv. Du følger med fra mobilen." },
            ].map((s, i) => (
              <li key={s.t} className="flex gap-6 rounded-3xl bg-white p-7 ring-1 ring-fjord-800/5">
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
            title="Spiller godt med verktøyene du har."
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
