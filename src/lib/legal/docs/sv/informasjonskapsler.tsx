import { company } from "@/lib/company";
import { A, LegalDoc, UL } from "@/lib/legal/LegalDoc";


export default function Doc() {
  return (
    <LegalDoc
      locale="sv"
      title="Kakor"
      intro={
        <p>
          {company.product} sätter bara kakor som behövs för att tjänsten ska fungera. Därför ber vi inte om
          samtycke i ett eget fönster.
        </p>
      }
      sections={[
        {
          h: "Nödvändiga",
          body: (
            <UL
              items={[
                <><strong>Inloggning</strong> (namn som börjar med <code>sb-</code>): håller dig inloggad. Sätts när du loggar in.</>,
                <><strong>fj_org</strong>: kommer ihåg vilken organisation du arbetar i. Gäller i ett år.</>,
                <><strong>fjordly_lang</strong> och <strong>guest_lang</strong>: kommer ihåg vilket språk du har valt, på webbplatsen och på gästsidor. Gäller i upp till ett år.</>,
                <><strong>fj_site_preview</strong>: används när en uthyrare förhandsgranskar sin egen webbplats. Raderas när webbläsaren stängs.</>,
              ]}
            />
          ),
        },
        {
          h: "Lagring i webbläsaren",
          body: (
            <p>
              Dashboarden lagrar vissa visningsval och ofärdiga utkast lokalt i din webbläsare. Detta skickas inte till oss och
              används inte för spårning.
            </p>
          ),
        },
        {
          h: "Statistik och marknadsföring",
          body: (
            <p>
              Vi använder inga analysverktyg och inga kakor för statistik, marknadsföring eller spårning mellan
              webbplatser.
            </p>
          ),
        },
        {
          h: "Betalning",
          body: (
            <p>
              När du betalar med kort skickas du till betalningssidan hos Stripe. Stripe sätter egna kakor där för att
              genomföra betalningen och förhindra bedrägeri. Se <A href="/underleverandorer">underleverantörer</A>.
            </p>
          ),
        },
        {
          h: "Så tar du bort dem",
          body: (
            <p>
              Du kan radera kakor i webbläsarens inställningar. Raderar du inloggningskakan loggas du
              ut.
            </p>
          ),
        },
      ]}
    />
  );
}
