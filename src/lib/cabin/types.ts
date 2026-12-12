/** Hyttedrift: det som skiller en norsk hytte fra en byleilighet. */
import type { TaskType } from "@/lib/app/types";

export type WaterType = "helår" | "sommervann" | "brønn" | "bæres";
export type PowerBilling = "inkludert" | "etter_forbruk";

export interface CabinSettings {
  organizationId: string;
  propertyId: string;
  /** Er dette en hytte vi skal følge med på (brøyting, frost, ved)? */
  enabled: boolean;
  // Brøyting
  plowAssignee: string;
  /** Lag brøyteoppgave når det er meldt minst så mye snø (cm) før ankomst. */
  plowThresholdCm: number;
  // Vann og frost
  waterType: WaterType;
  /** Sjekk frostsikring når hytta står tom og det er meldt kaldere enn dette (°C). */
  frostAlertC: number;
  // Strøm
  powerBilling: PowerBilling;
  /** Pris per kWh i kroner (inkl. mva) når strøm faktureres etter forbruk. */
  kwhPrice: number;
  /** kWh per natt som er inkludert i leien. */
  includedKwhPerNight: number;
  // Ved
  woodStock: number; // sekker på lager
  woodThreshold: number; // bestill påfyll når lageret er nede i dette
  woodPerStay: number; // sekker som legges fram per opphold
  notes: string;
}

export type AddonUnit = "per_opphold" | "per_natt" | "per_person" | "per_stk";

export interface Addon {
  id: string;
  organizationId: string;
  /** null = gjelder alle eiendommer. */
  propertyIds: string[] | null;
  name: string;
  description: string;
  /** Pris i kroner inkl. mva. */
  price: number;
  unit: AddonUnit;
  /** extra_service = frivillig tillegg (25 % mva); mandatory_fee = del av overnattingen (12 %). */
  vatKind: "extra_service" | "mandatory_fee";
  /** Oppgave som lages når gjesten bestiller (f.eks. "Fyr opp stamp"). */
  task: { type: TaskType; title: string; hoursBeforeArrival: number } | null;
  /** Hvor lenge før ankomst det senest kan bestilles. */
  orderDeadlineHours: number;
  icon: "flame" | "bed" | "bath" | "dog" | "clock" | "snowflake" | "sparkles" | "sailboat";
  active: boolean;
}

export type AddonOrderStatus = "bestilt" | "betalt" | "levert" | "kansellert";

export interface AddonOrder {
  id: string;
  organizationId: string;
  bookingId: string;
  propertyId: string;
  items: { addonId: string; name: string; quantity: number; unitPrice: number; total: number; vatKind: Addon["vatKind"] }[];
  total: number; // kroner
  status: AddonOrderStatus;
  paymentId: string | null;
  taskIds: string[];
  createdAt: string;
}

export interface MeterReading {
  id: string;
  organizationId: string;
  propertyId: string;
  bookingId: string | null;
  /** "inn" = ved innsjekk / etter forrige vask, "ut" = ved utsjekk. */
  phase: "inn" | "ut";
  kwh: number;
  readAt: string;
  by: string;
  photo: string | null;
}

export interface WoodLog {
  id: string;
  organizationId: string;
  propertyId: string;
  delta: number;
  stockAfter: number;
  note: string;
  by: string;
  at: string;
}

export const DEFAULT_CABIN: Omit<CabinSettings, "organizationId" | "propertyId"> = {
  enabled: true,
  plowAssignee: "",
  plowThresholdCm: 10,
  waterType: "helår",
  frostAlertC: -15,
  powerBilling: "inkludert",
  kwhPrice: 1.5,
  includedKwhPerNight: 30,
  woodStock: 10,
  woodThreshold: 3,
  woodPerStay: 1,
  notes: "",
};

export const WATER_LABEL: Record<WaterType, string> = {
  helår: "Helårsvann",
  sommervann: "Sommervann (stengt om vinteren)",
  brønn: "Brønn",
  bæres: "Vann må bæres",
};
