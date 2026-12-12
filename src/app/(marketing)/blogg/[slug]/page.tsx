import type { Metadata } from "next";
import { LocalLink } from "@/components/marketing/LocalLink";
import { notFound } from "next/navigation";
import { Container, Photo } from "@/components/marketing/ui";
import { CtaBand } from "@/components/marketing/sections";
import { getPost, posts } from "@/lib/marketing/content";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPost((await params).slug);
  return p ? { title: p.title, description: p.excerpt } : {};
}

export default async function PostPage({ params }: Props) {
  const p = getPost((await params).slug);
  if (!p) notFound();
  const more = posts.filter((o) => o.slug !== p.slug).slice(0, 2);
  return (
    <>
      <article className="py-14 sm:py-20">
        <Container className="max-w-3xl">
          <LocalLink href="/blogg" className="text-sm font-medium text-fjord-600 hover:underline">← Alle artikler</LocalLink>
          <p className="mt-8 text-xs font-semibold tracking-wide text-fjord-500 uppercase">{p.category} · {p.readMinutes} min lesing</p>
          <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight text-balance text-fjord-900 sm:text-5xl">{p.title}</h1>
          <p className="mt-5 text-xl leading-relaxed text-muted">{p.excerpt}</p>
          <p className="mt-6 text-sm text-muted">
            {p.author} · {new Date(p.date).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </Container>
        <Container className="mt-10 max-w-5xl">
          <Photo name={p.photo} className="aspect-[21/9]" priority sizes="100vw" />
        </Container>
        <Container className="mt-12 max-w-3xl">
          <div className="space-y-6 text-lg leading-relaxed text-ink/85">
            {p.body.map((b, i) => (
              <div key={i}>
                {b.h && <h2 className="mt-10 mb-3 font-display text-2xl font-semibold text-fjord-900">{b.h}</h2>}
                <p>{b.p}</p>
              </div>
            ))}
          </div>
        </Container>
      </article>
      <section className="bg-sand-100 py-16">
        <Container className="max-w-5xl">
          <p className="font-display text-2xl font-semibold text-fjord-900">Les også</p>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {more.map((m) => (
              <LocalLink key={m.slug} href={`/blogg/${m.slug}`} className="group flex gap-4 rounded-lg bg-white p-4 ring-1 ring-fjord-800/5">
                <Photo name={m.photo} className="aspect-square w-24 shrink-0" rounded sizes="96px" />
                <div>
                  <p className="text-xs font-semibold text-fjord-500 uppercase">{m.category}</p>
                  <p className="mt-1 font-semibold text-fjord-900 group-hover:underline">{m.title}</p>
                </div>
              </LocalLink>
            ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
