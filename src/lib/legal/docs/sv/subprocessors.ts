import type { SubprocessorText } from "../../subprocessors";

const SCC = "EU:s standardavtalsklausuler (SCC)";

const text: Record<string, SubprocessorText> = {
  supabase: {
    entity: "Supabase Inc., USA",
    purpose: "Databas, fillagring och inloggning",
    data: "Allt som lagras i tjänsten: kundkonton, gäster, bokningar, meddelanden och betalningsstatus",
    location: "EU-region (data lagras i EU)",
    transfer: `${SCC} för eventuell supportåtkomst från länder utanför EU/EES`,
  },
  vercel: {
    entity: "Vercel Inc., USA",
    purpose: "Drift av webbplatsen och appen",
    data: "Förfrågningar till tjänsten (innehåll under överföring, IP-adresser och tekniska loggar)",
    location: "EU och globalt nätverk; behandling kan ske utanför EU/EES",
    transfer: SCC,
  },
  stripe: {
    entity: "Stripe Payments Europe Ltd., Irland",
    purpose: "Kortbetalning för abonnemang och direktbokningar samt utbetalning till uthyraren",
    data: "Namn, e-post, belopp och betalningsuppgifter. Kortnummer går direkt till Stripe och lagras aldrig hos oss",
    location: "EU och USA",
    transfer: SCC,
  },
  anthropic: {
    entity: "Anthropic PBC, USA",
    purpose: "AI-assistenten: förslag på svar, översättning och sammanfattning",
    data: "Meddelanden och bokningsuppgifter som behövs för att ta fram förslaget",
    location: "Behandling kan ske utanför EU/EES (USA)",
    transfer: SCC,
    condition: "Bara när AI-funktionerna används",
  },
  channex: {
    entity: "Channex.io",
    purpose: "Kanalsynk: bokningar, priser och tillgänglighet mot Airbnb, Booking.com och andra kanaler",
    data: "Bokningar med gästens namn och kontaktuppgifter samt meddelanden från kanalerna",
    location: "Se leverantörens personuppgiftsbiträdesavtal",
    transfer: `${SCC} där behandling sker utanför EU/EES`,
    condition: "Bara när kanalsynk via Channex är ansluten. Kalenderlänkar (iCal) hämtas direkt från kanalerna utan Channex",
  },
  email: {
    entity: "Resend Inc., USA, eller ActiveCampaign LLC (Postmark), USA. En av dem används",
    purpose: "Utskick av e-post: bekräftelser till gäster, aviseringar och formulär från webbplatsen",
    data: "E-postadress, namn och innehållet i e-postmeddelandet",
    location: "Behandling kan ske utanför EU/EES (USA)",
    transfer: SCC,
  },
  sentry: {
    entity: "Functional Software Inc., USA",
    purpose: "Felrapportering, så att vi upptäcker och rättar fel",
    data: "Tekniska felmeddelanden. Vi skickar inte avsiktligt namn, e-post eller meddelandeinnehåll, men ett felmeddelande kan i undantagsfall innehålla sådana uppgifter",
    location: "Behandling kan ske utanför EU/EES (USA)",
    transfer: SCC,
    condition: "Bara när felrapportering är aktiverad hos oss",
  },
  seam: {
    entity: "Seam Labs Inc., USA",
    purpose: "Smartlås: skapar och tar bort dörrkoder för vistelser",
    data: "Namn på kodinnehavaren (gäst eller städare), tidsperiod och dörrkod",
    location: "Behandling kan ske utanför EU/EES (USA)",
    transfer: SCC,
    condition: "Bara när kunden har anslutit smartlås via Seam",
  },
  nuki: {
    entity: "Nuki Home Solutions GmbH, Österrike",
    purpose: "Smartlås: skapar och tar bort dörrkoder för vistelser",
    data: "Namn på kodinnehavaren (gäst eller städare), tidsperiod och dörrkod",
    location: "EU",
    condition: "Bara när kunden har anslutit ett Nuki-lås",
  },
  twilio: {
    entity: "Twilio Ireland Ltd., Irland / Twilio Inc., USA",
    purpose: "Sms till och från gäster",
    data: "Telefonnummer och innehållet i meddelandet",
    location: "Behandling kan ske utanför EU/EES (USA)",
    transfer: SCC,
    condition: "Bara när sms är inställt. Används inte som standard",
  },
  vipps: {
    entity: "Vipps MobilePay AS, Norge",
    purpose: "Betalning med Vipps och MobilePay",
    data: "Telefonnummer, namn och belopp",
    location: "EU/EES",
    condition: "Bara när mobilbetalning är aktiverad",
  },
  met: {
    name: "Norska meteorologiska institutet (MET)",
    entity: "Meteorologisk institutt, Norge",
    purpose: "Väderdata för prissättning och drift (till exempel frost- och snövarningar)",
    data: "Inga personuppgifter. Bara fastighetens ungefärliga position",
    location: "Norge",
    condition: "Bara när väder används i prissättning eller stugdrift",
  },
};

export default text;
