/**
 * Vipps MobilePay og Swish er bygget, men ikke tilbudt ennå (Embrik 12.12.2026).
 * Inntil videre tar gjester bare betalt med kort via Stripe.
 * Sett NEXT_PUBLIC_MOBILE_PAYMENTS=on for å slå dem på igjen.
 */
export const MOBILE_PAYMENTS_ENABLED =
  process.env.NEXT_PUBLIC_MOBILE_PAYMENTS === "on" || process.env.NEXT_PUBLIC_FEATURE_VIPPS === "1";
