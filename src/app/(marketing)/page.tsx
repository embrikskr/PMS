import clsx from "clsx";
import { LocalLink } from "@/components/marketing/LocalLink";
import { ArrowRight, Check } from "lucide-react";
import { Button, Container, Eyebrow, Photo, SectionHeading } from "@/components/marketing/ui";
import { ProductMock } from "@/components/marketing/ProductMock";
import { AiDemo } from "@/components/marketing/AiDemo";
import { ChannelStrip, BrandIcon } from "@/components/marketing/ChannelLogos";
import { FeatureIcon } from "@/components/marketing/FeatureIcon";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { features } from "@/lib/marketing/features";
import { solutions, posts, integrations } from "@/lib/marketing/content";
import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ path: "/", locale, title: getMarketingText(locale).meta.siteTitle, description: t.home.lead, absoluteTitle: true });
}

// Fargede ikonfliser i funksjonslisten.
const iconTints = ["bg-fjord-100 text-fjord-700", "bg-sol-100 text-sol-600", "bg-emerald-100 text-emerald-700", "bg-rose-100 text-rose-600", "bg-sky-100 text-sky-700", "bg-amber-100 text-amber-700"];

// Bilder å velge mellom i toppen. Test med /?bilde=2 eller /?bilde=3.
const heroPhotos = ["heroKitchen", "heroLiving", "heroPlant"] as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ bilde?: string }> }) {
  const { bilde } = await searchParams;
  const heroPhoto = heroPhotos[Math.min(Math.max(Number(bilde) || 1, 1), heroPhotos.length) - 1];
  const { locale, t } = await getI18n();
  const h = t.home;
  const core = features.filter((f) =>
    ["kanalstyring", "kalender", "innboks", "dynamisk-prising", "renhold-og-oppgaver", "betaling"].includes(f.slug),
  );
  return (
    <>
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-fjord-50">
        <div className="absolute inset-0 -z-20">
          <Photo name={heroPhoto} rounded={false} priority sizes="100vw" className="h-full w-full !bg-fjord-50" />
        </div>
        {/* Lyst slør: nesten hvitt bak teksten, bildet synlig mot høyre. */}
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(255,255,255,0.96)_0%,rgba(255,255,255,0.9)_38%,rgba(255,255,255,0.35)_68%,rgba(255,255,255,0.08)_100%)] max-lg:bg-white/85"
          aria-hidden
        />
        <Container className="pt-12 pb-32 sm:pt-16 sm:pb-36">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-sol-600">{h.eyebrow}</p>
            <h1 className="mt-5 font-display text-4xl leading-[1.04] font-semibold tracking-tight text-balance break-words hyphens-auto text-fjord-950 sm:text-6xl">
              {h.title}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-ink/75">{h.lead}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <LocalLink
                href="/registrer"
                className="inline-flex items-center gap-2 rounded-lg bg-sol-400 px-6 py-3.5 text-base font-semibold text-fjord-950 transition-colors hover:bg-sol-300"
              >
                {t.common.getStarted} <ArrowRight className="h-4 w-4" aria-hidden />
              </LocalLink>
              <LocalLink
                href="/demo"
                className="inline-flex items-center rounded-lg px-6 py-3.5 text-base font-medium text-fjord-900 bg-white ring-1 ring-fjord-900/15 transition-colors hover:ring-fjord-900/30"
              >
                {h.orDemo}
              </LocalLink>
            </div>
          </div>
          <div className="mt-10 pt-6">
            <p className="text-sm font-medium text-ink/80">{h.channels}</p>
            <ChannelStrip tiles className="mt-4 !justify-start" />
          </div>
        </Container>
      </section>

      {/* KLIKKBAR DEMO */}
      <section className="relative -mt-24 pb-8 sm:-mt-28">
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
                <LocalLink href={`/funksjoner/${f.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-start gap-5 py-7">
                  <span className={clsx("mt-0.5 flex h-11 w-11 items-center justify-center rounded-xl", iconTints[i % iconTints.length])}>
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
      <section className="relative overflow-hidden bg-fjord-100 py-24 text-ink sm:py-32">
        <Container className="relative grid items-center gap-14 lg:grid-cols-2">
          <div>
            <Eyebrow className="text-fjord-700">Los AI</Eyebrow>
            <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance text-fjord-950 sm:text-6xl">
              {h.losTitle}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-ink/75">
              {h.losText}
            </p>
            <ul className="mt-8 space-y-3">
              {h.losPoints.map((pt) => (
                <li key={pt} className="flex items-start gap-3 text-ink">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-fjord-700 text-white"><Check className="h-3.5 w-3.5" aria-hidden /></span> {pt}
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
              <LocalLink key={s.slug} href={`/losninger/${s.slug}`} className="group overflow-hidden rounded-lg bg-white ring-1 ring-fjord-800/5">
                <Photo name={s.photo} rounded={false} className="aspect-[4/3] transition duration-500 group-hover:scale-[1.03]" sizes="(min-width:1024px) 25vw, 50vw" />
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
