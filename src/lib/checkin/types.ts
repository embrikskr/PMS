/**
 * Innsjekk før ankomst. Verten velger per eiendom hva gjesten må gjøre før dørkoden og
 * gjesteguiden låses opp:
 *   - ID-sjekk med Stripe Identity (pass, førerkort eller ID-kort + selfie), for alle gjester
 *   - leiekontrakt / husregler som gjesten godtar med kryss og navn
 * Depositum (kortreservasjon) ligger i src/lib/payments/deposits.ts og gjelder bare direktebookinger.
 */

export type IdCheckStatus =
  | "not_started"
  | "pending" // gjesten er sendt til Stripe, eller må prøve igjen
  | "processing" // Stripe sjekker dokumentet
  | "verified"
  | "failed"
  | "manual"; // verten har sett legitimasjon selv

export interface CheckinRequirements {
  organizationId: string;
  /** null = standard for alle eiendommer. */
  propertyId: string | null;
  requireId: boolean;
  requireContract: boolean;
  /** Vertens egen tekst (leiekontrakt og husregler). */
  contractText: string;
  /** Øker hver gang teksten endres. 0 = ingen tekst lagret ennå. */
  contractVersion: number;
  updatedAt: string;
}

export interface ContractVersion {
  organizationId: string;
  propertyId: string | null;
  version: number;
  body: string;
  sha256: string;
  createdAt: string;
}

export interface GuestCheckin {
  id: string;
  organizationId: string;
  bookingId: string;
  propertyId: string | null;
  token: string;
  idStatus: IdCheckStatus;
  idProvider: "stripe_identity" | "manual" | null;
  /** Stripe VerificationSession-id. Ingen persondata. */
  idSessionId: string | null;
  /** Navnet på dokumentet var det samme som på bookingen. Selve navnet lagres ikke. */
  idNameMatches: boolean | null;
  /** Feilkode fra Stripe (f.eks. document_expired), ikke fritekst om personen. */
  idError: string | null;
  idVerifiedAt: string | null;
  idRedactedAt: string | null;
  idNote: string | null;
  contractVersion: number | null;
  contractSha256: string | null;
  contractSignedName: string | null;
  contractAcceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

/** Det som gjelder for én booking: kravene og hvor langt gjesten har kommet. */
export interface CheckinState {
  requireId: boolean;
  requireContract: boolean;
  idDone: boolean;
  contractDone: boolean;
  /** Alle påkrevde steg er gjort (eller ingen er påkrevd). */
  complete: boolean;
}
