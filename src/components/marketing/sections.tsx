import { Plus } from "lucide-react";
import { Button, Container, SectionHeading } from "./ui";
import { faqs as defaultFaqs } from "@/lib/marketing/content";

export function CtaBand({
  title = "Klar for en roligere sesong?",
  text = "Prøv Fjordly gratis i 30 dager. Ingen kort, ingen binding, og vi hjelper deg med oppsettet.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section className="px-5 py-20 sm:px-8">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-fjord-800 px-6 py-16 text-center sm:px-16 sm:py-20">
        <div className="pointer-events-none absolute -top-24 right-10 h-72 w-72 rounded-full bg-sol-400/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-10 h-80 w-80 rounded-full bg-nordlys/25 blur-3xl" aria-hidden />
        <svg className="pointer-events-none absolute inset-x-0 bottom-0 w-full text-fjord-700" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden>
          <path d="M0 120 L0 80 L160 30 L260 70 L420 10 L560 75 L700 35 L840 80 L980 20 L1100 60 L1200 40 L1200 120 Z" fill="currentColor" opacity="0.6" />
        </svg>
        <div className="relative">
          <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold tracking-tight text-balance text-white sm:text-5xl">{title}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-fjord-100">{text}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button href="/registrer" variant="light" size="lg" arrow>
              Start gratis prøveperiode
            </Button>
            <Button href="/demo" variant="secondary" size="lg" className="!border-white/20 !bg-white/5 !text-white hover:!bg-white/10">
              Bestill demo
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Faq({ items = defaultFaqs, title = "Ofte stilte spørsmål" }: { items?: { q: string; a: string }[]; title?: string }) {
  return (
    <section className="py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeading eyebrow="FAQ" title={title} text="Finner du ikke svaret? Skriv til oss, så svarer et menneske, vanligvis innen en time på hverdager." />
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
