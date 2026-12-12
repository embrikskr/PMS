import type { Payment } from "./types";

/** Det gjesten får se av en betaling (ingen interne id-er eller gebyrer). */
export function publicPayment(p: Payment) {
  return {
    id: p.id,
    status: p.status,
    provider: p.provider,
    currency: p.currency,
    amount: p.amount,
    description: p.description,
    guestName: p.guest.name,
    stay: p.stay,
    quote: p.quote,
    expiresAt: p.expiresAt,
    paidAt: p.paidAt,
  };
}
