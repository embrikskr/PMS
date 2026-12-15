import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { supplierIdentity } from "@/lib/legal/party";


export default function Doc() {
  const product = company.product;
  return (
    <LegalDoc
      locale="fi"
      title="Tilausehdot"
      print
      intro={
        <p>
          Näitä ehtoja sovelletaan sinun (asiakas) ja seuraavan toimittajan välillä: {supplierIdentity("fi")} (”me”), kun luot
          tilin ja käytät palvelua {product}. Hyväksyt ehdot, kun luot tilin.
        </p>
      }
      sections={[
        {
          h: "Palvelu",
          body: (
            <>
              <p>
                {product} on verkossa toimiva järjestelmä lyhytaikaiseen vuokraukseen: kalenteri ja varaukset,
                kanavasynkronointi, saapuneet-kansio varauskanavien ja suoravarausten viesteille, varaussivu korttimaksulla,
                tehtävät ja päivittäinen toiminta sekä tekoälyavustaja Polaris AI.
              </p>
              <p>
                Palvelu toimitetaan sellaisena kuin se kulloinkin on. Kehitämme sitä edelleen ja voimme muuttaa tai poistaa
                toimintoja. Jos poistamme jotain olennaista, jota käytät, ilmoitamme siitä etukäteen. Merkinnällä ”Tulossa
                pian” varustetut toiminnot eivät ole osa sopimusta.
              </p>
            </>
          ),
        },
        {
          h: "Tili",
          body: (
            <>
              <p>
                Palvelu on tehty vuokraustoimintaa varten. Vahvistat, että käytät sitä vuokraustoiminnan yhteydessä ja että
                sinulla on oikeus tehdä sopimus edustamasi yrityksen tai toiminnan puolesta.
              </p>
              <p>
                Vastaat kutsumistasi käyttäjistä, kirjautumistietojen pitämisestä salassa ja siitä, että toimintaasi koskevat
                tiedot ovat oikein. Ilmoita heti, jos epäilet, että joku on päässyt tilillesi.
              </p>
            </>
          ),
        },
        {
          h: "Tilaustasot ja hinnat",
          body: (
            <>
              <UL
                items={[
                  <><strong>Start</strong> (1–3 kohdetta): 26 € kohteelta kuukaudessa. Maksu suoravarauksesta: 1 %.</>,
                  <><strong>Proff</strong> (3–100 kohdetta): hinta sopimuksen mukaan. Maksu suoravarauksesta: 0,5 %.</>,
                  <><strong>Byrå</strong> (3–500 kohdetta tai enemmän): hinta sopimuksen mukaan. Maksu suoravarauksesta: 0 %.</>,
                ]}
              />
              <p>
                Hinnat on ilmoitettu ilman arvonlisäveroa (alv), joka lisätään hintaan. Kaikkiin tasoihin sisältyy
                varaussivu. Ilmaista tasoa tai ilmaista kokeilujaksoa ei ole. Proff- ja Byrå-tasoilla hinta on hyväksymäsi
                tarjouksen mukainen.
              </p>
              <p>
                Jos kohteita tulee enemmän kuin tilaustasosi kattaa, otamme yhteyttä sopivasta tasosta.
              </p>
            </>
          ),
        },
        {
          h: "Maksaminen",
          body: (
            <>
              <p>
                Tilaus maksetaan kortilla kuukausittain etukäteen. Maksun käsittelee Stripe. Summa määräytyy tilaukseen
                kuuluvien kohteiden määrän mukaan. Jos lisäät tai poistat kohteita tai vaihdat tasoa, summaa oikaistaan
                vastaavassa suhteessa.
              </p>
              <p>
                Jos maksu ei onnistu, ilmoitamme siitä sinulle sähköpostitse. Jos summa on edelleen maksamatta 14 päivän
                kuluttua ilmoituksesta, voimme sulkea pääsyn palveluun, kunnes summa on maksettu. Maksettuja summia ei
                palauteta, ellei pakottavasta lainsäädännöstä muuta johdu.
              </p>
            </>
          ),
        },
        {
          h: "Suoravaraus ja maksu",
          body: (
            <>
              <p>
                Kun vieras varaa ja maksaa varaussivullasi, maksu kulkee Stripen kautta omalle Stripe-tilillesi. Vähennämme
                tilaustasosi mukaisen maksun (1 %, 0,5 % tai 0 %) vieraan maksamasta summasta. Stripen korttimaksun kulut
                tulevat lisäksi, ja ne menevät Stripelle. Jotta voit ottaa vastaan maksuja, sinun on hyväksyttävä Stripen
                omat ehdot.
              </p>
              <p>
                Oleskelua koskeva sopimus on sinun ja vieraan välinen. Sinä olet myyjä, ja vastaat ehdoista, peruutuksista,
                hyvityksistä ja mahdollisista veloituksia koskevista riidoista. Me emme ole vieraan kanssa tehdyn sopimuksen
                osapuoli.
              </p>
            </>
          ),
        },
        {
          h: "Vastuusi vuokranantajana",
          body: (
            <>
              <p>Vastaat seuraavista:</p>
              <UL
                items={[
                  "Sisältö, jonka lisäät palveluun: tekstit, kuvat, hinnat, talon säännöt ja viestit. Sinulla on oltava oikeus käyttää sitä, ja sen on oltava oikein",
                  "Vuokrauspaikkakunnalla sovellettavien sääntöjen noudattaminen, muun muassa rekisteröinti- tai lupavaatimukset, lyhytaikaisen vuokrauksen rajoitukset, paloturvallisuus ja kuluttajansuojasäännöt",
                  "Verot ja maksut: vuokratulon verotus, arvonlisävero ja matkailuvero tai muu paikallinen majoitusvero siellä, missä sellainen on käytössä. Palvelun laskelmat ovat apuvälineitä, ja sinun on itse tarkistettava, että ne ovat sinun kohdallasi oikein",
                  "Yhdistämiesi varauskanavien ehtojen noudattaminen",
                  "Vieraidesi henkilötiedot. Olet rekisterinpitäjä, katso kohta Tietosuoja",
                ]}
              />
              <p>Palvelua ei saa käyttää mihinkään lainvastaiseen, ei-toivotun markkinoinnin lähettämiseen eikä tavalla, joka vahingoittaa palvelua tai muita asiakkaita.</p>
            </>
          ),
        },
        {
          h: "Kanavat ja kolmannet osapuolet",
          body: (
            <p>
              Palvelu on riippuvainen kolmansista osapuolista, kuten varauskanavista, kanavasynkronoinnista,
              maksupalveluntarjoajasta ja lukkotoimittajista. Me emme hallitse niitä. Synkronointi kanavien kanssa tapahtuu
              viiveellä, ja kalenterilinkkejä (iCal) käytettäessä viive voi olla huomattava. Tuplavarauksia voi siksi
              syntyä. Sinun kannattaa seurata ristiriitoja koskevia ilmoituksia ja tarkistaa kalenterisi.
            </p>
          ),
        },
        {
          h: "Tekoälyavustaja",
          body: (
            <p>
              Polaris AI laatii ehdotuksia vastauksiksi, käännöksiksi, yhteenvedoiksi ja hinnoiksi. Tasolla ”Ehdotus” mitään ei
              lähetetä eikä muuteta ilman hyväksyntääsi. Tasolla ”Puoliautomaattinen” Polaris AI voi tehdä yksinkertaisia asioita
              itse asettamiesi rajojen puitteissa. Tekoäly voi erehtyä. Vastaat siitä, mitä vieraille lähetetään, ja
              hinnoistasi myös silloin, kun ehdotuksen on laatinut Polaris AI.
            </p>
          ),
        },
        {
          h: "Saatavuus ja tuki",
          body: (
            <p>
              Teemme työtä sen eteen, että palvelu on käytettävissä ja vakaa, mutta emme takaa käytettävyysaikaa emmekä
              yhteydenottojen vastausaikaa. Palvelu voi olla poissa käytöstä huollon, vikojen tai alihankkijoista johtuvien
              syiden vuoksi. Suunnitellusta huollosta, jonka asiakkaat huomaavat, ilmoitamme etukäteen, kun se on mahdollista.
            </p>
          ),
        },
        {
          h: "Tietosuoja",
          body: (
            <p>
              Vieraitasi koskevien tietojen osalta sinä olet rekisterinpitäjä ja me henkilötietojen käsittelijä.{" "}
              <A href="/databehandleravtale">Tietojenkäsittelysopimus</A> on osa näitä ehtoja, ja sitä sovelletaan siitä
              alkaen, kun otat palvelun käyttöön. Se, miten käsittelemme sinua asiakkaana koskevia tietoja, kerrotaan{" "}
              <A href="/personvern">tietosuojaselosteessa</A>.
            </p>
          ),
        },
        {
          h: "Oikeudet",
          body: (
            <p>
              Me omistamme palvelun, ohjelmiston ja tavaramerkin. Saat ei-yksinomaisen oikeuden käyttää palvelua niin kauan
              kuin tilaus on voimassa. Sinä omistat tietosi ja sisältösi. Me saamme oikeuden käyttää niitä vain palvelun
              toimittamiseksi sinulle.
            </p>
          ),
        },
        {
          h: "Voimassaolo ja irtisanominen",
          body: (
            <>
              <p>
                Tilaus on voimassa kuukausi kerrallaan, kunnes se irtisanotaan. Voit irtisanoa sen milloin tahansa
                hallintapaneelissa. Irtisanominen tulee voimaan sen kauden päättyessä, jonka olet maksanut, ja sinulla on
                pääsy palveluun kyseisen kauden loppuun. Jos tarjouksessa on erikseen sovittu sitoutumisajasta, sitä
                noudatetaan.
              </p>
              <p>
                Voimme irtisanoa sopimuksen 30 päivän irtisanomisajalla. Olennaisen sopimusrikkomuksen yhteydessä, kuten
                jos maksu on ilmoituksen jälkeen edelleen maksamatta tai palvelua käytetään lainvastaisesti, voimme sulkea
                pääsyn palveluun tai purkaa sopimuksen välittömästi.
              </p>
              <p>
                Vie tietosi palvelusta ennen kuin tili suljetaan. Tilin sulkemisen jälkeen poistamme ne
                tietojenkäsittelysopimuksessa kuvatulla tavalla.
              </p>
            </>
          ),
        },
        {
          h: "Vastuu ja vastuunrajoitus",
          body: (
            <>
              <p>
                Emme vastaa välillisistä vahingoista, kuten saamatta jääneestä voitosta, menetetyistä varauksista,
                tuplavarauksista, tietojen menetyksestä tai vieraiden ja muiden kolmansien osapuolten vaatimuksista. Emme
                myöskään vastaa varauskanavien, maksupalveluntarjoajien tai muiden kolmansien osapuolten virheistä tai
                käyttökatkoista emmekä vaikutusmahdollisuuksiemme ulkopuolella olevista seikoista.
              </p>
              <p>
                Kokonaisvastuumme kahdentoista kuukauden jakson aikana rajoittuu määrään, jonka olet maksanut meille
                tilausmaksuina vaatimuksen syntymistä edeltäneiden kahdentoista kuukauden aikana. Rajoituksia ei sovelleta,
                jos olemme toimineet tahallisesti tai törkeän huolimattomasti.
              </p>
              <p>
                Vastaat kolmansien osapuolten vaatimuksista, jotka johtuvat sisällöstäsi, vuokraustoiminnastasi tai näiden
                ehtojen rikkomisesta, ja korvaat meille niistä aiheutuvat vahingot.
              </p>
            </>
          ),
        },
        {
          h: "Ehtojen ja hintojen muutokset",
          body: (
            <p>
              Voimme muuttaa ehtoja ja hintoja. Sinulle epäedullisista muutoksista ilmoitetaan sähköpostitse tilin
              omistajalle vähintään 30 päivää ennen niiden voimaantuloa. Jos et hyväksy muutosta, voit irtisanoa sopimuksen
              ennen kuin muutos tulee voimaan. Jos jatkat palvelun käyttöä sen jälkeen, sovelletaan uusia ehtoja. Hyväksytyn
              tarjouksen hintoja ei muuteta sovitun sitoutumisajan aikana.
            </p>
          ),
        },
        {
          h: "Sovellettava laki ja riidat",
          body: (
            <>
              <p>
                Ehtoihin sovelletaan Norjan lakia. Riidat pyritään ensin ratkaisemaan neuvottelemalla. Jos se ei johda
                tulokseen, riidan ratkaisevat Norjan yleiset tuomioistuimet, ja oikeuspaikka on Oslon käräjäoikeus (Oslo
                tingrett).
              </p>
              <p>
                Yhteydenotot: <ContactRef locale="fi" email={company.email || null} />.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
