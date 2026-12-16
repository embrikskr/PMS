/**
 * Av/på for funksjoner som er skjult inntil videre (koden ligger der).
 * Embrik 12.12.2026: ID-sjekk (BankID/MitID) og Vipps/MobilePay/Swish er skrudd av.
 * Slå på med NEXT_PUBLIC_FEATURE_ID_CHECK=1 / NEXT_PUBLIC_FEATURE_VIPPS=1.
 */
export const features = {
  idCheck: process.env.NEXT_PUBLIC_FEATURE_ID_CHECK === "1",
  vipps: process.env.NEXT_PUBLIC_FEATURE_VIPPS === "1",
  /**
   * Embrik 13.12.2026: nye kunder kan ikke opprette konto selv ennå. De sender en forespørsel på
   * /bli-kunde, og vi sender en personlig registreringslenke fra /admin/tilgang.
   * Slå på åpen registrering igjen med NEXT_PUBLIC_FEATURE_OPEN_SIGNUP=1.
   */
  openSignup: process.env.NEXT_PUBLIC_FEATURE_OPEN_SIGNUP === "1",
  /**
   * Embrik 15.12.2026: chatten med Polaris AI på nettsiden er skjult til den er koblet opp.
   * Slå på igjen med NEXT_PUBLIC_FEATURE_SITE_CHAT=1.
   */
  siteChat: process.env.NEXT_PUBLIC_FEATURE_SITE_CHAT === "1",
};

/** Hvor «Bli kunde»-knappene på nettsiden peker. */
export const joinHref = features.openSignup ? "/registrer" : "/bli-kunde";
