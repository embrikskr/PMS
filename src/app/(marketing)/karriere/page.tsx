import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";

export const metadata: Metadata = { title: "Karriere", description: "Jobb med Birchstay og bygg fremtidens utleiesystem for Norden." };

const jobs = [
  { t: "Fullstack-utvikler (Next.js / Postgres)", s: "Oslo eller remote i Norden", type: "Fast" },
  { t: "Kundesuksess, nordiske utleiere", s: "Oslo", type: "Fast" },
  { t: "AI-ingeniør", s: "Remote i Europa", type: "Fast" },
];

export default function CareersPage() {
  return (
    <>
      <PageHero eyebrow="Karriere" title="Bygg noe folk faktisk bruker hver dag." text="Vi er tidlig ute, og hver person på teamet former produktet. Vi jobber fleksibelt, møtes jevnlig og tar med oss laptopen på hytta." photo="team" />
      <section className="py-20 sm:py-28">
        <Container className="max-w-4xl">
          <SectionHeading eyebrow="Ledige stillinger" title="Vi ansetter." />
          <ul className="mt-10 divide-y divide-fjord-800/10 border-y border-fjord-800/10">
            {jobs.map((j) => (
              <li key={j.t}>
                <Link href={`/kontakt?emne=jobb`} className="flex flex-col justify-between gap-2 py-6 hover:bg-white sm:flex-row sm:items-center sm:px-4">
                  <span className="text-lg font-semibold text-fjord-900">{j.t}</span>
                  <span className="text-sm text-muted">{j.s} · {j.type} →</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-muted">Ser du ikke noe som passer? Send en åpen søknad til <a href="mailto:jobb@birchstay.com" className="font-medium text-fjord-700 underline">jobb@birchstay.com</a>.</p>
        </Container>
      </section>
    </>
  );
}
