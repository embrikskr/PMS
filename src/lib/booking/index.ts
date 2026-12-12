import { getPublicRepo } from "@/lib/data";
import { createDataBookingRepo } from "./data-repo";
import type { BookingRepo } from "./types";

/**
 * Datakilden for direktebooking: det felles datalaget (getPublicRepo). Uten Supabase gir det
 * demodataene, de samme som dashboardet viser, så bookinger fra /book dukker opp i /app.
 */
export function getBookingRepo(): BookingRepo {
  return createDataBookingRepo(getPublicRepo());
}

export * from "./types";
