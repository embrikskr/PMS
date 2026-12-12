import type { GuideFacts, Guidebook, GuideSection, SectionKind } from "./types";

export function newToken(): string {
  const bytes = new Uint8Array(9);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

let n = 0;
export function sectionId() {
  n += 1;
  return `s${Date.now().toString(36)}${n}`;
}

export interface PropertyLike {
  id: string;
  name: string;
  city?: string | null;
  region?: string | null;
  checkInTime?: string;
  checkOutTime?: string;
  lockType?: string | null;
  amenities?: string[];
  image?: string | null;
  wifiName?: string | null;
  wifiPassword?: string | null;
  houseRules?: string | null;
  parkingInfo?: string | null;
  accessInstructions?: string | null;
}

export function section(kind: SectionKind, title: string, body: string, extra: Partial<GuideSection> = {}): GuideSection {
  return { id: sectionId(), kind, title, body, ...extra };
}

/** Et godt utgangspunkt fylt ut fra eiendommen. Verten retter og publiserer. */
export function defaultGuidebook(p: PropertyLike, host: { name: string; phone?: string }): Omit<Guidebook, "id" | "shareToken" | "viewCount" | "updatedAt"> {
  const facts: GuideFacts = {
    address: [p.city, p.region].filter(Boolean).join(", ") || undefined,
    wifiName: p.wifiName ?? undefined,
    wifiPassword: p.wifiPassword ?? undefined,
    checkInTime: p.checkInTime ?? "15:00",
    checkOutTime: p.checkOutTime ?? "11:00",
    hostName: host.name,
    hostPhone: host.phone,
  };
  const amenities = p.amenities?.length ? `\n\nHer finner du blant annet: ${p.amenities.join(", ").toLowerCase()}.` : "";
  return {
    propertyId: p.id,
    title: `Velkommen til ${p.name}`,
    intro: `Her finner du alt du trenger for oppholdet: innsjekk, Wi-Fi, husregler og våre beste tips i ${p.city ?? "området"}.`,
    coverImageUrl: p.image ?? null,
    language: "nb",
    facts,
    published: false,
    sections: [
      section("welcome", "Velkommen", `Så hyggelig at du har valgt ${p.name}! Vi håper du får et flott opphold. Ta gjerne kontakt hvis det er noe du lurer på.${amenities}`),
      section(
        "arrival",
        "Ankomst og innsjekk",
        p.accessInstructions ||
          `Innsjekk er fra kl. ${facts.checkInTime}.${p.lockType ? ` Døra har ${p.lockType}, og koden får du på SMS dagen før ankomst.` : " Du får beskjed om nøkkel dagen før ankomst."}`,
      ),
      section("wifi", "Wi-Fi og utstyr", "Nettverksnavn og passord står øverst i guiden. Ruteren står i stua. Hvis nettet faller ut, trekk ut strømmen i 30 sekunder."),
      section(
        "rules",
        "Husregler",
        p.houseRules ||
          "Ingen røyking innendørs.\nIngen fester eller arrangementer.\nRo i huset etter kl. 23.\nKjæledyr bare etter avtale.\nVær snill med naboene, og ta med deg søppelet ut.",
      ),
      section("parking", "Parkering og transport", p.parkingInfo || "Gratis parkering rett ved eiendommen."),
      section(
        "checkout",
        "Utsjekk",
        `Utsjekk er senest kl. ${facts.checkOutTime}.\nStart oppvaskmaskinen og ta med søppelet ut.\nLegg brukte håndklær i badekaret.\nLås døra og legg nøkkelen der du fant den.`,
      ),
      section("tips", "Tips i nærområdet", `Våre favoritter i ${p.city ?? "nærområdet"}.`, {
        items: [
          { name: "Nærmeste dagligvarebutikk", category: "Butikk", description: "Legg inn navn og åpningstider." },
          { name: "Favorittrestaurant", category: "Restaurant", description: "Hva bør gjestene bestille?" },
          { name: "Fin tur", category: "Tur", description: "Hvor lang er den, og hvor starter den?" },
        ],
      }),
      section("emergency", "Nødnummer og kontakt", `Brann 110 · Politi 112 · Ambulanse 113 · Legevakt 116 117\n\nVert: ${host.name}${host.phone ? `, ${host.phone}` : ""}`),
    ],
  };
}
