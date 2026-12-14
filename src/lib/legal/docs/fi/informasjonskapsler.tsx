import { company } from "@/lib/company";
import { A, LegalDoc, UL } from "@/lib/legal/LegalDoc";


export default function Doc() {
  return (
    <LegalDoc
      locale="fi"
      title="Evästeet"
      intro={
        <p>
          {company.product} asettaa vain evästeitä, joita tarvitaan palvelun toimimiseen. Siksi emme pyydä suostumusta
          erillisessä ikkunassa.
        </p>
      }
      sections={[
        {
          h: "Välttämättömät",
          body: (
            <UL
              items={[
                <><strong>Kirjautuminen</strong> (nimet, jotka alkavat <code>sb-</code>): pitää sinut kirjautuneena. Asetetaan, kun kirjaudut sisään.</>,
                <><strong>fj_org</strong>: muistaa, missä organisaatiossa työskentelet. Voimassa yhden vuoden.</>,
                <><strong>fjordly_lang</strong> ja <strong>guest_lang</strong>: muistavat valitsemasi kielen verkkosivustolla ja vierassivuilla. Voimassa enintään yhden vuoden.</>,
                <><strong>fj_site_preview</strong>: käytetään, kun vuokranantaja esikatselee omaa verkkosivustoaan. Poistetaan, kun selain suljetaan.</>,
              ]}
            />
          ),
        },
        {
          h: "Tallennus selaimessa",
          body: (
            <p>
              Hallintapaneeli tallentaa joitakin näkymävalintoja ja keskeneräisiä luonnoksia paikallisesti selaimeesi. Niitä
              ei lähetetä meille eikä käytetä seurantaan.
            </p>
          ),
        },
        {
          h: "Tilastointi ja markkinointi",
          body: (
            <p>
              Emme käytä analytiikkatyökaluja emmekä evästeitä tilastointiin, markkinointiin tai sivustojen väliseen
              seurantaan.
            </p>
          ),
        },
        {
          h: "Maksaminen",
          body: (
            <p>
              Kun maksat kortilla, sinut ohjataan Stripen maksusivulle. Stripe asettaa siellä omia evästeitään maksun
              toteuttamiseksi ja petosten estämiseksi. Katso <A href="/underleverandorer">alihankkijat</A>.
            </p>
          ),
        },
        {
          h: "Näin poistat evästeet",
          body: (
            <p>
              Voit poistaa evästeet selaimen asetuksista. Jos poistat kirjautumisevästeen, sinut kirjataan ulos.
            </p>
          ),
        },
      ]}
    />
  );
}
