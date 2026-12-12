import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Button, Container, Eyebrow, Photo } from "@/components/marketing/ui";
import { ProductMock } from "@/components/marketing/ProductMock";
import { AiDemo } from "@/components/marketing/AiDemo";
import { BrandIcon, ChannelDot, Wordmark } from "@/components/marketing/ChannelLogos";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { BRAND } from "@/lib/brand";

const weekend: { day: string; time: string; title: string; detail: string; ch?: "airbnb" | "booking" | "vrbo" | "direct" }[] = [
  { day: "Fre", time: "16:02", title: "Ny booking fra Airbnb", detail: "Lena M. · Bjørkelia · 3 netter", ch: "airbnb" },
  { day: "Fre", time: "16:02", title: "Datoene stengt på Booking.com og Vrbo", detail: "Samme sekund. Ingen dobbeltbooking." },
  { day: "Fre", time: "21:47", title: "Gjesten spør om badstua, på tysk", detail: "Los svarer fra gjesteguiden din, på tysk." },
  { day: "Lør", time: "08:00", title: "Dørkoden sendes på SMS", detail: "Unik kode som bare virker under oppholdet." },
  { day: "Man", time: "11:00", title: "Utsjekk. Renholderen får oppgaven", detail: "Sjekkliste og adresse på mobilen, ingen app å laste ned." },
  { day: "Man", time: "13:20", title: "Hytta er klar for neste gjest", detail: "Bilder lastet opp, lite oppvaskmiddel notert." },
  { day: "Man", time: "13:21", title: "Oppgjøret er ført", detail: "Inntekt, gebyr og besøksbidrag, klart for regnskapet." },
];

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section>
        <Container className="pt-14 pb-14 sm:pt-20 lg:pt-24">
          <Eyebrow>Utleiesystem for hytter og leiligheter</Eyebrow>
          <h1 className="mt-6 font-display text-[3.1rem] leading-[0.95] font-semibold tracking-[-0.05em] text-fjord-900 sm:text-[5.5rem] lg:text-[6.6rem]">
            Hytta leies ut.
            <span className="block text-fjord-300">Telefonen kan ligge.</span>
          </h1>
          <div className="mt-10 grid gap-8 border-t border-fjord-900/10 pt-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <p className="max-w-xl text-lg leading-relaxed text-pretty text-muted">
              {BRAND.name} samler Airbnb, Booking.com og Vrbo i én kalender, svarer gjestene for deg og tar betalt med Vipps. Laget for
              utleiere med 1 til 15 enheter.
            </p>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <Button href="/registrer" size="lg" arrow>
                  Prøv gratis i 30 dager
                </Button>
                <Button href="/demo" size="lg" variant="secondary">
                  Book en demo
                </Button>
              </div>
              <p className="mt-3 text-sm text-muted">Ingen betalingskort. Ingen binding.</p>
            </div>
          </div>
        </Container>

        <div className="hairline-grid border-y border-fjord-900/10">
          <Container className="pt-14 pb-28 sm:pt-20">
            <ProductMock />
          </Container>
        </div>

        <Container className="flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
          <p className="shrink-0 font-mono text-[12px] tracking-[0.08em] text-fjord-400 uppercase">Synkroniserer med</p>
          <ul className="flex flex-wrap items-center gap-x-9 gap-y-4 text-fjord-900/55">
            {(["airbnb", "booking", "expedia", "google"] as const).map((k) => (
              <li key={k}>
                <BrandIcon name={k} mono className="h-6 w-6" />
              </li>
            ))}
            <li className="text-xl">
              <Wordmark name="Vrbo" color="currentColor" />
            </li>
            <li className="text-xl">
              <Wordmark name="Vipps" color="currentColor" />
            </li>
            <li className="text-xl">
              <Wordmark name="Swish" color="currentColor" />
            </li>
            <li>
              <BrandIcon name="stripe" mono className="h-6 w-6" />
            </li>
          </ul>
        </Container>
      </section>

      {/* EN HELG */}
      <section className="border-t border-fjord-900/10 py-24 sm:py-32">
        <Container className="grid gap-14 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>Slik fungerer det</Eyebrow>
            <h2 className="mt-4 font-display text-4xl leading-[1.0] font-semibold tracking-[-0.04em] text-balance text-fjord-900 sm:text-[3.5rem]">
              En helg i Bjørkelia. Du gjorde ingenting av dette.
            </h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
              Fra bookingen kommer inn til oppgjøret er ført. Du får beskjed når noe trenger deg, og ellers ikke.
            </p>
          </div>
          <ol className="border-t border-fjord-900/10">
            {weekend.map((e, i) => (
              <li key={i} className="grid grid-cols-[4.5rem_1fr] gap-4 border-b border-fjord-900/10 py-5 sm:grid-cols-[6rem_1fr_auto] sm:items-center">
                <p className="font-mono text-[13px] text-fjord-400">
                  {e.day} <span className="text-fjord-900">{e.time}</span>
                </p>
                <div>
                  <p className="font-medium tracking-[-0.01em] text-fjord-900">{e.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{e.detail}</p>
                </div>
                {e.ch && <ChannelDot channel={e.ch} className="hidden sm:inline-flex" />}
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* TRE HOVEDOMRÅDER */}
      <section className="border-t border-fjord-900/10 bg-sand-100 py-24 sm:py-32">
        <Container>
          <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
            <Eyebrow>Plattformen</Eyebrow>
            <h2 className="font-display text-4xl leading-[1.0] font-semibold tracking-[-0.04em] text-balance text-fjord-900 sm:text-[3.5rem]">
              Tre ting tar mest tid. Vi har bygget for akkurat dem.
            </h2>
          </div>

          <div className="mt-16 grid gap-px overflow-hidden rounded-lg bg-fjord-900/10 ring-1 ring-fjord-900/10 lg:grid-cols-3">
            {/* Gjester */}
            <article className="flex flex-col bg-sand-50 p-7 sm:p-9">
              <p className="font-mono text-[12px] text-fjord-400">01</p>
              <h3 className="mt-3 font-display text-2xl font-semibold tracking-[-0.03em] text-fjord-900">Gjestene</h3>
              <p className="mt-2 text-muted">Alle meldinger i én innboks. Los skriver svaret, du trykker send, eller lar den sende selv.</p>
              <div className="mt-8 flex-1 rounded-md bg-white p-4 text-sm ring-1 ring-fjord-900/[0.07]">
                <p className="font-mono text-[10px] text-fjord-400">J. WEBER · BOOKING.COM</p>
                <p className="mt-1.5 text-fjord-900">Kan vi sjekke inn tidligere på fredag?</p>
                <div className="mt-4 border-l-2 border-sol-400 pl-3">
                  <p className="flex items-center gap-1 font-mono text-[10px] text-sol-500">
                    <Sparkles className="h-3 w-3" aria-hidden /> LOS FORESLÅR
                  </p>
                  <p className="mt-1 text-fjord-900">Hei Jonas! Ja, hytta er klar fra kl. 13. Dørkoden kommer på SMS samme morgen.</p>
                </div>
              </div>
              <Link href="/funksjoner/innboks" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-fjord-900 hover:gap-2">
                Innboks og Los <ArrowRight className="h-4 w-4 transition-all" aria-hidden />
              </Link>
            </article>

            {/* Renhold */}
            <article className="flex flex-col bg-sand-50 p-7 sm:p-9">
              <p className="font-mono text-[12px] text-fjord-400">02</p>
              <h3 className="mt-3 font-display text-2xl font-semibold tracking-[-0.03em] text-fjord-900">Renholdet</h3>
              <p className="mt-2 text-muted">Oppgaven lages ved hver utsjekk. Renholderen får lenke på SMS, med sjekkliste og bilder.</p>
              <div className="mt-8 flex-1 rounded-md bg-white p-4 text-sm ring-1 ring-fjord-900/[0.07]">
                <div className="flex items-baseline justify-between">
                  <p className="font-medium text-fjord-900">Sjøbua, Lofoten</p>
                  <p className="font-mono text-[11px] text-fjord-400">MAN 11:00</p>
                </div>
                <ul className="mt-3 space-y-2">
                  {[
                    ["Skift sengetøy (4 senger)", true],
                    ["Tøm askeskuffen i ovnen", true],
                    ["Fyll på ved i kurven", true],
                    ["Ta bilde av stua", false],
                  ].map(([t, done]) => (
                    <li key={t as string} className="flex items-center gap-2.5">
                      <span
                        className={
                          done
                            ? "flex h-4 w-4 items-center justify-center rounded-sm bg-fjord-900 text-white"
                            : "h-4 w-4 rounded-sm ring-1 ring-fjord-900/25"
                        }
                      >
                        {done && <Check className="h-3 w-3" aria-hidden />}
                      </span>
                      <span className={done ? "text-muted line-through decoration-fjord-900/30" : "text-fjord-900"}>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link href="/funksjoner/renhold-og-oppgaver" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-fjord-900 hover:gap-2">
                Renhold og oppgaver <ArrowRight className="h-4 w-4 transition-all" aria-hidden />
              </Link>
            </article>

            {/* Penger */}
            <article className="flex flex-col bg-sand-50 p-7 sm:p-9">
              <p className="font-mono text-[12px] text-fjord-400">03</p>
              <h3 className="mt-3 font-display text-2xl font-semibold tracking-[-0.03em] text-fjord-900">Pengene</h3>
              <p className="mt-2 text-muted">Vipps og kort på direktebookinger. Besøksbidrag og moms regnes ut, og alt kan eksporteres til Fiken.</p>
              <div className="mt-8 flex-1 rounded-md bg-white p-4 font-mono text-[12px] ring-1 ring-fjord-900/[0.07]">
                {[
                  ["Leie, 3 netter", "6 450"],
                  ["Vask", "900"],
                  ["Besøksbidrag 3 %", "194"],
                  ["Airbnb-gebyr", "−967"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between py-1 text-fjord-500">
                    <span>{k}</span>
                    <span className="text-fjord-900">{v}</span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-fjord-900/10 pt-2.5 text-[13px] font-medium text-fjord-900">
                  <span>Til utbetaling</span>
                  <span>6 577 kr</span>
                </div>
              </div>
              <Link href="/funksjoner/betaling" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-fjord-900 hover:gap-2">
                Betaling og oppgjør <ArrowRight className="h-4 w-4 transition-all" aria-hidden />
              </Link>
            </article>
          </div>

          <div className="mt-10">
            <Button href="/funksjoner" variant="secondary" arrow>
              Se alle 12 funksjonene
            </Button>
          </div>
        </Container>
      </section>

      {/* LOS AI */}
      <section className="bg-fjord-950 py-24 text-white sm:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Eyebrow className="text-fjord-400">Los, assistenten</Eyebrow>
            <h2 className="mt-4 font-display text-4xl leading-[1.0] font-semibold tracking-[-0.04em] text-balance sm:text-[3.5rem]">
              Svarer på tysk klokka tre om natta. Spør deg når den er usikker.
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-fjord-300">
              Los leser gjesteguiden og husreglene dine, og skriver svar på gjestens språk. Du bestemmer om den sender selv eller venter på deg.
            </p>
            <ul className="mt-8 space-y-3 text-fjord-200">
              {["Sier fra når den ikke vet svaret", "Gjestedata brukes ikke til å trene modeller", "Inkludert i alle planer"].map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-sol-400" aria-hidden /> {t}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <Button href="/ai" variant="light" size="lg" arrow>
                Mer om Los
              </Button>
            </div>
          </div>
          <AiDemo />
        </Container>
      </section>

      {/* NORDEN */}
      <section className="py-24 sm:py-32">
        <Container className="grid gap-14 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <div>
            <Photo name="snowCabin" className="aspect-[4/5]" sizes="(min-width:1024px) 45vw, 100vw" />
            <p className="mt-3 font-mono text-[11px] text-fjord-400">Laget i Norge, for utleie i Norden.</p>
          </div>
          <div className="lg:pt-6">
            <Eyebrow>Laget for Norden</Eyebrow>
            <h2 className="mt-4 font-display text-4xl leading-[1.0] font-semibold tracking-[-0.04em] text-balance text-fjord-900 sm:text-[3.5rem]">
              Vinterferie, Vipps og vedovn.
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              De store systemene er laget for det amerikanske markedet. Her er det som mangler hos dem.
            </p>
            <dl className="mt-10 border-t border-fjord-900/10">
              {[
                ["Betaling", "Vipps, MobilePay og Swish på direktebookinger, depositum og tillegg."],
                ["ID-sjekk", "BankID for gjester når du vil vite hvem som kommer."],
                ["Avgifter", "Besøksbidrag og moms regnes ut per booking og kommune."],
                ["Kalender", "Vinterferie, påske og helligdager i fire land ligger inne."],
                ["Regnskap", "Eksport til Fiken og Tripletex, og eieroppgjør som PDF."],
                ["Personvern", "Data lagres i EU. Vi selger ikke data."],
              ].map(([k, v]) => (
                <div key={k} className="grid gap-1 border-b border-fjord-900/10 py-4 sm:grid-cols-[8rem_1fr] sm:gap-6">
                  <dt className="font-mono text-[12px] tracking-[0.06em] text-fjord-400 uppercase sm:pt-0.5">{k}</dt>
                  <dd className="text-fjord-900">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      {/* PRIS */}
      <section className="border-t border-fjord-900/10 bg-sand-100">
        <Container className="grid gap-12 py-24 sm:py-28 lg:grid-cols-[1fr_1fr] lg:items-end">
          <div>
            <Eyebrow>Pris</Eyebrow>
            <p className="mt-5 font-display text-[5.5rem] leading-none font-semibold tracking-[-0.06em] text-fjord-900 sm:text-[8rem]">
              149<span className="text-fjord-300"> kr</span>
            </p>
            <p className="mt-4 text-lg text-muted">per enhet i måneden, for 1–3 enheter. Alt er med, også Los.</p>
          </div>
          <div className="lg:pb-4">
            <p className="max-w-md text-lg leading-relaxed text-fjord-900">
              Har du flere enheter eller driver du for andre eiere? Da lager vi en pris som passer, uten oppstartsgebyr.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button href="/priser" arrow>
                Se priser
              </Button>
              <Button href="/kontakt" variant="secondary">
                Be om tilbud
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* PILOT */}
      <section className="relative isolate overflow-hidden">
        <Photo name="auroraCabin" rounded={false} className="absolute inset-0 -z-10" sizes="100vw" />
        <div className="absolute inset-0 -z-10 bg-fjord-950/70" aria-hidden />
        <Container className="py-28 sm:py-40">
          <div className="max-w-2xl text-white">
            <Eyebrow className="text-white/70">Pilotprogram · 25 plasser</Eyebrow>
            <h2 className="mt-4 font-display text-4xl leading-[1.0] font-semibold tracking-[-0.04em] text-balance sm:text-6xl">
              Bruk det gratis i seks måneder. Si hva som mangler.
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-fjord-200">
              Vi ser etter utleiere i Norge, Sverige og Danmark som vil teste {BRAND.name} og gi oss ærlige tilbakemeldinger.
            </p>
            <div className="mt-9">
              <Button href="/kunder" variant="light" size="lg" arrow>
                Søk om plass
              </Button>
            </div>
          </div>
        </Container>
      </section>

      <Faq />
      <CtaBand />
    </>
  );
}
