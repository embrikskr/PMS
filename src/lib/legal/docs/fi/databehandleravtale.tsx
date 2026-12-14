import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";
import { listSubprocessors, SUBPROCESSOR_NOTICE_DAYS } from "@/lib/legal/subprocessors";


/** Liten forbokstav midt i en setning, men ikke for forkortelser som AI og SMS. */
const lowerFirst = (t: string) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  const subs = listSubprocessors("fi").filter((s) => s.personalData);
  return (
    <LegalDoc
      locale="fi"
      title="Tietojenkäsittelysopimus"
      print
      intro={
        <>
          <p>
            Tässä sopimuksessa sovitaan siitä, miten {name} käsittelee henkilötietoja asiakkaan lukuun yleisen
            tietosuoja-asetuksen (GDPR) 28 artiklan mukaisesti. Asiakas on vieraitaan koskevien tietojen rekisterinpitäjä. Me
            olemme henkilötietojen käsittelijä.
          </p>
          <p className="mt-4 text-base">
            Sopimus on osa <A href="/vilkar">ehtoja</A>, ja sitä sovelletaan siitä alkaen, kun asiakas ottaa palvelun
            käyttöön. Sopimus on voimassa ilman allekirjoitusta.
          </p>
        </>
      }
      sections={[
        {
          h: "Osapuolet",
          body: (
            <>
              <p>
                <strong>Rekisterinpitäjä:</strong> asiakas eli yritys tai henkilö, joka on luonut tilin palveluun{" "}
                {company.product} (”asiakas”).
              </p>
              <p>
                <strong>Henkilötietojen käsittelijä:</strong> {supplierIdentity("fi")} (”toimittaja”, ”me”).
              </p>
              <p>
                Asiakkaan omia käyttäjiä ja laskutusta koskevien tietojen osalta toimittaja on itse rekisterinpitäjä. Tämä on
                kuvattu <A href="/personvern">tietosuojaselosteessa</A>, eikä se kuulu tämän sopimuksen piiriin.
              </p>
            </>
          ),
        },
        {
          h: "Tarkoitus ja kesto",
          body: (
            <>
              <p>
                Käsittelemme henkilötietoja vain toimittaaksemme palvelun asiakkaalle: varausten ja kalenterin hallinta,
                kanavasynkronointi, viestit vieraille ja vierailta, suoravarausten maksut, siivouksen ja kulunhallinnan
                kaltaisten tehtävien hoitaminen, tekoälyn ehdotukset silloin, kun asiakas käyttää niitä, sekä virheiden
                korjaaminen, tietoturva ja varmuuskopiointi.
              </p>
              <p>Käsittely kestää niin kauan kuin asiakkaalla on tili ja kunnes tiedot on poistettu kohdan 13 mukaisesti.</p>
            </>
          ),
        },
        {
          h: "Rekisteröidyt ja tiedot",
          body: (
            <>
              <p>
                <strong>Rekisteröityjen ryhmät:</strong> asiakkaan vieraat ja heidän matkaseuralaisensa, jotka asiakas
                kirjaa palveluun, sekä henkilöt, jotka asiakas lisää omistajina, siivoojina tai muina yhteistyökumppaneina.
              </p>
              <p>
                <strong>Tietotyypit:</strong>
              </p>
              <UL
                items={[
                  "Nimi, sähköpostiosoite, puhelinnumero, maa ja kieli",
                  "Varaukset: päivämäärät, vieraiden määrä, summa, maksun tila ja varauskanava",
                  "Asiakkaan ja vieraan väliset viestit sekä muistiinpanot, jotka asiakas kirjoittaa vieraasta",
                  "Ovikoodit ja ajanjaksot, kun älylukko on käytössä",
                  "Vieraiden arvostelut",
                ]}
              />
              <p>
                Palvelua ei ole tarkoitettu erityisiin henkilötietoryhmiin kuuluville tiedoille (kuten terveystiedoille).
                Asiakas ei saa lisätä tällaisia tietoja muutoin kuin siltä osin kuin vieras itse kirjoittaa niitä viestiin.
                Korttinumerot käsittelee maksupalveluntarjoaja, eikä niitä tallenneta meillä.
              </p>
            </>
          ),
        },
        {
          h: "Ohjeet",
          body: (
            <>
              <p>
                Käsittelemme tietoja vain asiakkaan dokumentoitujen ohjeiden mukaisesti. Ohjeet muodostuvat ehdoista, tästä
                sopimuksesta sekä siitä, miten asiakas käyttää palvelua ja mitä asetuksia asiakas siinä valitsee. Emme käytä
                vierastietoja omiin tarkoituksiimme emmekä myy niitä.
              </p>
              <p>
                Jos katsomme, että ohje on tietosuojasääntelyn vastainen, ilmoitamme siitä asiakkaalle. Jos meidän on lain
                nojalla käsiteltävä tietoja muulla tavalla, ilmoitamme siitä asiakkaalle ensin, siltä osin kuin laki sen
                sallii.
              </p>
            </>
          ),
        },
        {
          h: "Asiakkaan vastuu",
          body: (
            <p>
              Asiakas vastaa siitä, että käsittelylle on oikeusperuste, vieraidensa informoinnista sekä siitä, että asiakkaan
              lisäämät tiedot ovat oikeita ja tarpeellisia. Asiakas päättää itse, kenellä sen omassa toiminnassa on pääsy
              palveluun.
            </p>
          ),
        },
        {
          h: "Salassapitovelvollisuus",
          body: (
            <p>
              Tietoihin on pääsy vain henkilöillä, jotka tarvitsevat sitä palvelun toimittamiseksi. Heitä sitoo sopimukseen
              tai lakiin perustuva salassapitovelvollisuus. Salassapitovelvollisuus on voimassa myös sopimuksen päättymisen
              jälkeen.
            </p>
          ),
        },
        {
          h: "Tietoturva",
          body: (
            <>
              <p>Toteutamme riskiin nähden asianmukaiset toimenpiteet yleisen tietosuoja-asetuksen 32 artiklan mukaisesti. Tällä hetkellä niitä ovat muun muassa:</p>
              <UL
                items={[
                  "Salattu tiedonsiirto (TLS) selaimen, palvelun ja alihankkijoiden välillä",
                  "Tietokannan salattu tallennus tietokantatoimittajan palvelussa",
                  "Asiakkaiden erottelu tietokannassa (rivitason suojaus), jolloin asiakas näkee vain omat tietonsa",
                  "Rooleihin perustuva pääsynhallinta asiakkaan käyttäjille. Vierastietojen vienti ja poisto on varattu omistajalle ja ylläpitäjälle",
                  "Salasanat tallennetaan vain suolattuina tiivisteinä kirjautumispalvelun toimittajan palvelussa",
                  "Tietokannan päivittäiset varmuuskopiot tietokantatoimittajan palvelussa",
                  "Loki vierastietojen viennistä ja poistosta",
                ]}
              />
              <p>
                Emme takaa käytettävyysaikaa emmekä palautusaikaa. Toimenpiteet voivat muuttua ajan mittaan, mutta
                tietoturvan taso ei saa heiketä.
              </p>
            </>
          ),
        },
        {
          h: "Alihankkijat",
          body: (
            <>
              <p>
                Asiakas antaa meille yleisen luvan käyttää alihankkijoita (henkilötietojen alikäsittelijöitä). Teemme
                jokaisen kanssa tietojenkäsittelysopimuksen, jossa velvoitteet ovat vähintään yhtä tiukat kuin tässä, ja
                vastaamme asiakkaalle niiden toiminnasta.
              </p>
              <p>Alihankkijat sopimuksen tekohetkellä:</p>
              <UL
                items={subs.map((s) => (
                  <>
                    <strong>{s.name}</strong> ({s.entity}): {lowerFirst(s.purpose)}.{" "}
                    {s.condition ? `${s.condition}.` : ""}
                  </>
                ))}
              />
              <p>
                Ajantasainen luettelo on <A href="/underleverandorer">alihankkijoita koskevalla sivulla</A>. Ilmoitamme
                asiakkaalle sähköpostitse vähintään {SUBPROCESSOR_NOTICE_DAYS} päivää ennen kuin uusi alihankkija otetaan
                käyttöön tai alihankkija vaihdetaan toiseen. Asiakas voi vastustaa muutosta määräajan kuluessa. Jos
                ratkaisua ei löydy, asiakas voi irtisanoa palvelun päättymään muutoksen voimaantulohetkellä.
              </p>
            </>
          ),
        },
        {
          h: "Siirrot EU/ETA-alueen ulkopuolisiin maihin",
          body: (
            <p>
              Tietokanta sijaitsee EU:ssa. Jotkin alihankkijat voivat käsitellä tietoja EU/ETA-alueen ulkopuolella, erityisesti
              Yhdysvalloissa. Tämä koskee muun muassa tekoälytoimittajaa ja sähköpostipalvelun toimittajaa. Tällainen siirto
              tehdään vain yleisen tietosuoja-asetuksen V luvun mukaisella pätevällä siirtoperusteella, kuten EU:n
              vakiolausekkeilla (SCC) tai tietosuojan riittävyyttä koskevalla päätöksellä. Se, mitä toimittajia tämä koskee,
              käy ilmi alihankkijaluettelosta.
            </p>
          ),
        },
        {
          h: "Asiakkaan avustaminen",
          body: (
            <>
              <p>
                Asiakas voi itse hakea ja poistaa vierasta koskevat tiedot hallintapaneelissa: vieraan sivulla ovat toiminnot
                ”Vie tiedot” ja ”Poista/anonymisoi vieras”. Varaukset ja summat säilytetään anonymisoituina, koska Norjan
                kirjanpitolaki (bokføringsloven) edellyttää kirjanpitoaineiston säilyttämistä viiden vuoden ajan.
              </p>
              <p>
                Jos saamme suoraan vieraalta pyynnön, joka koskee pääsyä tietoihin, tietojen oikaisemista tai poistamista,
                välitämme sen asiakkaalle ilman aiheetonta viivytystä emmekä vastaa siihen itse asiakkaan puolesta. Avustamme
                myös kohtuullisessa määrin tietosuojaa koskevassa vaikutustenarvioinnissa ja Norjan tietosuojaviranomaisen
                (Datatilsynet) ennakkokuulemisessa, kun asiakas sitä tarvitsee.
              </p>
            </>
          ),
        },
        {
          h: "Tietoturvaloukkaukset",
          body: (
            <p>
              Jos havaitsemme henkilötietojen tietoturvaloukkauksen, joka koskee asiakkaan tietoja, ilmoitamme siitä
              asiakkaalle ilman aiheetonta viivytystä saatuamme sen tietoomme. Ilmoitus lähetetään tilin omistajan
              sähköpostiosoitteeseen, ja siinä kerrotaan, mitä on tapahtunut, mitä tietoja ja suunnilleen kuinka montaa
              rekisteröityä loukkaus koskee, todennäköiset seuraukset sekä se, mitä olemme tehneet ja mitä ehdotamme
              tehtäväksi. Asiakas tekee ilmoituksen Norjan tietosuojaviranomaiselle (Datatilsynet) ja rekisteröidyille silloin, kun sitä vaaditaan.
            </p>
          ),
        },
        {
          h: "Dokumentaatio ja auditointi",
          body: (
            <p>
              Annamme asiakkaalle tiedot, joita tarvitaan sen osoittamiseksi, että yleisen tietosuoja-asetuksen 28 artiklan
              velvoitteet on täytetty. Asiakas voi pyytää auditointia kerran vuodessa tai useammin, jos kyse on
              yksittäisestä tietoturvaloukkauksesta. Auditoinnista sovitaan vähintään 30 päivää etukäteen, ja se tehdään
              tavanomaisena työaikana ja niin, etteivät muiden asiakkaiden tiedot tule saataville. Kumpikin osapuoli vastaa
              omista kustannuksistaan. Alihankkijoiden auditointi tapahtuu niiden omien raporttien ja sertifiointien kautta.
            </p>
          ),
        },
        {
          h: "Tietojen poistaminen ja palauttaminen",
          body: (
            <>
              <p>
                Asiakas voi milloin tahansa viedä tietonsa hallintapaneelista. Kun sopimus päättyy, asiakas voi pyytää, että
                tiedot poistetaan tai luovutetaan asiakkaalle. Poistamme asiakkaan vierastiedot viimeistään 90 päivän
                kuluttua tilin sulkemisesta, ellei laki velvoita meitä säilyttämään niitä pidempään.
              </p>
              <p>
                Varmuuskopiot korvataan uusilla tietokantatoimittajan tavanomaisen käytännön mukaisesti, eikä niitä sitä
                ennen käytetä muuhun kuin tietojen palauttamiseen.
              </p>
            </>
          ),
        },
        {
          h: "Vastuu, voimassaolo ja sovellettava laki",
          body: (
            <>
              <p>
                Ehtojen vastuunrajoitusta sovelletaan myös tähän sopimukseen siltä osin kuin laki sen sallii. Se ei rajoita
                rekisteröityjen yleisen tietosuoja-asetuksen 82 artiklan mukaisia oikeuksia.
              </p>
              <p>
                Sopimus on voimassa niin kauan kuin käsittelemme henkilötietoja asiakkaan lukuun. Jos tämä sopimus ja ehdot
                ovat henkilötietojen käsittelyn osalta ristiriidassa, sovelletaan ensisijaisesti tätä sopimusta. Sopimukseen
                sovelletaan Norjan lakia, ja oikeuspaikka on sama kuin ehdoissa.
              </p>
              <p>
                Sopimusta koskevat kysymykset: <ContactRef locale="fi" email={contact} />.
              </p>
            </>
          ),
        },
      ]}
      after={
        <div className="mt-14 hidden print:block">
          <p className="text-sm text-ink/80">
            Sopimus on voimassa ilman allekirjoitusta. Alla olevia kenttiä voivat käyttää asiakkaat, jotka haluavat
            allekirjoitetun kappaleen.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-10 text-sm">
            <div>
              <p className="font-semibold">Rekisterinpitäjä (asiakas)</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Paikka, päivämäärä ja allekirjoitus</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Nimi, yritys ja yritystunnus</p>
            </div>
            <div>
              <p className="font-semibold">Henkilötietojen käsittelijä{company.legalName ? ` (${company.legalName})` : ""}</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Paikka, päivämäärä ja allekirjoitus</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Nimi ja asema</p>
            </div>
          </div>
        </div>
      }
    />
  );
}
