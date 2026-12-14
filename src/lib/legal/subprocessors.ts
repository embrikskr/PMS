/**
 * Underleverandører (underdatabehandlere) som behandler personopplysninger for oss.
 * Vises på /underleverandorer og i databehandleravtalen. Hold listen lik det koden faktisk bruker:
 * legg til her FØR en ny leverandør tas i bruk, og varsle kundene (se databehandleravtalen pkt. 8).
 */
import type { Locale } from "@/i18n/config";
import { features } from "@/lib/features";
import { subprocessorText } from "./docs/subprocessor-text";

/** Tekstfeltene som oversettes per språk (resten er like på alle språk). */
export type SubprocessorText = Pick<Subprocessor, "entity" | "purpose" | "data" | "location"> & { transfer?: string; condition?: string; name?: string };

export type SubprocessorUse =
  /** Brukes for alle kunder. */
  | "always"
  /** Brukes bare når kunden (eller vi) har slått på funksjonen. */
  | "optional";

export interface Subprocessor {
  id: string;
  name: string;
  /** Juridisk enhet og land, så langt vi kjenner det. */
  entity: string;
  purpose: string;
  /** Hvilke personopplysninger leverandøren behandler. */
  data: string;
  /** Hvor behandlingen skjer. */
  location: string;
  /** Overføringsgrunnlag når behandling kan skje utenfor EU/EØS. */
  transfer?: string;
  use: SubprocessorUse;
  /** Når leverandøren brukes (for valgfrie). */
  condition?: string;
  /** false = ingen personopplysninger: står i listen for åpenhet. */
  personalData: boolean;
}

const SCC = "EUs standard personvernbestemmelser (SCC)";

