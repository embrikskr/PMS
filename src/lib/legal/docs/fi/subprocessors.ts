import type { SubprocessorText } from "../../subprocessors";

const SCC = "EU:n vakiolausekkeet (SCC)";

const text: Record<string, SubprocessorText> = {
  supabase: {
    entity: "Supabase Inc., Yhdysvallat",
    purpose: "Tietokanta, tiedostojen tallennus ja kirjautuminen",
    data: "Kaikki palveluun tallennettu: asiakastilit, vieraat, varaukset, viestit ja maksun tila",
    location: "EU-alue (tiedot tallennetaan EU:ssa)",
    transfer: `${SCC} mahdollista tukipääsyä varten EU/ETA-alueen ulkopuolisista maista`,
  },
  vercel: {
    entity: "Vercel Inc., Yhdysvallat",
    purpose: "Verkkosivuston ja sovelluksen tekninen ylläpito",
    data: "Palveluun tulevat pyynnöt (siirrettävä sisältö, IP-osoitteet ja tekniset lokit)",
    location: "EU ja maailmanlaajuinen verkko; käsittely voi tapahtua EU/ETA-alueen ulkopuolella",
    transfer: SCC,
  },
  stripe: {
    entity: "Stripe Payments Europe Ltd., Irlanti",
    purpose: "Tilausten ja suoravarausten korttimaksut sekä tilitykset vuokranantajalle",
    data: "Nimi, sähköpostiosoite, summa ja maksutiedot. Korttinumero menee suoraan Stripelle, eikä sitä koskaan tallenneta meillä",
    location: "EU ja Yhdysvallat",
    transfer: SCC,
  },
  anthropic: {
    entity: "Anthropic PBC, Yhdysvallat",
    purpose: "Tekoälyavustaja: vastausehdotukset, käännökset ja yhteenvedot",
    data: "Viestit ja varaustiedot, joita ehdotuksen laatimiseen tarvitaan",
    location: "Käsittely voi tapahtua EU/ETA-alueen ulkopuolella (Yhdysvallat)",
    transfer: SCC,
    condition: "Vain kun tekoälytoimintoja käytetään",
  },
  channex: {
    entity: "Channex.io",
    purpose: "Kanavasynkronointi: varaukset, hinnat ja saatavuus Airbnb:n, Booking.comin ja muiden kanavien kanssa",
    data: "Varaukset, joissa on vieraan nimi ja yhteystiedot, sekä kanavista tulevat viestit",
    location: "Katso toimittajan tietojenkäsittelysopimus",
    transfer: `${SCC}, kun käsittely tapahtuu EU/ETA-alueen ulkopuolella`,
    condition: "Vain kun kanavasynkronointi Channexin kautta on yhdistetty. Kalenterilinkit (iCal) haetaan suoraan kanavista ilman Channexia",
  },
  email: {
    entity: "Resend Inc., Yhdysvallat, tai ActiveCampaign LLC (Postmark), Yhdysvallat. Käytössä on toinen niistä",
    purpose: "Sähköpostin lähettäminen: vahvistukset vieraille, ilmoitukset ja verkkosivuston lomakkeet",
    data: "Sähköpostiosoite, nimi ja sähköpostin sisältö",
    location: "Käsittely voi tapahtua EU/ETA-alueen ulkopuolella (Yhdysvallat)",
    transfer: SCC,
  },
  sentry: {
    entity: "Functional Software Inc., Yhdysvallat",
    purpose: "Virheilmoitukset, jotta havaitsemme ja korjaamme virheet",
    data: "Tekniset virheilmoitukset. Emme lähetä tarkoituksella nimiä, sähköpostiosoitteita tai viestien sisältöä, mutta virheilmoitus voi poikkeuksellisesti sisältää tällaisia tietoja",
    location: "Käsittely voi tapahtua EU/ETA-alueen ulkopuolella (Yhdysvallat)",
    transfer: SCC,
    condition: "Vain kun virheilmoitukset ovat meillä käytössä",
  },
  seam: {
    entity: "Seam Labs Inc., Yhdysvallat",
    purpose: "Älylukko: luo ja poistaa oleskelujen ovikoodit",
    data: "Koodin haltijan nimi (vieras tai siivooja), ajanjakso ja ovikoodi",
    location: "Käsittely voi tapahtua EU/ETA-alueen ulkopuolella (Yhdysvallat)",
    transfer: SCC,
    condition: "Vain kun asiakas on yhdistänyt älylukon Seamin kautta",
  },
  nuki: {
    entity: "Nuki Home Solutions GmbH, Itävalta",
    purpose: "Älylukko: luo ja poistaa oleskelujen ovikoodit",
    data: "Koodin haltijan nimi (vieras tai siivooja), ajanjakso ja ovikoodi",
    location: "EU",
    condition: "Vain kun asiakas on yhdistänyt Nuki-lukon",
  },
  twilio: {
    entity: "Twilio Ireland Ltd., Irlanti / Twilio Inc., Yhdysvallat",
    purpose: "Tekstiviestit vieraille ja vierailta",
    data: "Puhelinnumero ja viestin sisältö",
    location: "Käsittely voi tapahtua EU/ETA-alueen ulkopuolella (Yhdysvallat)",
    transfer: SCC,
    condition: "Vain kun tekstiviestit on otettu käyttöön. Ei oletuksena käytössä",
  },
  vipps: {
    entity: "Vipps MobilePay AS, Norja",
    purpose: "Maksaminen Vippsillä ja MobilePaylla",
    data: "Puhelinnumero, nimi ja summa",
    location: "EU/ETA",
    condition: "Vain kun mobiilimaksaminen on otettu käyttöön",
  },
  met: {
    name: "Norjan ilmatieteen laitos (MET)",
    entity: "Meteorologisk institutt, Norja",
    purpose: "Säätiedot hinnoittelua ja kohteiden hoitoa varten (esimerkiksi pakkas- ja lumivaroitukset)",
    data: "Ei henkilötietoja. Vain kohteen likimääräinen sijainti",
    location: "Norja",
    condition: "Vain kun säätietoja käytetään hinnoittelussa tai mökkien hoidossa",
  },
};

export default text;
