import { joinHref } from "@/lib/features";
import type { Metadata } from "next";
import { BrainCircuit, Eye, FileText, Gauge, Languages, Lock, MessageSquareReply, Sparkles, TrendingUp } from "lucide-react";
import { Button, Container, Eyebrow, Photo, SectionHeading } from "@/components/marketing/ui";
import { AiDemo } from "@/components/marketing/AiDemo";
import { CtaBand, Faq } from "@/components/marketing/sections";
import { getI18n } from "@/i18n/server";
import { getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.ai;
  return pageMetadata({ path: "/ai", locale, title: p.metaTitle, description: p.metaDescription });
}

// Ikonene følger rekkefølgen på tekstene i src/lib/marketing/i18n/<språk>.ts.
const levelIcons = [Eye, MessageSquareReply];
const skillIcons = [MessageSquareReply, TrendingUp, FileText, Gauge, Languages, BrainCircuit];
const safeIcons = [FileText, Lock, Sparkles];

export default async function AiPage() {
  const { locale, t } = await getI18n();
  const p = getMarketingText(locale).pages.ai;
  return (
    <>
      <section className="relative overflow-hidden bg-fjord-950 text-white">
        <Photo name="auroraCabin" rounded={false} priority sizes="100vw" className="!absolute inset-0 opacity-45" />
        <div className="absolute inset-0 bg-fjord-950/80" aria-hidden />
        <Container className="relative grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-2">
          <div>
            <Eyebrow className="text-sol-300">{p.eyebrow}</Eyebrow>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] font-semibold tracking-tight text-balance sm:text-7xl">
              {p.title}
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-fjord-100">{p.lead}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href={joinHref} variant="light" size="lg" arrow>{t.common.getStarted}</Button>
              <Button href="/demo" size="lg" variant="secondary" className="!border-white/20 !bg-white/5 !text-white">{p.seeDemo}</Button>
            </div>
          </div>
          <AiDemo />
        </Container>
      </section>

      <section className="py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow={p.skillsEyebrow} title={p.skillsTitle} />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {p.skills.map(({ t: title, d }, i) => {
              const Icon = skillIcons[i];
              return (
                <div key={title} className="rounded-lg bg-white p-8 ring-1 ring-fjord-800/5">
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-sol-50 text-sol-600">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-6 font-display text-2xl font-semibold text-fjord-900">{title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{d}</p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="bg-sand-100 py-20 sm:py-28">
        <Container>
          <SectionHeading eyebrow={p.controlEyebrow} title={p.controlTitle} text={p.controlText} />
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            {p.levels.map(({ name, text, tag }, i) => {
              const Icon = levelIcons[i];
              return (
                <div key={name} className={i === 1 ? "rounded-lg bg-fjord-800 p-8 text-white" : "rounded-lg bg-white p-8 ring-1 ring-fjord-800/5"}>
                  <div className="flex items-center justify-between">
                    <Icon className={i === 1 ? "h-7 w-7 text-sol-300" : "h-7 w-7 text-fjord-600"} aria-hidden />
                    <span className={i === 1 ? "rounded bg-sol-400 px-2 py-0.5 text-xs font-semibold text-fjord-950" : "rounded bg-sand-100 px-2 py-0.5 text-xs font-semibold text-fjord-700"}>{tag}</span>
                  </div>
                  <h3 className="mt-8 font-display text-2xl font-semibold">{name}</h3>
                  <p className={i === 1 ? "mt-2 leading-relaxed text-fjord-100" : "mt-2 leading-relaxed text-muted"}>{text}</p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="py-20 sm:py-28">
        <Container className="grid items-center gap-14 lg:grid-cols-2">
          <Photo name="fireplace" className="aspect-[4/3]" />
          <div>
            <SectionHeading eyebrow={p.safeEyebrow} title={p.safeTitle} />
            <ul className="mt-8 space-y-5">
              {p.safe.map(({ t: title, d }, i) => {
                const Icon = safeIcons[i];
                return (
                  <li key={title} className="flex gap-4">
                    <Icon className="mt-1 h-6 w-6 shrink-0 text-sol-500" aria-hidden />
                    <div>
                      <p className="text-lg font-semibold text-fjord-900">{title}</p>
                      <p className="mt-1 leading-relaxed text-muted">{d}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </Container>
      </section>

      <Faq title={p.faqTitle} items={p.faq} />
      <CtaBand title={p.ctaTitle} />
    </>
  );
}
