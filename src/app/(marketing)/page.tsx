import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button, Container, Eyebrow, Photo, SectionHeading } from "@/components/marketing/ui";
import { ProductMock } from "@/components/marketing/ProductMock";
import { AiDemo } from "@/components/marketing/AiDemo";
import { ChannelStrip, BrandIcon, Wordmark } from "@/components/marketing/ChannelLogos";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { features } from "@/lib/marketing/features";
import { solutions, posts } from "@/lib/marketing/content";
import { getI18n } from "@/i18n/server";

export default async function Home() {
  const { locale, t } = await getI18n();
  const h = t.home;
  const core = features.filter((f) =>
    ["kanalstyring", "kalender", "innboks", "dynamisk-prising", "renhold-og-oppgaver", "betaling"].includes(f.slug),
  );
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <Container className="relative grid items-center gap-14 pt-12 pb-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:pt-16 lg:pb-12">
          <div>
            <p className="text-sm font-medium text-fjord-600">{h.eyebrow}</p>
            <h1 className="mt-5 font-display text-4xl leading-[1.04] font-semibold tracking-tight text-balance break-words hyphens-auto text-fjord-900 sm:text-6xl">
              {h.title}
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-pretty text-muted sm:text-xl">
              {h.lead}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button href="/registrer" size="lg" arrow>
                {t.common.getStarted}
              </Button>
              <Button href="/demo" size="lg" variant="ghost">
                {h.orDemo}
              </Button>
            </div>
          </div>
          <div className="relative pb-16 sm:pb-24">
            <ProductMock />
          </div>
        </Container>
      </section>

      {/* KANALER */}
      <section className="border-y border-fjord-800/5 bg-white py-12">
        <Container>
          <p className="text-center text-sm font-medium text-muted">{h.channels}</p>
          <ChannelStrip className="mt-8" />
        </Container>
      </section>

      {/* BILDEMOSAIKK + PROBLEM */}
      <section className="py-24 sm:py-32">
        <Container className="grid items-center gap-16 lg:grid-cols-2">
          <div className="grid grid-cols-6 grid-rows-6 gap-3 sm:gap-4" style={{ aspectRatio: "1 / 1" }}>
            <Photo name="copenhagen" className="col-span-4 row-span-4" sizes="(min-width:1024px) 33vw, 66vw" />
            <Photo name="bedroom" className="col-span-2 row-span-3" sizes="20vw" />
            <Photo name="armchair" className="col-span-2 row-span-3" sizes="20vw" />
            <Photo name="modernLiving" className="col-span-3 row-span-2" sizes="30vw" />
            <Photo name="snowCabin" className="col-span-1 row-span-2" sizes="15vw" />
          </div>
          <div>
            <SectionHeading
              eyebrow={h.whyEyebrow}
              title={h.whyTitle}
              text={h.whyText}
            />
            <dl className="mt-10 grid gap-x-8 sm:grid-cols-2">
              {h.why.map(({ t: title, d }) => (
                <div key={title} className="border-t border-fjord-800/10 py-5">
                  <dt className="font-semibold text-fjord-900">{title}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted">{d}</dd>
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
            <SectionHeading eyebrow={h.platformEyebrow} title={h.platformTitle} text={h.platformText} />
            <div className="mt-8">
              <Button href="/funksjoner" variant="secondary" arrow>
                {t.common.allFeatures}
              </Button>
            </div>
          </div>
          <ul className="divide-y divide-fjord-800/10 border-y border-fjord-800/10">
            {core.map((f) => (
              <li key={f.slug}>
                <Link href={`/funksjoner/${f.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-start gap-5 py-7">
                  <FeatureIcon name={f.icon} className="mt-1.5 h-5 w-5 text-fjord-500" />
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-fjord-900">{t.features[f.slug]?.name ?? f.name}</h3>
                    <p className="mt-1.5 max-w-xl leading-relaxed text-muted">{t.features[f.slug]?.summary ?? f.summary}</p>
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
              {h.losTitle}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-fjord-100">
              {h.losText}
            </p>
            <ul className="mt-8 space-y-3">
              {h.losPoints.map((pt) => (
                <li key={pt} className="flex items-start gap-3 text-fjord-50">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-sol-300" aria-hidden /> {pt}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <Button href="/ai" variant="light" size="lg" arrow>
                {h.losCta}
              </Button>
            </div>
          </div>
          <AiDemo />
        </Container>
      </section>

      {/* NORDISK */}
      <section className="py-24 sm:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-2">
          <Photo name="harbourHouses" className="aspect-[4/5] lg:order-2" />
          <div>
            <SectionHeading
              eyebrow={h.nordicEyebrow}
              title={h.nordicTitle}
              text={h.nordicText}
            />
            <dl className="mt-10 space-y-7">
              <div>
                <dt className="flex flex-wrap items-center gap-x-3 font-semibold text-fjord-900">
                  {h.nordicPayments}
                  <span className="text-sm">
                    <Wordmark name="Vipps" color="#FF5B24" /> · <Wordmark name="MobilePay" color="#5A78FF" /> · <Wordmark name="Swish" color="#1E8A3C" />
                  </span>
                </dt>
                <dd className="mt-1 leading-relaxed text-muted">{h.nordicPaymentsText}</dd>
              </div>
              <div>
                <dt className="font-semibold text-fjord-900">{h.nordicLangs}</dt>
                <dd className="mt-1 leading-relaxed text-muted">{h.nordicLangsText}</dd>
              </div>
              <div>
                <dt className="font-semibold text-fjord-900">{h.nordicEu}</dt>
                <dd className="mt-1 leading-relaxed text-muted">{h.nordicEuText}</dd>
              </div>
            </dl>
          </div>
        </Container>
      </section>

      {/* LØSNINGER */}
      <section className="bg-sand-100 py-24 sm:py-32">
        <Container>
          <SectionHeading eyebrow={h.whoEyebrow} title={h.whoTitle} />
          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {solutions.map((s) => (
              <Link key={s.slug} href={`/losninger/${s.slug}`} className="group overflow-hidden rounded-lg bg-white ring-1 ring-fjord-800/5">
                <Photo name={s.photo} rounded={false} className="aspect-[4/3] transition duration-500 group-hover:scale-[1.03]" sizes="(min-width:1024px) 25vw, 50vw" />
                <div className="p-6">
                  <h3 className="font-display text-xl font-semibold text-fjord-900">{t.solutions[s.slug]?.name ?? s.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{t.solutions[s.slug]?.short ?? s.short}</p>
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
              eyebrow={h.startEyebrow}
              title={h.startTitle}
              text={h.startText}
            />
            <Photo name="hostLaptop" className="mt-10 aspect-[16/10]" />
          </div>
          <ol className="space-y-5">
            {h.steps.map((s, i) => (
              <li key={s.t} className="flex gap-6 rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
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
        <Photo name="harbourHouses" rounded={false} className="absolute inset-0 -z-10" sizes="100vw" />
        <div className="absolute inset-0 -z-10 bg-fjord-950/70" aria-hidden />
        <Container className="py-28 sm:py-36">
          <div className="max-w-2xl text-white">
            <Eyebrow className="text-sol-300">{h.pilotEyebrow}</Eyebrow>
            <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              {h.pilotTitle}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-fjord-100">
              {h.pilotText}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href="/kunder" variant="light" size="lg" arrow>
                {h.pilotCta}
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* INTEGRASJONER */}
      <section className="py-24 sm:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <SectionHeading
            eyebrow={h.intEyebrow}
            title={h.intTitle}
            text={h.intText}
          />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {(["airbnb", "booking", "expedia", "google", "tripadvisor", "stripe", "klarna", "whatsapp", "gmail", "zapier", "xero", "googlecalendar"] as const).map((k) => (
              <div key={k} className="flex aspect-square items-center justify-center rounded-lg bg-white ring-1 ring-fjord-800/5">
                <BrandIcon name={k} className="h-9 w-9" />
              </div>
            ))}
          </div>
        </Container>
        <Container className="mt-10">
          <Button href="/integrasjoner" variant="secondary" arrow>
            {h.intCta}
          </Button>
        </Container>
      </section>

      {/* BLOGG (artiklene finnes bare på norsk) */}
      {locale === "nb" && (
      <section className="bg-sand-100 py-24 sm:py-32">
        <Container>
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
            <SectionHeading eyebrow={h.blogEyebrow} title={h.blogTitle} />
            <Button href="/blogg" variant="secondary" arrow>
              {h.blogCta}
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
      )}

      <Faq />
      <CtaBand />
    </>
  );
}
