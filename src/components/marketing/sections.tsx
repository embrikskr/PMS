import { joinHref } from "@/lib/features";
import { Plus } from "lucide-react";
import { Button, Container, SectionHeading } from "./ui";
import { getI18n } from "@/i18n/server";

export async function CtaBand({ title, text }: { title?: string; text?: string }) {
  const { t } = await getI18n();
  title ??= t.cta.title;
  text ??= t.cta.text;
  return (
    <section className="px-5 py-20 sm:px-8">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-lg bg-fjord-800 px-6 py-16 text-center sm:px-16 sm:py-20">
        <div className="relative">
          <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold tracking-tight text-balance text-white sm:text-5xl">{title}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-fjord-100">{text}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button href={joinHref} variant="light" size="lg" arrow>
              {t.common.getStarted}
            </Button>
            <Button href="/demo" variant="secondary" size="lg" className="!border-white/20 !bg-white/5 !text-white hover:!bg-white/10">
              {t.common.bookDemo}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export async function Faq({ items, title }: { items?: { q: string; a: string }[]; title?: string }) {
  const { t } = await getI18n();
  items ??= t.faq.items;
  title ??= t.faq.title;
  return (
    <section className="py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeading eyebrow={t.faq.eyebrow} title={title} text={t.faq.text} />
        <div className="divide-y divide-fjord-800/10 border-y border-fjord-800/10">
          {items.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-left text-lg font-medium text-fjord-900">
                {f.q}
                <Plus className="mt-1 h-5 w-5 shrink-0 text-fjord-500 transition group-open:rotate-45" aria-hidden />
              </summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
