/**
 * Tekst til meldingsmalen {dørkode}. Automasjonene kaller dette når «Dørkode og guide» sendes.
 * Krever eiendommen innsjekk først (ID-sjekk med Stripe Identity og/eller leiekontrakt), får gjesten
 * lenken til innsjekksiden i stedet for koden. Den eldre BankID-sjekken (features.idCheck) virker som før.
 */
import { checkinLink, checkinState, ensureCheckin } from "@/lib/checkin/service";
import { getIdentityStore } from "@/lib/identity/store";
import { isBookingVerified, requestVerification, verificationLink } from "@/lib/identity/service";
import { formatLocal } from "@/lib/ops/time";
import { features } from "@/lib/features";
import { doorCodeForBooking } from "./service";

export async function doorCodeText(orgId: string, bookingId: string, opts: { markSent?: boolean; language?: "nb" | "en" } = {}): Promise<{ text: string; withheld: boolean }> {
  const en = opts.language === "en";
  const state = await checkinState(orgId, bookingId);
  if (!state.complete) {
    const link = checkinLink(await ensureCheckin(orgId, bookingId), en ? "en" : "nb");
    const what = en
      ? [state.requireId && !state.idDone && "ID", state.requireContract && !state.contractDone && "rental agreement"].filter(Boolean).join(" and ")
      : [state.requireId && !state.idDone && "ID", state.requireContract && !state.contractDone && "leiekontrakt"].filter(Boolean).join(" og ");
    return {
      withheld: true,
      text: en
        ? `You will receive the door code as soon as you have completed check-in (${what}): ${link}`
        : `Du får dørkoden så snart du har fullført innsjekken (${what}): ${link}`,
    };
  }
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
