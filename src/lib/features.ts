/**
 * Av/på for funksjoner som er skjult inntil videre (koden ligger der).
 * Embrik 12.12.2026: ID-sjekk (BankID/MitID) og Vipps/MobilePay/Swish er skrudd av.
 * Slå på med NEXT_PUBLIC_FEATURE_ID_CHECK=1 / NEXT_PUBLIC_FEATURE_VIPPS=1.
 */
export const features = {
  idCheck: process.env.NEXT_PUBLIC_FEATURE_ID_CHECK === "1",
  vipps: process.env.NEXT_PUBLIC_FEATURE_VIPPS === "1",
};
