/**
 * Felles oppsett for juridiske sider (vilkår, personvern, databehandleravtale, underleverandører).
 * Samme utseende som LegalPage, men med fritt innhold (lenker, lister, tabeller) og utskriftsvisning.
 */
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { LocalLink as Link } from "@/components/marketing/LocalLink";
import { Container } from "@/components/marketing/ui";
import { company } from "@/lib/company";
import { legalLabels } from "./labels";
import { legalReviewed, legalUpdated } from "./party";
import { PrintButton } from "./PrintButton";

export interface LegalSection {
  h: string;
  body: ReactNode;
}

// Skjuler meny, bunntekst og knapper ved utskrift, så dokumentet kan lagres som en ren PDF.
const LEGAL_LINKS = ["vilkar", "personvern", "databehandleravtale", "underleverandorer", "informasjonskapsler"] as const;

const PRINT_CSS = `
@media print {
  header, footer, .legal-no-print, a[href="#innhold"] { display: none !important; }
  body { background: #fff !important; }
  .legal-doc { padding: 0 !important; }
  .legal-doc section { break-inside: avoid-page; }
  .legal-doc h2 { break-after: avoid; }
  .legal-doc a { color: inherit !important; text-decoration: none !important; }
  .legal-doc table { font-size: 10pt; }
  @page { margin: 18mm 16mm; }
}`;

export function LegalDoc({
  locale = "nb",
  title,
  intro,
  sections,
  updated,
  print = false,
  after,
}: {
  /** Språket dokumentet er skrevet på. Styrer faste tekster rundt innholdet. */
  locale?: Locale;
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
  updated?: string;
  /** Vis knapp for utskrift / lagre som PDF. */
  print?: boolean;
  /** Innhold etter siste punkt (f.eks. signaturfelt). */
  after?: ReactNode;
}) {
  const l = legalLabels[locale];
  const line = [company.legalName, company.orgNumber && `${l.orgNoCap} ${company.orgNumber}`].filter(Boolean).join(" · ");
  return (
    <section className="legal-doc py-16 sm:py-24">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      <Container className="max-w-3xl">
        {!legalReviewed && (
          <p className="rounded-lg bg-sol-50 px-4 py-3 text-sm text-sol-600 ring-1 ring-sol-200">
            {l.draft}
          </p>
        )}
        <h1 className="mt-8 font-display text-4xl font-semibold tracking-tight text-fjord-900 sm:text-5xl">{title}</h1>
        <p className="mt-3 text-sm text-muted">
          {l.updated} {updated ?? legalUpdated(locale)}
          {line ? ` · ${line}` : ""}
        </p>
        {print && (
          <div className="mt-6">
            <PrintButton label={l.print} />
          </div>
        )}
        <div className="mt-8 text-lg leading-relaxed text-ink/85">{intro}</div>
        {l.translation && <p className="mt-4 text-sm text-muted">{l.translation}</p>}
        <nav className="legal-no-print mt-10 rounded-lg bg-sand-100 p-6" aria-label={l.contents}>
          <p className="text-sm font-semibold text-fjord-900">{l.contents}</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-fjord-700">
            {sections.map((s, i) => (
              <li key={s.h}>
                <a href={`#s${i + 1}`} className="hover:underline">{s.h}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="mt-12 space-y-12">
          {sections.map((s, i) => (
            <section key={s.h} id={`s${i + 1}`} className="scroll-mt-28">
              <h2 className="font-display text-2xl font-semibold text-fjord-900">
                {i + 1}. {s.h}
              </h2>
              <div className="mt-4 space-y-4 leading-relaxed text-ink/80">{s.body}</div>
            </section>
          ))}
        </div>
        {after}
        <p className="legal-no-print mt-14 border-t border-sand-200 pt-6 text-sm text-muted">
          {l.seeAlso}{" "}
          {LEGAL_LINKS.map((d, i) => (
            <span key={d}>
              {i > 0 && (i === LEGAL_LINKS.length - 1 ? ` ${l.and} ` : ", ")}
              <Link href={`/${d}`} className="underline">{l.docs[d]}</Link>
            </span>
          ))}
          .
          {company.address ? ` ${company.legalName ? `${company.legalName}, ` : ""}${company.address}.` : ""}
        </p>
      </Container>
    </section>
  );
}

/** Punktliste i juridiske tekster. */
export function UL({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

/** Lenke i brødtekst. */
export function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-fjord-700 underline">
      {children}
    </Link>
  );
}

/** «skriv til personvern@…» eller lenke til kontaktskjemaet når e-post ikke er satt. */
export function ContactRef({ email, locale = "nb" }: { email: string | null; locale?: Locale }) {
  if (email) return <a href={`mailto:${email}`} className="font-medium text-fjord-700 underline">{email}</a>;
  return <A href="/kontakt">{legalLabels[locale].contactForm}</A>;
}
