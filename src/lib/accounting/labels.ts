import type { CommissionBase, OwnerStatement, Recognition } from "./types";

export const COMMISSION_BASE_LABEL: Record<CommissionBase, string> = {
  accommodation: "Natteleie",
  accommodation_cleaning: "Natteleie + vask",
  gross: "Alt gjesten betaler",
  net_of_channel_fees: "Netto etter kanalprovisjon",
};

export const RECOGNITION_LABEL: Record<Recognition, string> = {
  checkout: "Ved utsjekk",
  checkin: "Ved innsjekk",
  nights: "Per natt (fordelt)",
};

export const STATUS_LABEL: Record<OwnerStatement["status"], string> = {
  draft: "Utkast",
  approved: "Godkjent",
  sent: "Sendt til eier",
  paid: "Utbetalt",
};

export const STATUS_TONE = {
  draft: "amber",
  approved: "blue",
  sent: "fjord",
  paid: "green",
} as const;

export const CHANNEL_LABEL: Record<string, string> = {
  airbnb: "Airbnb",
  booking: "Booking.com",
  vrbo: "Vrbo",
  expedia: "Expedia",
  google: "Google",
  direct: "Direkte",
  other: "Annet",
};
