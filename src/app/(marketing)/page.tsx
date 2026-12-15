import { joinHref } from "@/lib/features";
import clsx from "clsx";
import { LocalLink } from "@/components/marketing/LocalLink";
import { ArrowRight, Check } from "lucide-react";
import { Button, Container, Eyebrow, Photo, SectionHeading } from "@/components/marketing/ui";
import { ProductMock } from "@/components/marketing/ProductMock";
import { AiDemo } from "@/components/marketing/AiDemo";
import { BrandIcon, PlatformMarquee } from "@/components/marketing/ChannelLogos";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { features } from "@/lib/marketing/features";
import { mainSolutions as solutions, posts, integrations } from "@/lib/marketing/content";
import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ path: "/", locale, title: getMarketingText(locale).meta.siteTitle, description: t.home.lead, absoluteTitle: true });
}

// Fargede ikonfliser i funksjonslisten.
const iconTints = ["bg-fjord-100 text-fjord-700"];

// Bilder å velge mellom i toppen. Test med /?bilde=2 eller /?bilde=3.
const heroPhotos = ["heroKitchen", "heroLiving", "heroPlant"] as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ bilde?: string }> }) {
  const { bilde } = await searchParams;
  const heroPhoto = heroPhotos[Math.min(Math.max(Number(bilde) || 1, 1), heroPhotos.length) - 1];
  const { locale, t } = await getI18n();
  const h = t.home;
  const core = features.filter((f) =>
    ["kanalstyring", "innboks", "dynamisk-prising", "direktebooking", "betaling", "renhold-og-oppgaver"].includes(f.slug),
  );
  return (
    <>
      {/* HERO: stort interiørbilde med mørk toning, hvit tekst og nøkkeltall */}
      <section className="relative isolate flex min-h-[min(92vh,880px)] flex-col justify-end overflow-hidden bg-fjord-900 text-white">
        <div className="absolute inset-0 -z-20">
          <Photo name={heroPhoto} rounded={false} priority sizes="100vw" className="h-full w-full !bg-fjord-800" />
        </div>
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(14,14,13,0.72)_0%,rgba(14,14,13,0.45)_55%,rgba(14,14,13,0.2)_100%),linear-gradient(0deg,rgba(14,14,13,0.55)_0%,rgba(14,14,13,0)_45%)]"
          aria-hidden
        />
        <Container className="pt-32 pb-10 sm:pb-14">
          <h1 className="font-display max-w-4xl text-5xl leading-[0.98] font-semibold text-balance break-words hyphens-auto sm:text-7xl lg:text-[5.5rem]">
            {h.title}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-white/80">{h.lead}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <LocalLink
              href={joinHref}
              className="group inline-flex items-center gap-3 rounded-sm bg-white px-6 py-3.5 text-base font-semibold text-fjord-950 transition-colors hover:bg-fjord-100"
            >
              {t.common.getStarted} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
            </LocalLink>
            <LocalLink
              href="/demo"
              className="inline-flex items-center rounded-sm px-6 py-3.5 text-base font-medium text-white ring-1 ring-white/50 transition-colors hover:bg-white/10"
            >
              {h.orDemo}
            </LocalLink>
          </div>
          <dl className="mt-14 grid max-w-3xl grid-cols-2 border border-white/20 bg-fjord-950/35 backdrop-blur-sm sm:grid-cols-4">
            {h.heroStats.map((st, i) => (
              <div key={st.l} className={clsx("px-5 py-4", i > 0 && "sm:border-l sm:border-white/20", i % 2 === 1 && "max-sm:border-l max-sm:border-white/20", i > 1 && "max-sm:border-t max-sm:border-white/20")}>
                <dt className="font-display text-3xl font-semibold">{st.v}</dt>
                <dd className="mt-1 text-sm leading-snug text-white/75">{st.l}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* PLATTFORMER: rullende logorekke */}
      <section className="border-b border-fjord-900/10 bg-white py-12" aria-label={h.channels}>
        <p className="text-center text-sm font-medium text-muted">{h.channels}</p>
        <PlatformMarquee className="mt-8" />
      </section>

      {/* KLIKKBAR DEMO */}
      <section className="bg-sand-100 py-16 sm:py-20">
        <Container>
          <ProductMock withGuide />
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
            <Photo name="sunnyBed" className="col-span-1 row-span-2" sizes="15vw" />
          </div>
          <div>
            <SectionHeading
              eyebrow={h.whyEyebrow}
              title={h.whyTitle}
              text={h.whyText}
            />
            <dl className="mt-10 grid gap-x-8 sm:grid-cols-2">
              {h.why.map(({ t: title, d }) => (
                <div key={title} className="border-t-2 border-sol-300 py-5">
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
            {core.map((f, i) => (
              <li key={f.slug}>
                <LocalLink href={`/funksjoner/${f.slug}`} className="group -mx-4 grid grid-cols-[auto_1fr_auto] items-start gap-5 rounded-xl px-4 py-7 transition-colors duration-200 hover:bg-white/70">
                  <span className={clsx("mt-0.5 flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110", iconTints[i % iconTints.length])}>
                    <FeatureIcon name={f.icon} className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-fjord-900">{t.features[f.slug]?.name ?? f.name}</h3>
                    <p className="mt-1.5 max-w-xl leading-relaxed text-muted">{t.features[f.slug]?.summary ?? f.summary}</p>
                  </div>
                  <ArrowRight className="mt-2 h-5 w-5 text-fjord-300 transition group-hover:translate-x-1 group-hover:text-fjord-700" aria-hidden />
                </LocalLink>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* LOS AI */}
      <section className="relative overflow-hidden bg-tint py-24 text-ink sm:py-32">
        <Container className="relative grid items-center gap-14 lg:grid-cols-2">
          <div>
            <Eyebrow>Polaris AI</Eyebrow>
            <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance text-fjord-950 sm:text-6xl">
              {h.losTitle}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-ink/75">
              {h.losText}
            </p>
            <ul className="mt-8 space-y-3">
              {h.losPoints.map((pt) => (
                <li key={pt} className="flex items-start gap-3 text-ink">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-fjord-700" aria-hidden /> {pt}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <Button href="/ai" size="lg" arrow>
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
          <Photo name="cityView" className="aspect-[4/5] lg:order-2" />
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
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {solutions.map((s) => (
              <LocalLink key={s.slug} href={`/losninger/${s.slug}`} className="group overflow-hidden rounded-lg bg-white ring-1 ring-fjord-800/5">
                <Photo name={s.photo} rounded={false} className="aspect-[16/9] transition duration-500 group-hover:scale-[1.03]" sizes="(min-width:768px) 50vw, 100vw" />
                <div className="p-6">
                  <h3 className="font-display text-xl font-semibold text-fjord-900">{t.solutions[s.slug]?.name ?? s.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{t.solutions[s.slug]?.short ?? s.short}</p>
                </div>
              </LocalLink>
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

      {/* INTEGRASJONER */}
      <section className="py-24 sm:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <SectionHeading
            eyebrow={h.intEyebrow}
            title={h.intTitle}
            text={h.intText}
          />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {/* Bare integrasjoner som virker i dag. */}
            {integrations.filter((i) => i.status === "Tilgjengelig").map((i) => (
              <div key={i.name} className="flex aspect-square items-center justify-center rounded-lg bg-white ring-1 ring-fjord-800/5" title={i.name}>
                {i.icon ? <BrandIcon name={i.icon} className="h-9 w-9" /> : <span className="text-sm font-bold" style={{ color: i.color }}>{i.name}</span>}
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
              <LocalLink key={p.slug} href={`/blogg/${p.slug}`} className="group">
                <Photo name={p.photo} className="aspect-[16/10]" sizes="(min-width:768px) 33vw, 100vw" />
                <p className="mt-5 text-xs font-semibold tracking-wide text-fjord-500 uppercase">{p.category}</p>
                <h3 className="mt-2 font-display text-xl font-semibold text-fjord-900 group-hover:underline">{p.title}</h3>
              </LocalLink>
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
