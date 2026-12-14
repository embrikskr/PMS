/**
 * Nettsidebyggeren: oppsettet for en utleiers egen bookingnettside.
 *
 * Lagres i organizations.settings.website som { draft, published, publishedAt }.
 * Utkastet redigeres i /app/nettside, og gjestene ser bare den publiserte versjonen.
 * Mangler publisert versjon, er nettsiden ikke offentlig (404). Eget domene ligger ikke her,
 * men i tabellen site_domains (se domain-store.ts), fordi det krever eierskapsbevis.
 */
import { isGuestLang, type GuestLang } from "@/lib/guest-lang";

export const TEMPLATE_IDS = ["fjord", "studio", "kveld"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface SiteConfig {
  template: TemplateId;
  /** Navnet som vises i toppen av siden. */
  name: string;
  /** Logo som https-adresse (opplastet) eller liten data-URL (demo). Tom = bare navnet. */
  logo: string;
  primary: string;
  accent: string;
  font: "serif" | "sans";
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  /** Tre korte salgspunkter under søket. */
  highlights: string[];
  aboutTitle: string;
  aboutText: string;
  aboutImage: string;
  email: string;
  phone: string;
  address: string;
  /** Enhets-id-er som vises. null = alle aktive enheter. */
  units: string[] | null;
  showAbout: boolean;
  showContact: boolean;
  /** Språket gjestene ser først (de kan bytte selv). */
  language: GuestLang;
  seoTitle: string;
  seoDescription: string;
}

export interface WebsiteSettings {
  draft: SiteConfig;
  published: SiteConfig | null;
  publishedAt: string | null;
  /** Satt når verten selv har tatt siden ned (så demomodus ikke publiserer den igjen). */
  unpublished?: boolean;
}

export interface TemplateInfo {
  id: TemplateId;
  primary: string;
  accent: string;
  font: "serif" | "sans";
}

/** Malene. Fargene er bare forslag, utleieren kan endre dem. */
export const TEMPLATES: TemplateInfo[] = [
  { id: "fjord", primary: "#0f3d3e", accent: "#e8b04b", font: "serif" },
  { id: "studio", primary: "#1f2937", accent: "#c2410c", font: "sans" },
  { id: "kveld", primary: "#d6b370", accent: "#d6b370", font: "serif" },
];

export const COLOR_PRESETS: { primary: string; accent: string }[] = [
  { primary: "#0f3d3e", accent: "#e8b04b" },
  { primary: "#1f2937", accent: "#c2410c" },
  { primary: "#1e3a5f", accent: "#7fb3d5" },
  { primary: "#3f4a2a", accent: "#c9a15b" },
  { primary: "#7a2e2e", accent: "#e9c46a" },
  { primary: "#d6b370", accent: "#d6b370" },
];

export function defaultSiteConfig(org: { name: string }, heroImage = ""): SiteConfig {
  return {
    template: "fjord",
    name: org.name.replace(/\s+(AS|AB|ApS|Oy|ASA)$/i, ""),
    logo: "",
    primary: TEMPLATES[0].primary,
    accent: TEMPLATES[0].accent,
    font: "serif",
    heroTitle: "Book direkte hos oss",
    heroSubtitle: "Beste pris og personlig service når du bestiller rett fra verten.",
    heroImage,
    highlights: ["Beste pris direkte", "Trygg betaling med kort", "Svar fra en ekte vert"],
    aboutTitle: "Om oss",
    aboutText: "",
    aboutImage: "",
    email: "",
    phone: "",
    address: "",
    units: null,
    showAbout: true,
    showContact: true,
    language: "nb",
    seoTitle: "",
    seoDescription: "",
  };
}

/** Største data-URL vi lagrer i innstillingene (tegn). Ekte bilder lastes opp til Storage. */
export const MAX_DATA_URL = 300_000;

const HEX = /^#[0-9a-f]{6}$/i;
const clip = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
const imageRef = (v: unknown, fallback = "") => {
  if (typeof v !== "string") return fallback;
  // Data-URL er bare reserve i demomodus (uten lagring). SVG slippes ikke inn som data-URL.
  if (/^data:image\/(png|jpeg|webp);base64,/.test(v) && v.length <= MAX_DATA_URL) return v;
  if (/^https:\/\//.test(v) && v.length <= 2000) return v;
  if (/^[\w-]{6,80}$/.test(v)) return v; // Unsplash-id fra demodataene
  return fallback;
};

/** Gjør vilkårlig input (fra skjema eller databasen) om til et gyldig oppsett. */
export function normalizeSiteConfig(input: unknown, base: SiteConfig): SiteConfig {
  const i = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const template = TEMPLATE_IDS.includes(i.template as TemplateId) ? (i.template as TemplateId) : base.template;
  return {
    template,
    name: clip(i.name, 60, base.name).trim() || base.name,
    logo: imageRef(i.logo, i.logo === "" ? "" : base.logo),
    primary: typeof i.primary === "string" && HEX.test(i.primary) ? i.primary : base.primary,
    accent: typeof i.accent === "string" && HEX.test(i.accent) ? i.accent : base.accent,
    font: i.font === "sans" || i.font === "serif" ? i.font : base.font,
    heroTitle: clip(i.heroTitle, 90, base.heroTitle),
    heroSubtitle: clip(i.heroSubtitle, 240, base.heroSubtitle),
    heroImage: imageRef(i.heroImage, base.heroImage),
    highlights: Array.isArray(i.highlights) ? i.highlights.slice(0, 3).map((h) => clip(h, 60)) : base.highlights,
    aboutTitle: clip(i.aboutTitle, 60, base.aboutTitle),
    aboutText: clip(i.aboutText, 3000, base.aboutText),
    aboutImage: imageRef(i.aboutImage, i.aboutImage === "" ? "" : base.aboutImage),
    email: clip(i.email, 120, base.email).trim(),
    phone: clip(i.phone, 40, base.phone).trim(),
    address: clip(i.address, 200, base.address),
    units: i.units === null ? null : Array.isArray(i.units) ? i.units.filter((u): u is string => typeof u === "string").slice(0, 500) : base.units,
    showAbout: typeof i.showAbout === "boolean" ? i.showAbout : base.showAbout,
    showContact: typeof i.showContact === "boolean" ? i.showContact : base.showContact,
    language: isGuestLang(i.language) ? i.language : base.language,
    seoTitle: clip(i.seoTitle, 70, base.seoTitle),
    seoDescription: clip(i.seoDescription, 170, base.seoDescription),
  };
}

/** «https://Book.MinHytte.no/» → «book.minhytte.no». Ugyldig gir tom streng. */
export function normalizeDomain(v: string): string {
  const d = v.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");
  return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d) ? d : "";
}

/**
 * Leser settings.website fra organisasjonen.
 * `demoPublished`: i demomodus regnes siden som publisert (med standardoppsettet) til verten
 * selv tar den ned, slik at demoen har en nettside å vise.
 */
export function readWebsiteSettings(
  settings: Record<string, unknown> | undefined,
  org: { name: string },
  heroImage = "",
  opts: { demoPublished?: boolean } = {},
): WebsiteSettings {
  const raw = (settings?.website ?? {}) as Partial<Record<keyof WebsiteSettings, unknown>>;
  const base = defaultSiteConfig(org, heroImage);
  const draft = normalizeSiteConfig(raw.draft, base);
  const unpublished = raw.unpublished === true;
  let published = raw.published ? normalizeSiteConfig(raw.published, base) : null;
  let publishedAt = published && typeof raw.publishedAt === "string" ? raw.publishedAt : null;
  if (!published && !unpublished && opts.demoPublished) {
    published = draft;
    publishedAt = null;
  }
  return { draft, published, publishedAt, ...(unpublished ? { unpublished } : {}) };
}

/** Publiser = kopier utkastet til publisert versjon. */
export function publishSettings(ws: WebsiteSettings, draft: SiteConfig, now = new Date()): WebsiteSettings {
  return { draft, published: draft, publishedAt: now.toISOString() };
}

/** Ta siden ned. Utkastet beholdes. */
export function unpublishSettings(ws: WebsiteSettings): WebsiteSettings {
  return { draft: ws.draft, published: null, publishedAt: null, unpublished: true };
}

/** Domenet underdomenene ligger på, f.eks. «nordichosts.northyhost.site». */
export const SITES_DOMAIN = (process.env.NEXT_PUBLIC_SITES_DOMAIN || "northyhost.site").toLowerCase();

/** Adressen der eget domene skal peke (CNAME). */
export const CNAME_TARGET = (process.env.NEXT_PUBLIC_SITES_CNAME || `sites.${SITES_DOMAIN}`).toLowerCase();

export function subdomainUrl(slug: string) {
  return `https://${slug}.${SITES_DOMAIN}`;
}

/** Bildereferanse (Unsplash-id fra demo eller full adresse) til adresse. */
export function imageUrl(ref: string, w = 1600) {
  if (!ref) return "";
  if (/^(https?:|data:)/.test(ref) || ref.startsWith("/")) return ref;
  return `https://images.unsplash.com/photo-${ref}?auto=format&fit=crop&w=${w}&q=70`;
}
