/**
 * Regnskap og eierhåndtering.
 *
 * Alle beløp er heltall i øre (se src/lib/billing/money.ts). Alle datoer er ISO-dager
 * ("2026-12-24"), slik at data kan sendes rett fra serverkomponenter til klientkomponenter.
 * Perioder er halvåpne: [from, to).
 */
import type { Currency } from "../billing/money";
import type { Country } from "../billing/tax";

export type ChannelId = "airbnb" | "booking" | "vrbo" | "expedia" | "google" | "direct" | "other";

export interface Period {
  from: string; // inklusive
  to: string; // eksklusive
  label: string;
}

// ---------------------------------------------------------------------------
// Grunndata (normalisert fra datalaget)
// ---------------------------------------------------------------------------

export interface AcctProperty {
  id: string;
  name: string;
  nickname: string;
  country: Country;
  /** Kommunenummer, brukes for besøksbidrag. */
  municipalityCode: string | null;
  municipality: string | null;
  /** Kommunen er foreslått ut fra stedsnavnet, ikke lagret på eiendommen. */
  municipalitySuggested?: boolean;
  /** Registreringsnummer for korttidsutleie, der landet/kommunen krever det. */
  registrationNumber?: string | null;
  ownerId: string | null; // null = organisasjonens egen eiendom
  image?: string;
}

export type AcctBookingStatus = "confirmed" | "inquiry" | "cancelled" | "checked_in" | "completed";

export interface AcctBooking {
  id: string;
  code: string;
  propertyId: string;
  guestName: string;
  channel: ChannelId;
  checkIn: string;
  checkOut: string;
  nights: number;
  status: AcctBookingStatus;
  kind: "reservation" | "owner_stay" | "block";
  /** Natteleie for hele oppholdet (det gjesten betaler for overnatting, inkl. eventuell mva). */
  accommodation: number;
  cleaningFee: number;
  /** Andre obligatoriske gebyrer (sengetøy o.l.). */
  extraFees: number;
  /** Mva og avgifter som allerede ligger i totalen. */
  taxes: number;
  /** Totalt betalt av gjest. */
  total: number;
  /** Provisjon kanalen trekker. */
  channelFee: number;
  /** Antall gjester (for lokale avgifter per gjest per natt). */
  guests?: number;
}

export type ExpenseCategory =
  | "cleaning"
  | "maintenance"
  | "supplies"
  | "utilities"
  | "commission"
  | "tax"
  | "insurance"
  | "software"
  | "other";

export interface AcctExpense {
  id: string;
  date: string;
  propertyId: string | null;
  category: ExpenseCategory;
  description: string;
  vendor?: string;
  /** Beløp inkl. mva. */
  amount: number;
  /** Inngående mva i beløpet (0 hvis ingen fradrag). */
  vatAmount: number;
  /** Skal viderefaktureres eier i oppgjøret. */
  billableToOwner: boolean;
  hasReceipt: boolean;
}

// ---------------------------------------------------------------------------
// Eiere og avtaler
// ---------------------------------------------------------------------------

/**
 * Hva forvalterhonoraret beregnes av.
 * - accommodation: natteleie
 * - accommodation_cleaning: natteleie + vaskegebyr
 * - gross: alt gjesten betaler (ekskl. avgifter)
 * - net_of_channel_fees: natteleie + gebyrer − kanalprovisjon (vanlig hos Airbnb-forvaltere)
 */
export type CommissionBase = "accommodation" | "accommodation_cleaning" | "gross" | "net_of_channel_fees";

/** Når en booking havner i et oppgjør. */
export type Recognition = "checkout" | "checkin" | "nights";

export interface OwnerAgreement {
  commissionPercent: number;
  commissionBase: CommissionBase;
  /** Hvem beholder vaskegebyret. manager = forvalter tar det og betaler vasker. */
  cleaningFeeTo: "manager" | "owner";
  /** Hvem bærer kanalprovisjonen. */
  channelFeesBorneBy: "owner" | "manager";
  /** Påslag på utlegg som viderefaktureres eier, i prosent. */
  expenseMarkupPercent: number;
  /** Fast månedlig honorar i øre (ekskl. mva). */
  monthlyFee: number;
  recognition: Recognition;
  /** Dag i måneden eier får utbetalt. */
  payoutDay: number;
  /** Avtalen gjelder fra. */
  validFrom: string;
  /**
   * Formidling (agent): eier er selger av overnattingen, forvalter fakturerer honorar.
   * Egen regning (principal): forvalter leier inn og selger selv. Påvirker mva og bokføring.
   */
  model: "agent" | "principal";
  notes?: string;
}

export interface Owner {
  id: string;
  name: string;
  kind: "person" | "company";
  email: string | null;
  phone: string | null;
  orgNumber: string | null;
  bankAccount: string | null;
  address: string | null;
  /** Har eieren tilgang til eierportalen? */
  portalAccess: boolean;
  /** Er eieren selv mva-registrert? */
  vatRegistered: boolean;
  agreement: OwnerAgreement;
  createdAt: string;
}

