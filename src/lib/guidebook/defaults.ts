import type { Locale } from "@/i18n/config";
import { GUIDE_DEFAULT_TEXT } from "./default-text";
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

/**
 * Et godt utgangspunkt fylt ut fra eiendommen. Verten retter og publiserer.
 * `locale` er språket verten bruker i dashbordet: forslaget skrives på det språket (standard norsk).
 */
export function defaultGuidebook(p: PropertyLike, host: { name: string; phone?: string }, locale: Locale = "nb"): Omit<Guidebook, "id" | "shareToken" | "viewCount" | "updatedAt"> {
  const t = GUIDE_DEFAULT_TEXT[locale];
  const facts: GuideFacts = {
    address: [p.city, p.region].filter(Boolean).join(", ") || undefined,
    wifiName: p.wifiName ?? undefined,
    wifiPassword: p.wifiPassword ?? undefined,
    checkInTime: p.checkInTime ?? "15:00",
    checkOutTime: p.checkOutTime ?? "11:00",
    hostName: host.name,
    hostPhone: host.phone,
  };
  const amenities = p.amenities?.length ? t.amenities(p.amenities.join(", ").toLowerCase()) : "";
  return {
    propertyId: p.id,
    title: t.title(p.name),
    intro: t.intro(p.city ?? null),
    coverImageUrl: p.image ?? null,
    language: locale,
    facts,
    published: false,
    sections: [
      section("welcome", t.welcome[0], `${t.welcome[1](p.name)}${amenities}`),
      section("arrival", t.arrival[0], p.accessInstructions || t.arrival[1](facts.checkInTime ?? "15:00", p.lockType ?? null)),
      section("wifi", t.wifi[0], t.wifi[1]),
      section("rules", t.rules[0], p.houseRules || t.rules[1]),
      section("parking", t.parking[0], p.parkingInfo || t.parking[1]),
      section("checkout", t.checkout[0], t.checkout[1](facts.checkOutTime ?? "11:00")),
      section("tips", t.tips[0], t.tips[1](p.city ?? null), { items: t.tipItems.map((x) => ({ ...x })) }),
      section("emergency", t.emergency[0], t.emergency[1](host.name, host.phone ?? null)),
    ],
  };
}
