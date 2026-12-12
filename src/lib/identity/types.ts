/** Gjeste-ID-verifisering med nordisk eID (BankID, MitID, FTN) via en OIDC-megler som Idura eller Signicat. */

export type IdMethod = "no_bankid" | "se_bankid" | "dk_mitid" | "fi_ftn";

export type VerificationStatus =
  | "requested" // lenke laget, gjesten har ikke startet
  | "started" // gjesten er sendt til BankID
  | "verified"
  | "mismatch" // verifisert, men navnet eller alderen stemmer ikke med bookingen
  | "failed"
  | "manual"; // verten har sjekket legitimasjon selv

export interface GuestVerification {
  id: string;
  organizationId: string;
  bookingId: string;
  /** Tilfeldig, bare i lenken til gjesten. */
  token: string;
  status: VerificationStatus;
  method: IdMethod | null;
  /** Navnet på bookingen, for sammenligning. */
  expectedName: string;
  verifiedName: string | null;
  birthdate: string | null; // YYYY-MM-DD
  /** Alder ved innsjekk. */
  ageAtCheckIn: number | null;
  nameMatches: boolean | null;
  /** SHA-256 av eID-ens pseudonym (sub). Vi lagrer aldri fødselsnummer. */
  subjectHash: string | null;
  /** OIDC-tilstand mens gjesten er hos BankID. Slettes etterpå. */
  pending: { state: string; nonce: string; verifier: string; method: IdMethod; createdAt: string } | null;
  note: string | null;
  error: string | null;
  createdAt: string;
  verifiedAt: string | null;
  expiresAt: string;
}

export interface IdSettings {
  organizationId: string;
  /** Krev verifisering før dørkoden sendes. */
  requireBeforeCode: boolean;
  /** Minstealder for den som booker (mange hytteeiere krever 25 år). 0 = ingen. */
  minAge: number;
}

export const METHOD_LABEL: Record<IdMethod, string> = {
  no_bankid: "BankID (Norge)",
  se_bankid: "BankID (Sverige)",
  dk_mitid: "MitID (Danmark)",
  fi_ftn: "Finsk bank-ID (FTN)",
};

/** acr_values hos Idura Verify (docs.idura.app). Substantial = BankID med biometri/app. */
export const ACR_VALUES: Record<IdMethod, string> = {
  no_bankid: "urn:grn:authn:no:bankid:substantial",
  se_bankid: "urn:grn:authn:se:bankid",
  dk_mitid: "urn:grn:authn:dk:mitid:substantial",
  fi_ftn: "urn:grn:authn:fi:all",
};