const ALL: (Subprocessor & { hidden?: boolean })[] = [
  {
    id: "supabase",
    name: "Supabase",
    entity: "Supabase Inc., USA",
    purpose: "Database, fillagring og innlogging",
    data: "Alt som lagres i tjenesten: kundekontoer, gjester, bookinger, meldinger og betalingsstatus",
    location: "EU-region (data lagres i EU)",
    transfer: `${SCC} for eventuell støttetilgang fra land utenfor EU/EØS`,
    use: "always",
    personalData: true,
  },
  {
    id: "vercel",
    name: "Vercel",
    entity: "Vercel Inc., USA",
    purpose: "Drift av nettsiden og appen",
    data: "Forespørsler til tjenesten (innhold i transitt, IP-adresser og tekniske logger)",
    location: "EU og globalt nettverk; behandling kan skje utenfor EU/EØS",
    transfer: SCC,
    use: "always",
    personalData: true,
  },
  {
    id: "stripe",
    name: "Stripe",
    entity: "Stripe Payments Europe Ltd., Irland",
    purpose: "Kortbetaling for abonnement og direktebookinger, og utbetaling til utleier",
    data: "Navn, e-post, beløp og betalingsopplysninger. Kortnummer går rett til Stripe og lagres aldri hos oss",
    location: "EU og USA",
    transfer: SCC,
    use: "always",
    personalData: true,
  },
  {
    id: "anthropic",
    name: "Anthropic (Claude)",
    entity: "Anthropic PBC, USA",
    purpose: "AI-assistenten: forslag til svar, oversettelse og oppsummering",
    data: "Meldinger og bookingopplysninger som trengs for å lage forslaget",
    location: "Behandling kan skje utenfor EU/EØS (USA)",
    transfer: SCC,
    use: "optional",
    condition: "Bare når AI-funksjonene brukes",
    personalData: true,
  },
  {
    id: "channex",
    name: "Channex",
    entity: "Channex.io",
    purpose: "Kanalsynk: bookinger, priser og tilgjengelighet mot Airbnb, Booking.com og andre kanaler",
    data: "Bookinger med gjestens navn og kontaktopplysninger, og meldinger fra kanalene",
    location: "Se leverandørens databehandleravtale",
    transfer: `${SCC} der behandling skjer utenfor EU/EØS`,
    use: "optional",
    condition: "Bare når kanalsynk via Channex er koblet til. Kalenderlenker (iCal) hentes direkte fra kanalene uten Channex",
    personalData: true,
  },
  {
    id: "email",
    name: "Resend eller Postmark",
    entity: "Resend Inc., USA, eller ActiveCampaign LLC (Postmark), USA. Én av dem er i bruk",
    purpose: "Utsending av e-post: bekreftelser til gjester, varsler og skjema fra nettsiden",
    data: "E-postadresse, navn og innholdet i e-posten",
    location: "Behandling kan skje utenfor EU/EØS (USA)",
    transfer: SCC,
    use: "always",
    personalData: true,
  },
  {
    id: "sentry",
    name: "Sentry",
    entity: "Functional Software Inc., USA",
    purpose: "Feilvarsling, slik at vi oppdager og retter feil",
    data: "Tekniske feilmeldinger. Vi sender ikke navn, e-post eller meldingsinnhold med vilje, men en feilmelding kan unntaksvis inneholde slike opplysninger",
    location: "Behandling kan skje utenfor EU/EØS (USA)",
    transfer: SCC,
    use: "optional",
    condition: "Bare når feilvarsling er slått på hos oss",
    personalData: true,
  },
  {
    id: "seam",
    name: "Seam",
    entity: "Seam Labs Inc., USA",
    purpose: "Smartlås: lager og fjerner dørkoder for opphold",
    data: "Navn på kodeinnehaver (gjest eller renholder), tidsrom og dørkode",
    location: "Behandling kan skje utenfor EU/EØS (USA)",
    transfer: SCC,
    use: "optional",
    condition: "Bare når kunden har koblet til smartlås via Seam",
    personalData: true,
  },
  {
    id: "nuki",
    name: "Nuki",
    entity: "Nuki Home Solutions GmbH, Østerrike",
    purpose: "Smartlås: lager og fjerner dørkoder for opphold",
    data: "Navn på kodeinnehaver (gjest eller renholder), tidsrom og dørkode",
    location: "EU",
    use: "optional",
    condition: "Bare når kunden har koblet til Nuki-lås",
    personalData: true,
  },
  {
    id: "twilio",
    name: "Twilio",
    entity: "Twilio Ireland Ltd., Irland / Twilio Inc., USA",
    purpose: "SMS til og fra gjester",
    data: "Telefonnummer og innholdet i meldingen",
    location: "Behandling kan skje utenfor EU/EØS (USA)",
    transfer: SCC,
    use: "optional",
    condition: "Bare når SMS er satt opp. Ikke i bruk som standard",
    personalData: true,
  },
  {
    id: "vipps",
    name: "Vipps MobilePay",
    entity: "Vipps MobilePay AS, Norge",
    purpose: "Betaling med Vipps og MobilePay",
    data: "Telefonnummer, navn og beløp",
    location: "EU/EØS",
    use: "optional",
    condition: "Bare når mobilbetaling er slått på",
    personalData: true,
    hidden: !features.vipps,
  },
  {
    id: "met",
    name: "Meteorologisk institutt (MET)",
    entity: "Meteorologisk institutt, Norge",
    purpose: "Værdata til prising og drift (for eksempel frost- og snøvarsel)",
    data: "Ingen personopplysninger. Bare eiendommens omtrentlige posisjon",
    location: "Norge",
    use: "optional",
    condition: "Bare når vær brukes i prising eller hyttedrift",
    personalData: false,
  },
];

/** Listen som vises, på valgt språk (norsk er originalen, se ./docs/<språk>/subprocessors.ts). Leverandører bak skjulte funksjoner (f.eks. mobilbetaling) tas ikke med. */
export function listSubprocessors(locale: Locale = "nb"): Subprocessor[] {
  const text = locale === "nb" ? {} : subprocessorText[locale];
  return ALL.filter((s) => !s.hidden).map((s) => {
    const copy = { ...s, ...(text[s.id] ?? {}) };
    delete copy.hidden;
    return copy;
  });
}

/** Hvor lang tid i forveien kundene varsles før en ny underleverandør tas i bruk. */
export const SUBPROCESSOR_NOTICE_DAYS = 30;
