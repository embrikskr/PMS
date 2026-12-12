import type { Metadata } from "next";
import Link from "next/link";
import { Search, BookOpen, MessageCircle } from "lucide-react";
import { Container, Eyebrow } from "@/components/marketing/ui";
import { helpTopics } from "@/lib/marketing/content";

export const metadata: Metadata = { title: "Hjelpesenter", description: "Svar på spørsmål om Fjordly: kom i gang, kanaler, Los AI, betaling og mer." };

export default function HelpPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-fjord-800 text-white">
        <div className="topo-lines pointer-events-none absolute inset-0 opacity-30 invert" aria-hidden />
        <Container className="relative py-20 text-center sm:py-28">
          <Eyebrow className="text-fjord-400">Hjelpesenter</Eyebrow>
          <h1 className="mt-5 font-display text-4xl font-semibold tracking-[-0.035em] sm:text-6xl">Hva lurer du på?</h1>
          <form action="/hjelp" className="relative mx-auto mt-10 max-w-xl">
            <Search className="absolute top-1/2 left-5 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
            <label htmlFor="sok" className="sr-only">Søk i hjelpesenteret</label>
            <input id="sok" name="q" placeholder="Søk, f.eks. «koble Airbnb»" className="w-full rounded-md bg-white py-4 pr-5 pl-13 text-ink outline-none focus:ring-4 focus:ring-sol-400/50" />
          </form>
        </Container>
      </section>
      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {helpTopics.map((t) => (
              <div key={t.title} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
                <BookOpen className="h-6 w-6 text-fjord-500" aria-hidden />
                <h2 className="mt-4 font-display text-xl font-semibold text-fjord-900">{t.title}</h2>
                <p className="mt-1 text-sm text-muted">{t.text}</p>
                <ul className="mt-5 space-y-2 border-t border-fjord-800/5 pt-4">
                  {t.articles.map((a) => (
                    <li key={a} className="text-sm font-medium text-fjord-700">→ {a}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-14 flex flex-col items-center gap-4 rounded-lg bg-sand-100 p-10 text-center">
            <MessageCircle className="h-8 w-8 text-fjord-600" aria-hidden />
            <p className="font-display text-2xl font-semibold text-fjord-900">Fant du ikke svaret?</p>
            <p className="text-muted">Skriv til oss, så hjelper vi deg.</p>
            <Link href="/kontakt?emne=support" className="rounded-lg bg-fjord-800 px-6 py-3 font-medium text-white hover:bg-fjord-700">Kontakt support</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
