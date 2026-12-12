import { Plus } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { Button, Container, SectionHeading } from "./ui";
import { faqs as defaultFaqs } from "@/lib/marketing/content";

export function CtaBand({
  title = "Klar for en roligere sesong?",
  text = `Prøv ${BRAND.name} gratis i 30 dager. Vi hjelper deg med oppsettet hvis du vil.`,
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section className="border-t border-fjord-900/10">
      <Container className="grid gap-10 py-20 sm:py-28 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <div>
          <h2 className="font-display text-4xl leading-[1.0] font-semibold tracking-[-0.04em] text-balance text-fjord-900 sm:text-6xl">{title}</h2>
          <p className="mt-5 max-w-xl text-lg text-muted">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3 lg:justify-end">
          <Button href="/registrer" size="lg" arrow>
            Start gratis prøveperiode
          </Button>
          <Button href="/demo" variant="secondary" size="lg">
            Bestill demo
          </Button>
        </div>
      </Container>
    </section>
  );
}

export function Faq({ items = defaultFaqs, title = "Ofte stilte spørsmål" }: { items?: { q: string; a: string }[]; title?: string }) {
  return (
    <section className="border-t border-fjord-900/10 py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeading eyebrow="FAQ" title={title} text="Finner du ikke svaret? Skriv til oss, så svarer et menneske, vanligvis innen en time på hverdager." />
        <div className="divide-y divide-fjord-900/10 border-y border-fjord-900/10">
          {items.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-left text-lg font-medium tracking-[-0.01em] text-fjord-900">
                {f.q}
                <Plus className="mt-1 h-5 w-5 shrink-0 text-fjord-400 transition group-open:rotate-45" aria-hidden />
              </summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
