import type { SubprocessorText } from "../../subprocessors";

const SCC = "EU-Kommissionens standardkontraktbestemmelser (SCC)";

const text: Record<string, SubprocessorText> = {
  supabase: {
    entity: "Supabase Inc., USA",
    purpose: "Database, fillagring og login",
    data: "Alt, der gemmes i tjenesten: kundekonti, gæster, bookinger, beskeder og betalingsstatus",
    location: "EU-region (data gemmes i EU)",
    transfer: `${SCC} ved eventuel supportadgang fra lande uden for EU/EØS`,
  },
  vercel: {
    entity: "Vercel Inc., USA",
    purpose: "Drift af hjemmesiden og appen",
    data: "Forespørgsler til tjenesten (indhold under overførsel, IP-adresser og tekniske logfiler)",
    location: "EU og globalt netværk; behandling kan ske uden for EU/EØS",
    transfer: SCC,
  },
  stripe: {
    entity: "Stripe Payments Europe Ltd., Irland",
    purpose: "Kortbetaling for abonnement og direkte bookinger samt udbetaling til udlejeren",
    data: "Navn, e-mail, beløb og betalingsoplysninger. Kortnummeret går direkte til Stripe og gemmes aldrig hos os",
    location: "EU og USA",
    transfer: SCC,
  },
  anthropic: {
    entity: "Anthropic PBC, USA",
    purpose: "AI-assistenten: forslag til svar, oversættelse og opsummering",
    data: "Beskeder og bookingoplysninger, der er nødvendige for at lave forslaget",
    location: "Behandling kan ske uden for EU/EØS (USA)",
    transfer: SCC,
    condition: "Kun når AI-funktionerne bruges",
  },
  channex: {
    entity: "Channex.io",
    purpose: "Kanalsynkronisering: bookinger, priser og tilgængelighed over for Airbnb, Booking.com og andre kanaler",
    data: "Bookinger med gæstens navn og kontaktoplysninger samt beskeder fra kanalerne",
    location: "Se leverandørens databehandleraftale",
    transfer: `${SCC}, hvor behandling sker uden for EU/EØS`,
    condition: "Kun når kanalsynkronisering via Channex er tilsluttet. Kalenderlinks (iCal) hentes direkte fra kanalerne uden Channex",
  },
  email: {
    entity: "Resend Inc., USA, eller ActiveCampaign LLC (Postmark), USA. Én af dem er i brug",
    purpose: "Udsendelse af e-mail: bekræftelser til gæster, notifikationer og formularer fra hjemmesiden",
    data: "E-mailadresse, navn og indholdet i e-mailen",
    location: "Behandling kan ske uden for EU/EØS (USA)",
    transfer: SCC,
  },
  sentry: {
    entity: "Functional Software Inc., USA",
    purpose: "Fejlovervågning, så vi opdager og retter fejl",
    data: "Tekniske fejlmeddelelser. Vi sender ikke navn, e-mail eller beskedindhold med vilje, men en fejlmeddelelse kan undtagelsesvis indeholde sådanne oplysninger",
    location: "Behandling kan ske uden for EU/EØS (USA)",
    transfer: SCC,
    condition: "Kun når fejlovervågning er slået til hos os",
  },
  seam: {
    entity: "Seam Labs Inc., USA",
    purpose: "Smartlås: opretter og fjerner dørkoder til ophold",
    data: "Navn på kodeindehaveren (gæst eller rengøringshjælp), tidsrum og dørkode",
    location: "Behandling kan ske uden for EU/EØS (USA)",
    transfer: SCC,
    condition: "Kun når kunden har tilsluttet smartlås via Seam",
  },
  nuki: {
    entity: "Nuki Home Solutions GmbH, Østrig",
    purpose: "Smartlås: opretter og fjerner dørkoder til ophold",
    data: "Navn på kodeindehaveren (gæst eller rengøringshjælp), tidsrum og dørkode",
    location: "EU",
    condition: "Kun når kunden har tilsluttet en Nuki-lås",
  },
  twilio: {
    entity: "Twilio Ireland Ltd., Irland / Twilio Inc., USA",
    purpose: "Sms til og fra gæster",
    data: "Telefonnummer og indholdet i beskeden",
    location: "Behandling kan ske uden for EU/EØS (USA)",
    transfer: SCC,
    condition: "Kun når sms er sat op. Ikke i brug som standard",
  },
  vipps: {
    entity: "Vipps MobilePay AS, Norge",
    purpose: "Betaling med Vipps og MobilePay",
    data: "Telefonnummer, navn og beløb",
    location: "EU/EØS",
    condition: "Kun når mobilbetaling er slået til",
  },
  met: {
    name: "Meteorologisk institutt (MET), det norske meteorologiske institut",
    entity: "Meteorologisk institutt, Norge",
    purpose: "Vejrdata til prissætning og drift (for eksempel varsel om frost og sne)",
    data: "Ingen personoplysninger. Kun ejendommens omtrentlige position",
    location: "Norge",
    condition: "Kun når vejr bruges i prissætning eller hyttedrift",
  },
};

export default text;
