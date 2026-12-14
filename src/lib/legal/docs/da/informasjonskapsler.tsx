import { company } from "@/lib/company";
import { A, LegalDoc, UL } from "@/lib/legal/LegalDoc";


export default function Doc() {
  return (
    <LegalDoc
      locale="da"
      title="Cookies"
      intro={
        <p>
          {company.product} sætter kun cookies, der er nødvendige for, at tjenesten virker. Derfor beder vi ikke om
          samtykke i et særskilt vindue.
        </p>
      }
      sections={[
        {
          h: "Nødvendige",
          body: (
            <UL
              items={[
                <><strong>Login</strong> (navne, der starter med <code>sb-</code>): holder dig logget ind. Sættes, når du logger ind.</>,
                <><strong>fj_org</strong>: husker, hvilken organisation du arbejder i. Varer i et år.</>,
                <><strong>fjordly_lang</strong> og <strong>guest_lang</strong>: husker det sprog, du har valgt, på hjemmesiden og på gæstesider. Varer i op til et år.</>,
                <><strong>fj_site_preview</strong>: bruges, når en udlejer forhåndsviser sin egen hjemmeside. Slettes, når browseren lukkes.</>,
              ]}
            />
          ),
        },
        {
          h: "Lagring i browseren",
          body: (
            <p>
              Dashboardet gemmer nogle visningsvalg og ufærdige kladder lokalt i din browser. Det sendes ikke til os og
              bruges ikke til sporing.
            </p>
          ),
        },
        {
          h: "Statistik og markedsføring",
          body: (
            <p>
              Vi bruger ingen analyseværktøjer og ingen cookies til statistik, markedsføring eller sporing på tværs
              af hjemmesider.
            </p>
          ),
        },
        {
          h: "Betaling",
          body: (
            <p>
              Når du betaler med kort, sendes du til betalingssiden hos Stripe. Stripe sætter sine egne cookies der for at
              gennemføre betalingen og forhindre svindel. Se <A href="/underleverandorer">underleverandører</A>.
            </p>
          ),
        },
        {
          h: "Sådan fjerner du dem",
          body: (
            <p>
              Du kan slette cookies i browserens indstillinger. Sletter du login-cookien, bliver du logget
              ud.
            </p>
          ),
        },
      ]}
    />
  );
}
