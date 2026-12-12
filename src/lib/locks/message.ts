/**
 * Tekst til meldingsmalen {dørkode}. Automasjonene kaller dette når «Dørkode og guide» sendes.
 * Krever utleier ID-sjekk først, får gjesten lenken til BankID i stedet for koden.
 */
import { getIdentityStore } from "@/lib/identity/store";
import { isBookingVerified, requestVerification, verificationLink } from "@/lib/identity/service";
import { formatLocal } from "@/lib/ops/time";
import { features } from "@/lib/features";
import { doorCodeForBooking } from "./service";

export async function doorCodeText(orgId: string, bookingId: string, opts: { markSent?: boolean; language?: "nb" | "en" } = {}): Promise<{ text: string; withheld: boolean }> {
  const en = opts.language === "en";
  const settings = features.idCheck ? await getIdentityStore().getSettings(orgId) : null;
  if (settings?.requireBeforeCode && !(await isBookingVerified(orgId, bookingId))) {
    const v = await requestVerification(orgId, bookingId);
    return {
      withheld: true,
      text: en
        ? `You will receive the door code as soon as you have confirmed your identity: ${verificationLink(v)}`
        : `Du får dørkoden så snart du har bekreftet identiteten din: ${verificationLink(v)}`,
    };
  }
  const codes = await doorCodeForBooking(orgId, bookingId, { markSent: opts.markSent });
  if (codes.length === 0) return { withheld: false, text: "" };
  const lines = codes.map((c) =>
    en ? `${c.lock}: ${c.code} (valid ${formatLocal(c.startsAt)}–${formatLocal(c.endsAt)})` : `${c.lock}: ${c.code} (gyldig ${formatLocal(c.startsAt)}–${formatLocal(c.endsAt)})`,
  );
  return { withheld: false, text: lines.join("\n") };
}
