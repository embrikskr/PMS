import type { HelpText } from "../help-i18n";

const text: Record<string, HelpText> = {
  "opprett-konto-og-forste-enhet": {
    title: "Luo tili ja ensimmäinen kohde",
    intro: "Otamme uusia asiakkaita sopimuksen mukaan. Lähetät pyynnön ja saat henkilökohtaisen linkin tilin luomista varten.",
    steps: [
      "Valitse ”Tule asiakkaaksi” ja täytä nimesi, sähköpostiosoitteesi ja kohteidesi määrä.",
      "Otamme yhteyttä ja lähetämme sinulle linkin. Avaa se ja valitse salasana.",
      "Valitse hallintapaneelissa ”Uusi kohde”. Anna kohteelle nimi, osoite, makuuhuoneiden määrä ja vieraiden enimmäismäärä.",
      "Lisää sisään- ja uloskirjautumisaika. Niitä käytetään viesteissä ja vierasoppaassa.",
      "Jatka yhdistämällä kanavat, katso ”Yhdistä Airbnb, Booking.com ja Vrbo”.",
    ],
    tip: "Kohde on kaikki, minkä voi varata erikseen. Jos vuokraat samassa talossa asuntoa ja yksiötä kumpaakin erikseen, luot kaksi kohdetta.",
  },
  "koble-kanalene": {
    title: "Yhdistä Airbnb, Booking.com ja Vrbo",
    intro: "Yhdistämme kanavat yhdessä kanssasi, kun tili on luotu. Sen jälkeen kalenteri, hinnat ja saatavuus pysyvät samoina kaikissa kanavissa.",
    steps: [
      "Kerro meille, mitä kanavia käytät ja mitkä ilmoitukset kuuluvat mihinkin kohteeseen.",
      "Kirjaudu kanavan palveluun ja hyväksy yhteys, kun saat meiltä viestin.",
      "Yhdistämme jokaisen ilmoituksen oikeaan kohteeseen, ja tulevat varaukset haetaan kalenteriin.",
      "Käy kalenteri ja hinnat läpi ennen kuin alat muuttaa niitä täältä.",
    ],
    tip: "Käytätkö muitakin kanavia kuin näitä kolmea? Kerro meille, niin käymme ne läpi samalla.",
  },
  "inviter-teamet": {
    title: "Kutsu tiimisi",
    intro: "Voit antaa kollegoille, siivoojille ja kirjanpitäjälle pääsyn jakamatta salasanaasi.",
    steps: [
      "Valitse ”Asetukset” ja ”Tiimi ja roolit”.",
      "Kirjoita sähköpostiosoite ja valitse rooli, esimerkiksi ylläpitäjä, työntekijä tai siivooja.",
      "Henkilö saa kutsun sähköpostitse ja luo oman salasanansa.",
    ],
    tip: "Siivoojat näkevät vain omat tehtävänsä ja kohteet, jotka heidän on määrä siivota, eivät vieraita tai taloutta.",
  },
  "hvor-ofte-oppdateres-kalenderen": {
    title: "Kuinka usein kalenteri päivittyy?",
    intro: "Varaukset, hinnat ja saatavuus siirtyvät jatkuvasti Northguestin ja kanavien välillä.",
    sections: [
      { h: "Mitä tapahtuu, kun varaus saapuu?", p: "Varaus lisätään kalenteriin, ja päivät suljetaan muissa kanavissa." },
      { h: "Entä tuplavaraukset?", p: "Jos kaksi varausta kuitenkin menee päällekkäin, saat heti ilmoituksen, jotta ehdit selvittää asian ennen vieraiden saapumista." },
    ],
  },
  "blokker-datoer-for-eier": {
    title: "Sulje päivät omistajan käyttöön",
    intro: "Jos sinä tai omistaja käytätte kohdetta itse, sulje päivät kalenterissa, niin ne suljetaan kaikissa kanavissa.",
    steps: [
      "Avaa kalenteri ja valitse päivät vetämällä niiden yli.",
      "Valitse ”Sulje päivät” ja kirjoita halutessasi syy, esimerkiksi ”Omistajan käyttö”.",
      "Sulku lähetetään kaikkiin yhdistettyihin kanaviin.",
    ],
  },
  "velg-hvor-mye-los-skal-gjore": {
    title: "Valitse, kuinka paljon Polaris AI tekee itse",
    intro: "Polaris AI:ssa on kaksi tasoa: ”Ehdotus” ja ”Puoliautomaattinen”. Sinä päätät, kumpaa käytetään.",
    sections: [
      { h: "Ehdotus", p: "Polaris AI kirjoittaa luonnoksen jokaiseen vastaukseen ja kysyy aina ennen kuin mitään lähetetään. Näet luonnoksen Saapuneet-näkymässä ja painat ”Lähetä” tai muokkaat sitä ensin. Tämä on oletus." },
      { h: "Puoliautomaattinen", p: "Polaris AI vastaa itse yksinkertaisiin kysymyksiin, kuten sisäänkirjautumisesta, wifistä ja pysäköinnistä. Kaikki muu ja kaikki, mistä se on epävarma, jää odottamaan sinua." },
      { h: "Pois päältä", p: "Polaris AI ei kirjoita mitään. Viestipohjiesi automaattiset viestit lähetetään edelleen." },
    ],
    tip: "Polaris AI vastaa vain sen perusteella, mitä vierasoppaassasi ja talon säännöissäsi lukee. Jos se ei tiedä vastausta, se kertoo siitä eikä arvaa.",
  },
  "lag-en-velkomstmelding": {
    title: "Luo tervetuloviesti",
    intro: "Hyvä tervetuloviesti säästää sinut monelta kysymykseltä. Northguest lähettää sen automaattisesti ennen sisäänkirjautumista.",
    steps: [
      "Valitse ”Viestit” ja ”Viestipohjat”.",
      "Valitse ”Tervetuloa” ja kirjoita teksti. Käytä vieraan nimen ja sisäänkirjautumisajan kenttiä.",
      "Valitse, milloin viesti lähetetään, esimerkiksi kaksi päivää ennen saapumista klo 12.",
      "Tallenna. Viesti lähetetään automaattisesti vieraille, joilla on uusi varaus.",
    ],
  },
  "oversettelse-av-meldinger": {
    title: "Viestien kääntäminen",
    intro: "Jos vieras kirjoittaa toisella kielellä, näet Saapuneet-näkymässä sekä alkuperäisen viestin että käännöksen.",
    sections: [
      { h: "Kun vastaat", p: "Kirjoita suomeksi tavalliseen tapaan. Polaris AI kääntää vastauksen vieraan kielelle ennen lähettämistä, ja näet molemmat versiot." },
      { h: "Mitä kieliä?", p: "Polaris AI osaa useimmat suuret kielet, muun muassa englannin, saksan, ranskan, espanjan, hollannin, italian, puolan ja pohjoismaiset kielet." },
    ],
  },
  "aktiver-kortbetaling": {
    title: "Ota korttimaksut käyttöön",
    intro: "Korttimaksujen avulla suoraan varaavat vieraat voivat maksaa kortilla, Apple Paylla tai Google Paylla.",
    steps: [
      "Valitse ”Asetukset” ja ”Maksut”.",
      "Valitse ”Yhdistä Stripe” ja täytä Stripen palvelussa yrityksesi tiedot ja tilinumerosi.",
      "Kun Stripe on hyväksynyt tilin, ota korttimaksut käyttöön suoravaraussivullasi.",
    ],
    tip: "Korttimaksun kulut tulevat lisäksi, ja ne veloittaa Stripe. Northguest perii suoravarauksesta 1 % Start-tasolla, 0,5 % Proff-tasolla ja 0 % Byrå-tasolla.",
  },
  "nar-kommer-utbetalingen": {
    title: "Milloin tilitys tulee?",
    intro: "Se riippuu siitä, missä vieras on maksanut.",
    sections: [
      { h: "Airbnb, Booking.com ja Vrbo", p: "Kanavat tilittävät maksut omien sääntöjensä mukaan, usein sisäänkirjautumisen aikoihin. Northguest näyttää odotetun tilityksen varauskohtaisesti." },
      { h: "Suoravaraukset", p: "Korttimaksut tilitetään Stripestä tilillesi, yleensä muutaman arkipäivän kuluessa." },
    ],
  },
  "automatisk-vask-etter-utsjekk": {
    title: "Automaattinen siivous uloskirjautumisen jälkeen",
    intro: "Northguest voi luoda siivoustehtävän aina, kun vieras kirjautuu ulos, ja antaa sen oikealle siivoojalle.",
    steps: [
      "Valitse ”Siivous” ja ”Säännöt”.",
      "Valitse ”Uusi sääntö: siivous uloskirjautumisen yhteydessä” ja kohteet, joita se koskee.",
      "Valitse siivooja tai siivousyritys ja lisää tarkistuslista.",
      "Siivooja näkee tehtävän puhelimessaan ajankohdan ja tarkistuslistan kanssa.",
    ],
  },
  "gi-vaskebyraet-tilgang": {
    title: "Anna siivousyritykselle pääsy",
    intro: "Siivousyritys voi saada omat kirjautumistunnukset ja nähdä vain tehtävät, jotka sen on määrä tehdä.",
    steps: [
      "Valitse ”Asetukset” ja ”Tiimi ja roolit” ja valitse ”Kutsu”.",
      "Valitse rooli ”Siivooja” ja kirjoita yrityksen sähköpostiosoite.",
      "Valitse, mihin kohteisiin yrityksellä on pääsy.",
    ],
    tip: "Siivousyritys ei näe vieraiden nimiä, puhelinnumeroita eikä maksuja.",
  },
  "lag-en-sjekkliste": {
    title: "Luo tarkistuslista",
    intro: "Tarkistuslistojen ansiosta siivous tehdään joka kerta samalla tavalla tekijästä riippumatta.",
    steps: [
      "Valitse ”Siivous” ja ”Tarkistuslistat” ja valitse ”Uusi tarkistuslista”.",
      "Lisää kohdat, esimerkiksi ”Vaihda liinavaatteet” ja ”Täydennä kahvi”.",
      "Liitä tarkistuslista siivoussääntöön tai kohteeseen.",
    ],
  },
  "endre-abonnement": {
    title: "Muuta tilausta",
    intro: "Voit vaihtaa tilaustasoa tai muuttaa kohteiden määrää milloin haluat.",
    steps: [
      "Valitse ”Asetukset” ja ”Tilaus”.",
      "Jos sinulla on 1–3 kohdetta (Start), voit muuttaa määrää suoraan. Hinta on 13 € kohteelta kuukaudessa, ja se oikaistaan seuraavasta laskusta alkaen.",
      "Jos kohteita tulee enemmän kuin kolme, pyydä tarjous Proff- tai Byrå-tasosta.",
    ],
  },
  "last-ned-faktura": {
    title: "Lataa lasku",
    intro: "Kaikki laskut ovat Northguestissa, ja ne voi ladata PDF-tiedostoina.",
    steps: ["Valitse ”Asetukset” ja ”Tilaus”.", "Valitse ”Laskut” ja paina laskua, jonka haluat ladata."],
  },
  "slett-gjestedata": {
    title: "Poista vierastiedot",
    intro: "Vierailla on oikeus pyytää tietojensa poistamista.",
    steps: [
      "Hae vieras kohdasta ”Vieraat”.",
      "Pyydä vieraan tietojen poistamista. Nimi, yhteystiedot ja viestit poistetaan tai anonymisoidaan.",
      "Varaus säilytetään ilman henkilötietoja, koska Norjan kirjanpitolaki edellyttää, että myynti voidaan todentaa.",
    ],
    tip: "Lue lisää tietojen käsittelystä tietosuojaselosteesta.",
  },
};

export default text;
