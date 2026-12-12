import { Container } from "./ui";

export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: { h: string; p: string[] }[] }) {
  return (
    <section className="py-16 sm:py-24">
      <Container className="max-w-3xl">
        <p className="rounded-lg bg-sol-50 px-4 py-3 text-sm text-sol-600 ring-1 ring-sol-200">
          Utkast. Teksten må kvalitetssikres juridisk før lansering.
        </p>
        <h1 className="mt-8 font-display text-4xl font-semibold tracking-[-0.035em] text-fjord-900 sm:text-5xl">{title}</h1>
        <p className="mt-3 text-sm text-muted">Sist oppdatert {updated}</p>
        <p className="mt-8 text-lg leading-relaxed text-ink/85">{intro}</p>
        <nav className="mt-10 rounded-lg bg-sand-100 p-6" aria-label="Innhold">
          <p className="text-sm font-semibold text-fjord-900">Innhold</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-fjord-700">
            {sections.map((s, i) => (
              <li key={s.h}><a href={`#s${i + 1}`} className="hover:underline">{s.h}</a></li>
            ))}
          </ol>
        </nav>
        <div className="mt-12 space-y-12">
          {sections.map((s, i) => (
            <section key={s.h} id={`s${i + 1}`} className="scroll-mt-28">
              <h2 className="font-display text-2xl font-semibold text-fjord-900">{i + 1}. {s.h}</h2>
              {s.p.map((p, j) => (
                <p key={j} className="mt-4 leading-relaxed text-ink/80">{p}</p>
              ))}
            </section>
          ))}
        </div>
      </Container>
    </section>
  );
}
