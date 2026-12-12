import type { Metadata } from "next";
import { LocalLink } from "@/components/marketing/LocalLink";
import { Container, PageHero, Photo } from "@/components/marketing/ui";
import { CtaBand } from "@/components/marketing/sections";
import { posts } from "@/lib/marketing/content";

export const metadata: Metadata = { title: "Blogg", description: "Guider, nyheter og tips for deg som leier ut hytte eller leilighet." };

const date = (d: string) => new Date(d).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });

export default function BlogPage() {
  const [first, ...rest] = posts;
  return (
    <>
      <PageHero eyebrow="Blogg" title="Guider for deg som leier ut." text="Praktiske guider om kanaler, priser, skatt og gjester, skrevet for nordiske utleiere." />
      <section className="py-16 sm:py-24">
        <Container>
          <LocalLink href={`/blogg/${first.slug}`} className="group grid items-center gap-10 lg:grid-cols-2">
            <Photo name={first.photo} className="aspect-[16/10]" priority />
            <div>
              <p className="text-xs font-semibold tracking-wide text-fjord-500 uppercase">{first.category} · {first.readMinutes} min</p>
              <h2 className="mt-3 font-display text-3xl font-semibold text-fjord-900 group-hover:underline sm:text-4xl">{first.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-muted">{first.excerpt}</p>
              <p className="mt-5 text-sm text-muted">{date(first.date)}</p>
            </div>
          </LocalLink>
          <div className="mt-20 grid gap-10 md:grid-cols-3">
            {rest.map((p) => (
              <LocalLink key={p.slug} href={`/blogg/${p.slug}`} className="group">
                <Photo name={p.photo} className="aspect-[16/10]" sizes="(min-width:768px) 33vw, 100vw" />
                <p className="mt-5 text-xs font-semibold tracking-wide text-fjord-500 uppercase">{p.category} · {p.readMinutes} min</p>
                <h3 className="mt-2 font-display text-xl font-semibold text-fjord-900 group-hover:underline">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{p.excerpt}</p>
              </LocalLink>
            ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
