import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";


export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  return (
    <LegalDoc
      locale="fi"
      title="Tietosuojaseloste"
      intro={
        <p>
          Tässä kerrotaan, miten {company.product} käsittelee henkilötietoja, jotka koskevat sinua verkkosivuston kävijänä tai
          tilin haltijana, sekä vieraita, jotka asiakkaamme kirjaavat palveluun.
        </p>
      }
      sections={[
        {
          h: "Kuka vastaa tiedoista",
          body: (
            <>
              <p>
                <strong>Asiakastilit ja verkkosivusto:</strong> {company.legalName ? supplierIdentity("fi") : `Palvelua ${company.product} tarjoava yhtiö`}{" "}
                on asiakkaita, käyttäjiä ja kävijöitä koskevien tietojen rekisterinpitäjä.
              </p>
              <p>
                <strong>Vierastiedot:</strong> Vuokranantaja (asiakkaamme) on vieraitaan koskevien tietojen rekisterinpitäjä.
                Me olemme henkilötietojen käsittelijä ja käsittelemme tietoja vain asiakkaan lukuun,{" "}
                <A href="/databehandleravtale">tietojenkäsittelysopimuksen</A> mukaisesti. Jos olet vieras ja sinulla on
                kysyttävää tiedoistasi, ota siksi ensin yhteyttä vuokranantajaan, jolta olet varannut.
              </p>
              <p>
                Tietosuoja-asioissa meihin saa yhteyden: <ContactRef locale="fi" email={contact} />.
              </p>
            </>
          ),
        },
        {
          h: "Asiakkaita ja käyttäjiä koskevat tiedot",
          body: (
            <>
              <UL
                items={[
                  "Tili: nimi, sähköpostiosoite, salasana (tallennetaan vain tiivisteenä), rooli ja organisaatio, johon kuulut",
                  "Yritys: yrityksen nimi, yritystunnus, osoite ja lisäämäsi tilitystiedot",
                  "Tilaus: tilaustaso, kohteiden määrä, laskut ja maksun tila. Korttitiedot ovat Stripellä, eivät meillä",
                  "Tekoälyavustajan käyttö: pyyntöjen määrä ja kulutus organisaatiokohtaisesti, kustannusten seurantaa varten",
                  "Yhteydenotot: se, mitä kirjoitat yhteydenotto-, demo- ja tarjouslomakkeisiin",
                  "Tekniset lokit: IP-osoite, ajankohta ja virheilmoitukset palveluntarjoajillamme, jotka vastaavat palvelun teknisestä ylläpidosta",
                ]}
              />
              <p>
                Käsittelyn perusteena ovat kanssasi tehty sopimus (yleinen tietosuoja-asetus, 6 artiklan 1 kohdan b
                alakohta), laskuja koskeva kirjanpitovelvollisuus (6 artiklan 1 kohdan c alakohta) sekä oikeutettu etumme
                vastata yhteydenottoihin, pitää palvelu turvallisena ja korjata virheitä (6 artiklan 1 kohdan f alakohta).
              </p>
            </>
          ),
        },
        {
          h: "Vieraita koskevat tiedot",
          body: (
            <>
              <p>Tallennamme vuokranantajan lukuun tiedot, jotka tulevat varauskanavista tai suoravarauksista tai jotka vuokranantaja itse lisää:</p>
              <UL
                items={[
                  "Nimi, sähköpostiosoite, puhelinnumero, maa ja kieli",
                  "Varaukset: päivämäärät, vieraiden määrä, summa ja maksun tila",
                  "Vieraan ja vuokranantajan väliset viestit",
                  "Vuokranantajan omat vierasta koskevat muistiinpanot ja merkinnät",
                  "Ovikoodit ja ajanjaksot, kun vuokranantaja käyttää älylukkoa",
                  "Arvostelut",
                ]}
              />
              <p>Vuokranantaja päättää käsittelyn tarkoituksesta ja vastaa käsittelyn oikeusperusteesta, joka on yleensä oleskelua koskeva sopimus.</p>
            </>
          ),
        },
        {
          h: "Tekoälyavustaja",
          body: (
            <p>
              Kun vuokranantaja käyttää tekoälyavustaja Polaris AI:ta, kyseinen viesti ja tarvittavat varaustiedot lähetetään
              tekoälytoimittajallemme Anthropicille vastausehdotuksen, käännöksen tai yhteenvedon laatimista varten.
              Käsittely voi tapahtua EU/ETA-alueen ulkopuolella, ja se perustuu silloin EU:n vakiolausekkeisiin.
              Toimittajan ehtojen mukaan sisältöä ei käytetä tekoälymallien kouluttamiseen. Polaris AI ei tee päätöksiä, joilla on
              vierasta koskevia oikeusvaikutuksia.
            </p>
          ),
        },
        {
          h: "Kenelle luovutamme tietoja",
          body: (
            <>
              <p>
                Käytämme alihankkijoita tekniseen ylläpitoon, tietokantaan, maksuihin, sähköpostiin, kanavasynkronointiin ja
                tekoälyyn. Kaikki ne ovat <A href="/underleverandorer">alihankkijaluettelossa</A>, jossa kerrotaan
                käyttötarkoitus, mitä tietoja ne saavat ja missä käsittely tapahtuu. Osaa käytetään vain, kun jokin toiminto
                on otettu käyttöön.
              </p>
              <p>
                Tietokanta sijaitsee EU:ssa. Jotkin toimittajat voivat käsitellä tietoja EU/ETA-alueen ulkopuolella. Silloin
                käytämme pätevää siirtoperustetta, kuten EU:n vakiolausekkeita. Emme myy henkilötietoja emmekä luovuta niitä
                markkinointia varten.
              </p>
            </>
          ),
        },
        {
          h: "Kuinka kauan säilytämme tietoja",
          body: (
            <UL
              items={[
                "Asiakastili: niin kauan kuin olet asiakas. Tilin sulkemisen jälkeen poistamme tiedot viimeistään 90 päivän kuluttua, jäljempänä mainituin poikkeuksin",
                "Vierastiedot: niin kauan kuin vuokranantajalla on tili tai kunnes vuokranantaja poistaa tai anonymisoi vieraan. Tietoja ei tällä hetkellä poisteta automaattisesti tietyn ajan kuluttua",
                "Kirjanpitoaineisto (laskut, varaukset summineen): viisi vuotta tilikauden päättymisestä, kuten Norjan kirjanpitolaki (bokføringsloven) edellyttää. Anonymisoidut vieraat säilytetään siksi varauksina ja summina ilman nimeä ja yhteystietoja",
                "Lomakkeilla lähetetyt yhteydenotot: kunnes asia on käsitelty, ja enintään 12 kuukautta sen jälkeen",
                "Varmuuskopiot: korvataan uusilla tietokantatoimittajan tavanomaisen käytännön mukaisesti",
              ]}
            />
          ),
        },
        {
          h: "Vierastietojen poistaminen ja vienti",
          body: (
            <p>
              Vuokranantaja voi itse hakea kaiken vieraasta tallennetun tiedon (tiedostona) ja poistaa tai anonymisoida
              vieraan hallintapaneelissa vieraan sivulta. Vain omistaja ja ylläpitäjä voivat tehdä sen, ja jokainen vienti ja
              poisto kirjataan lokiin. Anonymisoinnissa poistetaan nimi, sähköpostiosoite, puhelinnumero, muistiinpanot ja
              viestien sisältö. Varaukset ja summat säilytetään ilman henkilötietoja kirjanpidon vuoksi.
            </p>
          ),
        },
        {
          h: "Tietoturva",
          body: (
            <p>
              Tiedonsiirto on salattu, tietokanta on salattu toimittajan palvelussa, jokainen asiakas näkee vain omat
              tietonsa, ja tietokanta varmuuskopioidaan päivittäin tietokantatoimittajan palvelussa. Lisätietoja
              toimenpiteistä on <A href="/databehandleravtale">tietojenkäsittelysopimuksessa</A>.
            </p>
          ),
        },
        {
          h: "Evästeet",
          body: (
            <p>
              Asetamme vain välttämättömiä evästeitä: kirjautumista, valittua organisaatiota ja kielivalintaa varten. Emme
              käytä analytiikka- tai seurantatyökaluja emmekä markkinointievästeitä. Katso{" "}
              <A href="/informasjonskapsler">evästeluettelo</A>.
            </p>
          ),
        },
        {
          h: "Oikeutesi",
          body: (
            <>
              <p>
                Sinulla on oikeus saada pääsy tietoihisi, oikeus tietojen oikaisemiseen ja poistamiseen, oikeus käsittelyn
                rajoittamiseen, oikeus siirtää tiedot järjestelmästä toiseen sekä oikeus vastustaa käsittelyä, joka perustuu
                oikeutettuun etuun. Ota yhteyttä: <ContactRef locale="fi" email={contact} />. Vastaamme kuukauden kuluessa.
              </p>
              <p>
                Jos olet jonkin asiakkaamme vieras, lähetä pyyntösi vuokranantajalle. Jos pyyntö tulee meille, välitämme sen
                vuokranantajalle.
              </p>
            </>
          ),
        },
        {
          h: "Valitukset",
          body: (
            <p>
              Jos katsot, että käsittelemme tietoja sääntelyn vastaisesti, kuulisimme siitä mielellämme ensin itse. Voit myös
              tehdä valituksen Norjan tietosuojaviranomaiselle (Datatilsynet), katso{" "}
              <a href="https://www.datatilsynet.no" className="font-medium text-fjord-700 underline" rel="noreferrer">
                datatilsynet.no
              </a>
              .
            </p>
          ),
        },
        {
          h: "Muutokset",
          body: (
            <p>
              {name} voi päivittää selostetta, kun palvelu tai sääntely muuttuu. Sivun yläosan päivämäärä kertoo viimeisimmän
              muutoksen ajankohdan. Olennaisista muutoksista ilmoitetaan asiakkaille sähköpostitse.
            </p>
          ),
        },
      ]}
    />
  );
}
