export type SectionKind = "welcome" | "arrival" | "wifi" | "rules" | "parking" | "checkout" | "tips" | "emergency" | "custom";

export interface GuideItem {
  name: string;
  description?: string;
  url?: string;
  /** f.eks. «Restaurant», «Tur», «Butikk» */
  category?: string;
}

export interface GuideSection {
  id: string;
  kind: SectionKind;
  title: string;
  body: string;
  items?: GuideItem[];
  hidden?: boolean;
  /** Bilder i seksjonen (offentlige adresser, f.eks. Supabase Storage). Maks 8. */
  images?: string[];
}

export interface GuideFacts {
  address?: string;
  wifiName?: string;
  wifiPassword?: string;
  checkInTime?: string;
  checkOutTime?: string;
  hostName?: string;
  hostPhone?: string;
  mapUrl?: string;
  /** Fast dørkode for eiendommer uten smartlås. Vises aldri offentlig, bare på gjestens personlige lenke. */
  doorCode?: string;
  /**
   * Når Wi-Fi-passordet vises. "checkin_day" (standard): bare på gjestens personlige lenke fra innsjekkdagen.
   * "always": for alle med lenken (som før).
   */
  wifiVisibility?: "checkin_day" | "always";
}

/** Oversatt innhold for ett språk. Nøklene i `sections` er seksjons-id-ene. */
export interface GuideTranslation {
  title: string;
  intro: string;
  sections: Record<string, { title: string; body: string; items?: { name: string; description?: string; category?: string }[] }>;
  translatedAt: string;
  /** Hash av originalteksten da oversettelsen ble laget. Avviker den, er oversettelsen utdatert. */
  sourceHash: string;
}

export type GuideTranslations = Partial<Record<string, GuideTranslation>>;

export interface Guidebook {
  id: string;
  propertyId: string;
  title: string;
  intro: string;
  coverImageUrl?: string | null;
  language: string;
  facts: GuideFacts;
  sections: GuideSection[];
  /** AI-oversettelser per gjestespråk (nb, en, de, sv, da, fi). */
  translations?: GuideTranslations;
  published: boolean;
  shareToken: string;
  viewCount: number;
  updatedAt: string;
}

export type GuidebookInput = Omit<Guidebook, "id" | "shareToken" | "viewCount" | "updatedAt"> & { id?: string };

/** Det den offentlige siden får (uten interne felt). */
export interface PublicGuidebook {
  title: string;
  intro: string;
  coverImageUrl?: string | null;
  language: string;
  facts: GuideFacts;
  sections: GuideSection[];
  propertyName: string;
  city?: string | null;
  orgName: string;
  updatedAt: string;
  /** Språket innholdet faktisk vises på (etter oversettelse). */
  shownLanguage?: string;
}

export interface GuidebookStore {
  list(): Promise<Guidebook[]>;
  getByProperty(propertyId: string): Promise<Guidebook | null>;
  save(input: GuidebookInput): Promise<Guidebook>;
  regenerateToken(id: string): Promise<Guidebook>;
}

export const SECTION_META: Record<SectionKind, { label: string; icon: string }> = {
  welcome: { label: "Velkommen", icon: "Heart" },
  arrival: { label: "Ankomst og innsjekk", icon: "KeyRound" },
  wifi: { label: "Wi-Fi og utstyr", icon: "Wifi" },
  rules: { label: "Husregler", icon: "ScrollText" },
  parking: { label: "Parkering og transport", icon: "Car" },
  checkout: { label: "Utsjekk", icon: "LogOut" },
  tips: { label: "Tips i nærområdet", icon: "MapPin" },
  emergency: { label: "Nødnummer og kontakt", icon: "Siren" },
  custom: { label: "Egen seksjon", icon: "FileText" },
};