export interface AccountingSettings {
  orgName: string;
  orgNumber: string | null;
  country: Country;
  /** Organisasjonens valuta (NOK, SEK, DKK, EUR). */
  currency: Currency;
  /** Organisasjonens språk (nb, sv, da, fi, en), når det er satt. Brukes der leseren ikke har valgt språk selv. */
  locale?: string | null;
  /** Er organisasjonen (forvalter/utleier) mva-registrert? */
  vatRegistered: boolean;
  /** Er priser til gjest inkl. mva? */
  pricesIncludeVat: boolean;
  /** Kontoplan (NS 4102) og mva-koder (SAF-T standard). Kan overstyres per organisasjon. */
  accounts: AccountMap;
}

export interface AccountMap {
  receivable: string; // 1500 Kundefordringer
  bank: string; // 1920 Bankinnskudd
  supplierPayable: string; // 2400 Leverandørgjeld
  ownerPayable: string; // 2410 Skyldig eiere (klientmidler)
  lodgingTaxPayable: string; // Skyldig besøksbidrag
  outputVat: string; // 2700 Utgående mva
  inputVat: string; // 2710 Inngående mva
  accommodationRevenue: string; // 3000 Salgsinntekt overnatting
  cleaningRevenue: string; // 3010 Rengjøring
  managementFeeRevenue: string; // 3200 Forvaltningshonorar
  channelCommission: string; // Provisjon til kanaler
  expense: Record<ExpenseCategory, string>;
}

// ---------------------------------------------------------------------------
// Eieroppgjør
// ---------------------------------------------------------------------------

export interface StatementBookingLine {
  bookingId: string;
  code: string;
  propertyId: string;
  propertyName: string;
  guestName: string;
  channel: ChannelId;
  checkIn: string;
  checkOut: string;
  /** Netter som teller i perioden (ved «nights» kan det være færre enn oppholdet). */
  nights: number;
  /** Andel av oppholdet som er med i perioden (1 for checkin/checkout). */
  share: number;
  accommodation: number;
  cleaningFee: number;
  extraFees: number;
  /** Eiers brutto leieinntekt for linjen. */
  revenue: number;
  channelFee: number;
  commissionBase: number;
  commission: number;
  commissionVat: number;
  /** Til eier for linjen. */
  net: number;
}

export interface StatementExpenseLine {
  expenseId: string;
  date: string;
  propertyName: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  markup: number;
  total: number;
}

export interface OwnerStatement {
  id: string; // `${ownerId}:${period.from}`
  ownerId: string;
  ownerName: string;
  period: Period;
  propertyIds: string[];
  bookings: StatementBookingLine[];
  expenses: StatementExpenseLine[];
  totals: {
    nights: number;
    bookings: number;
    revenue: number;
    channelFees: number;
    commission: number;
    commissionVat: number;
    monthlyFee: number;
    monthlyFeeVat: number;
    expenses: number;
    /** Til utbetaling (negativt = eier skylder forvalter). */
    payout: number;
  };
  payoutDate: string;
  status: "draft" | "approved" | "sent" | "paid";
}

// ---------------------------------------------------------------------------
// Rapporter
// ---------------------------------------------------------------------------

export interface VatReportRow {
  /** SAF-T standard mva-kode (3 = utgående 25 %, 33 = utgående 12 %, 1 = inngående 25 % …). */
  code: string;
  label: string;
  direction: "output" | "input";
  rate: number;
  base: number;
  vat: number;
}

export interface VatReport {
  period: Period;
  term: number;
  year: number;
  rows: VatReportRow[];
  outputVat: number;
  inputVat: number;
  /** Positivt = å betale, negativt = til gode. */
  payable: number;
  dueDate: string;
  notes: string[];
  excludedForeign: number;
}

export interface LodgingTaxRow {
  municipalityCode: string;
  municipality: string;
  rate: number;
  bookings: number;
  nights: number;
  base: number;
  amount: number;
  /** VAT on top, if the seller is VAT registered. */
  vat: number;
  lines: {
    bookingId: string;
    code: string;
    propertyName: string;
    ownerName: string | null;
    checkIn: string;
    nights: number;
    base: number;
    amount: number;
  }[];
}

export interface LodgingTaxReport {
  period: Period;
  rows: LodgingTaxRow[];
  total: number;
  /** Bookinger i kommuner uten (godkjent) besøksbidrag. */
  exemptBookings: number;
  /** Opphold på 30 netter eller mer, som er fritatt. */
  longStays: number;
}

// ---------------------------------------------------------------------------
// Bokføring
// ---------------------------------------------------------------------------

export interface JournalLine {
  account: string;
  /** Brutto, med fortegn: positivt = debet, negativt = kredit. */
  amount: number;
  /** SAF-T standard mva-kode, hvis linjen er mva-pliktig. Beløpet er da inkl. mva. */
  vatCode?: string;
  description?: string;
  /** Avdeling/prosjekt: eiendommen. */
  department?: string;
}

export interface JournalEntry {
  voucher: number;
  date: string;
  description: string;
  kind: "booking" | "expense" | "owner_settlement" | "owner_payout";
  sourceId: string;
  lines: JournalLine[];
}
