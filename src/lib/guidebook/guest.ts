import "server-only";
/**
 * Gjestens personlige del av guiden: dørkode, Wi-Fi-passord, ID-sjekk og tilleggsbutikk.
 * Gjesten kjennes igjen på ?b=<nøkkel> fra direktebookingens bekreftelse, eller ?g=<signert nøkkel>
 * som automasjonene legger på {{property.guidebook_url}} (virker for alle kanaler, også Airbnb).
 */
import { features } from "@/lib/features";
import { getHoldStore } from "@/lib/booking/hold-store";
import { addonShopEnabled, addonShopLink } from "@/lib/cabin/service";
import { getCabinStore } from "@/lib/cabin/store";
import { getIdentityStore } from "@/lib/identity/store";
import { isBookingVerified, requestVerification, verificationLink } from "@/lib/identity/service";
import { doorCodeForBooking } from "@/lib/locks/service";
import { reportError } from "@/lib/observability";
import { verifyLink } from "@/lib/ops/sign";
import * as source from "@/lib/ops/source";
import { daysUntil, localDay, stayPhase, wifiIsGated, type StayPhase } from "./secure";
import { guideSecrets, type GuideSource } from "./service";

import { GUIDE_LINK_PURPOSE as PURPOSE } from "./personal";

/** Booking-id for nøkkelen, eller null hvis den er ugyldig eller hører til en annen eiendom. */
export async function bookingForGuest(src: GuideSource, keys: { b?: string; g?: string }): Promise<{ orgId: string; bookingId: string } | null> {
  if (!src.orgId || !src.propertyId) return null;
  try {
    if (keys.g) {
      const v = verifyLink(PURPOSE, keys.g);
      if (v) {
        const [orgId, bookingId] = v.split(":");
        if (orgId === src.orgId) {
          const b = await source.getBooking(orgId, bookingId);
          if (b && b.propertyId === src.propertyId && b.status !== "avbestilt") return { orgId, bookingId: b.id };
        }
      }
    }
    if (keys.b && /^[\w-]{16,64}$/.test(keys.b)) {
      const h = await getHoldStore().getByPortalToken(keys.b);
      if (h && h.status === "confirmed" && h.organizationId === src.orgId && h.listingId === src.propertyId) return { orgId: h.organizationId, bookingId: h.bookingId };
    }
  } catch (e) {
    await reportError(e, { area: "guide", step: "guest-key" });
  }
  return null;
}

export interface GuestAccess {
  phase: StayPhase;
  /** Dager til innsjekk (0 på innsjekkdagen). */
  daysUntilCheckIn: number;
  checkInDay: string;
  /** Låst opp: innsjekkdagen er kommet (og ID-sjekk er gjort, hvis verten krever det). */
  unlocked: boolean;
  /** Verten krever ID-sjekk før koden, og gjesten har ikke gjort den. */
  verifyUrl: string | null;
  /** Koder fra smartlåsen, eller vertens faste kode. Bare når låst opp. */
  doorCodes: { lock: string; code: string; validFrom?: string; validTo?: string }[];
  /** Har eiendommen dørkode i det hele tatt (smartlås eller fast kode)? */
  hasDoorCode: boolean;
  wifiPassword: string | null;
  /** Wi-Fi-passordet holdes tilbake til innsjekkdagen. */
  wifiGated: boolean;
  addonUrl: string | null;
  addons: { name: string; price: number; description: string }[];
  guestFirstName: string;
}

/** Alt det personlige for én gjest. `now` kan settes i tester. */
export async function guestAccess(src: GuideSource, token: string, ref: { orgId: string; bookingId: string }, now = new Date()): Promise<GuestAccess | null> {
  const booking = await source.getBooking(ref.orgId, ref.bookingId);
  if (!booking) return null;
  const property = await source.getProperty(ref.orgId, booking.propertyId);
  const tz = property?.timezone ?? "Europe/Oslo";
  const checkInDay = localDay(new Date(booking.checkIn), tz);
  const checkOutDay = localDay(new Date(booking.checkOut), tz);
  const today = localDay(now, tz);
  const phase = stayPhase(checkInDay, checkOutDay, today);
  const secrets = await guideSecrets(token);

  let verifyUrl: string | null = null;
  if (features.idCheck && phase !== "after") {
    try {
      const settings = await getIdentityStore().getSettings(ref.orgId);
      if (settings?.requireBeforeCode && !(await isBookingVerified(ref.orgId, booking.id))) {
        verifyUrl = verificationLink(await requestVerification(ref.orgId, booking.id));
      }
    } catch (e) {
      await reportError(e, { area: "guide", step: "id-check" });
    }
  }
  const unlocked = phase === "during" && !verifyUrl;

  let doorCodes: GuestAccess["doorCodes"] = [];
  let smartLock = false;
  try {
    const codes = await doorCodeForBooking(ref.orgId, booking.id);
    smartLock = codes.length > 0;
    if (unlocked) doorCodes = codes.map((c) => ({ lock: c.lock, code: c.code, validFrom: c.startsAt, validTo: c.endsAt }));
  } catch (e) {
    await reportError(e, { area: "guide", step: "door-code" });
  }
  if (!smartLock && secrets.doorCode && unlocked) doorCodes = [{ lock: "", code: secrets.doorCode }];

  let addonUrl: string | null = null;
  let addons: GuestAccess["addons"] = [];
  if (addonShopEnabled() && phase !== "after") {
    try {
      addons = (await getCabinStore().listAddons(ref.orgId))
        .filter((a) => a.active && (!a.propertyIds || a.propertyIds.includes(booking.propertyId)))
        .slice(0, 6)
        .map((a) => ({ name: a.name, price: a.price, description: a.description }));
      if (addons.length) addonUrl = addonShopLink(ref.orgId, booking.id, new Date(booking.checkOut));
    } catch (e) {
      await reportError(e, { area: "guide", step: "addons" });
    }
  }

  const guest = await source.getGuest(ref.orgId, booking.guestId).catch(() => null);
  return {
    phase,
    daysUntilCheckIn: daysUntil(checkInDay, today),
    checkInDay,
    unlocked,
    verifyUrl,
    doorCodes,
    hasDoorCode: smartLock || Boolean(secrets.doorCode),
    wifiPassword: unlocked || src.guide.facts.wifiVisibility === "always" ? (secrets.wifiPassword ?? null) : null,
    wifiGated: wifiIsGated({ ...src.guide.facts, wifiPassword: secrets.wifiPassword }),
    addonUrl,
    addons,
    guestFirstName: guest?.name.split(" ")[0] ?? "",
  };
}
