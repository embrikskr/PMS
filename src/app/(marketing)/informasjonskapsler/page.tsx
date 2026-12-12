import type { Metadata } from "next";
import { company } from "@/lib/company";
import { A, LegalDoc, UL } from "@/lib/legal/LegalDoc";

export const metadata: Metadata = { title: "Informasjonskapsler" };

export default function Page() {
  return (
    <LegalDoc
      title="Informasjonskapsler"
      intro={
        <p>
          {company.product} setter bare informasjonskapsler som trengs for at tjenesten skal virke. Derfor ber vi ikke om
          samtykke i et eget vindu.
        </p>
      }
      sections={[
        {
          h: "Nødvendige",
          body: (
            <UL
              items={[
                <><strong>Innlogging</strong> (navn som starter med <code>sb-</code>): holder deg innlogget. Settes når du logger inn.</>,
                <><strong>fj_org</strong>: husker hvilken organisasjon du jobber i. Varer i ett år.</>,
                <><strong>fjordly_lang</strong> og <strong>guest_lang</strong>: husker språket du har valgt, på nettsiden og på gjestesider. Varer i inntil ett år.</>,
                <><strong>fj_site_preview</strong>: brukes når en utleier forhåndsviser sin egen nettside. Slettes når nettleseren lukkes.</>,
              ]}
            />
          ),
        },
        {
          h: "Lagring i nettleseren",
          body: (
            <p>
              Dashbordet lagrer noen visningsvalg og uferdige utkast lokalt i nettleseren din. Dette sendes ikke til oss og
              brukes ikke til sporing.
            </p>
          ),
        },
        {
          h: "Statistikk og markedsføring",
          body: (
            <p>
              Vi bruker ingen analyseverktøy og ingen informasjonskapsler for statistikk, markedsføring eller sporing på tvers
              av nettsteder.
            </p>
          ),
        },
        {
          h: "Betaling",
          body: (
            <p>
              Når du betaler med kort, sendes du til betalingssiden hos Stripe. Stripe setter egne informasjonskapsler der for å
              gjennomføre betalingen og hindre svindel. Se <A href="/underleverandorer">underleverandører</A>.
            </p>
          ),
        },
        {
          h: "Slik fjerner du dem",
          body: (
            <p>
              Du kan slette informasjonskapsler i innstillingene i nettleseren. Sletter du innloggingskapselen, blir du logget
              ut.
            </p>
          ),
        },
      ]}
    />
  );
}
