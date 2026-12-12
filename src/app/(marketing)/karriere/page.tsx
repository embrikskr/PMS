import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHero, SectionHeading } from "@/components/marketing/ui";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Karriere", description: `Jobb i ${company.product}.` };

export default function CareersPage() {
  return (
    <>
      <PageHero eyebrow="Karriere" title="Vil du jobbe med oss?" text="Vi er et lite selskap som lager utleiesystem for Norden." />
      <section className="py-20 sm:py-28">
        <Container className="max-w-4xl">
          <SectionHeading eyebrow="Ledige stillinger" title="Ingen ledige stillinger nå." />
          <p className="mt-8 text-muted">
            Vi har ingen utlyste stillinger akkurat nå. Tror du at du kan bidra likevel, hører vi gjerne fra deg.{" "}
            <Link href="/kontakt?emne=jobb" className="font-medium text-fjord-700 underline">Ta kontakt</Link>.
          </p>
        </Container>
      </section>
    </>
  );
}
