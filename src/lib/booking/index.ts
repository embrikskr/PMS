import { demoBookingRepo } from "./demo-repo";
import type { BookingRepo } from "./types";

/**
 * Datakilden for direktebooking. I dag demo-adapteren; når det felles datalaget (getRepo) er på
 * plass, lages en adapter mot det her, uten at sidene endres.
 */
export function getBookingRepo(): BookingRepo {
  return demoBookingRepo;
}

export * from "./types";
