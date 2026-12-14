/** Gjestens personlige lenke til guiden (?g=). Signert, så den ikke kan gjettes eller endres. */
import { signLink } from "@/lib/ops/sign";

export const GUIDE_LINK_PURPOSE = "guide";

/** Signert nøkkel til gjestens personlige guide. Gyldig til en uke etter utsjekk. */
export function personalGuideKey(orgId: string, bookingId: string, checkOut: Date, now = Date.now()): string {
  const days = Math.max(1, Math.ceil((checkOut.getTime() - now) / 86_400_000) + 7);
  return signLink(GUIDE_LINK_PURPOSE, `${orgId}:${bookingId}`, days, now);
}

/** Lenke til guiden med gjestens personlige nøkkel. Andre parametre i lenken beholdes. */
export function personalGuideUrl(baseUrl: string, orgId: string, bookingId: string, checkOut: Date, now = Date.now()): string {
  const u = new URL(baseUrl);
  u.searchParams.set("g", personalGuideKey(orgId, bookingId, checkOut, now));
  return u.toString();
}
