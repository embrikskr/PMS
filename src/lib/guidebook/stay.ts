import "server-only";
import { nightsBetween, todayIso } from "@/lib/booking/dates";
import { getHoldStore } from "@/lib/booking/hold-store";
import type { GuestLang } from "@/lib/guest-lang";
import { publishedGuideToken } from "./public";

/** Gjestens eget opphold, vist øverst i gjesteguiden når lenken har ?b=<nøkkel> fra bekreftelsen. */
export interface GuestStay {
  bookingCode: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  status: "confirmed" | "awaiting_payment" | "expired";
  currency: string;
  /** Øre. */
  paid: number;
  outstanding: number;
  payUrl: string | null;
  daysUntilCheckIn: number;
  lang: GuestLang;
}

/** Null hvis nøkkelen er ukjent eller hører til en annen eiendom enn guiden. */
export async function getGuestStay(shareToken: string, portalToken: string | undefined): Promise<GuestStay | null> {
  if (!portalToken || !/^[\w-]{16,64}$/.test(portalToken)) return null;
  try {
    const h = await getHoldStore().getByPortalToken(portalToken);
    if (!h || (await publishedGuideToken(h.listingId)) !== shareToken) return null;
    const live = h.status === "active" && h.expiresAt > new Date().toISOString();
    const status = h.status === "confirmed" ? "confirmed" : live ? "awaiting_payment" : "expired";
    return {
      bookingCode: h.bookingCode,
      checkIn: h.checkIn,
      checkOut: h.checkOut,
      nights: nightsBetween(h.checkIn, h.checkOut),
      guests: h.guests,
      status,
      currency: h.currency,
      paid: status === "confirmed" ? h.paid : 0,
      outstanding: status === "expired" ? 0 : Math.max(0, h.total - (status === "confirmed" ? h.paid : 0)),
      payUrl: status === "awaiting_payment" && h.paymentId ? `/betal/${h.paymentId}?lang=${h.lang}` : null,
      daysUntilCheckIn: nightsBetween(todayIso(), h.checkIn),
      lang: h.lang,
    };
  } catch {
    return null;
  }
}
