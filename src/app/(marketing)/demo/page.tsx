import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Container, Eyebrow, Photo } from "@/components/marketing/ui";
import { LeadForm } from "@/components/marketing/LeadForm";
import { getI18n } from "@/i18n/server";
import { fill, getMarketingText } from "@/lib/marketing/i18n";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.demo;
  return pageMetadata({ path: "/demo", locale, title: p.metaTitle, description: p.metaDescription });
}

const planNames: Record<string, string> = { proff: "Proff", byra: "Byrå" };

/** /demo er demo-skjema. /demo?pakke=proff eller ?pakke=byra (fra prissiden) er tilbudsskjema. */
export default async function DemoPage({ searchParams }: { searchParams: Promise<{ pakke?: string; emne?: string }> }) {
  const { pakke, emne } = await searchParams;
  const { locale } = await getI18n();
  const p = getMarketingText(locale).pages.demo;
  // Verdiene i nedtrekkslistene sendes inn på norsk, uansett hvilket språk skjemaet vises på.
  const nb = getMarketingText("nb").pages.demo;
  const options = (values: string[], labels: string[]) => values.map((value, i) => ({ value, label: labels[i] ?? value }));
  const plan = pakke ? planNames[pakke] : undefined;
  const quote = Boolean(plan);
  const c = quote ? p.quote : p.demo;
  return (
    <section className="relative overflow-hidden bg-sand-100">
      <div className="topo-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <Container className="relative grid gap-14 py-16 sm:py-24 lg:grid-cols-2">
        <div>
          <Eyebrow>{fill(c.eyebrow, { plan: plan ?? "" })}</Eyebrow>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] font-semibold tracking-tight text-fjord-900 sm:text-6xl">
            {c.title}
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-muted">{c.text}</p>
          <ul className="mt-8 space-y-3">
            {c.points.map((t) => (
              <li key={t} className="flex gap-3 text-fjord-900">
                <Check className="h-5 w-5 shrink-0 text-fjord-500" aria-hidden /> {t}
              </li>
            ))}
          </ul>
          <Photo name="workspace" className="mt-10 hidden aspect-[16/10] lg:block" />
        </div>
        <LeadForm
          kind={quote ? "tilbud" : "demo"}
          submitLabel={c.submit}
          success={c.success}
          hidden={{ ...(plan ? { pakke: plan } : {}), ...(emne === "bytte" ? { emne: "Bytte fra annet system" } : {}) }}
          fields={[
            { name: "navn", label: p.fields.navn, required: true, half: true },
            { name: "epost", label: p.fields.epost, type: "email", required: true, half: true },
            { name: "telefon", label: p.fields.telefon, type: "tel", half: true },
            { name: "land", label: p.fields.land, type: "select", options: options(nb.countries, p.countries), half: true },
            { name: "enheter", label: p.fields.enheter, type: "number", required: true },
            { name: "system", label: p.fields.system, type: "select", options: options(nb.systems, p.systems) },
            { name: "melding", label: p.fields.melding, type: "textarea" },
          ]}
        />
      </Container>
    </section>
  );
}
