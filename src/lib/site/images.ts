/**
 * Bilder til vertsnettsiden. Tidligere ble logoen lagret som base64 (data-URL) rett i innstillingene,
 * slik at hver sidevisning dro med seg hele bildet i HTML-en. Nå lastes bilder opp til Supabase Storage
 * (bøtta «site-images») og bare adressen lagres. Demomodus har ikke lager og bruker en liten data-URL.
 */
export const SITE_IMAGE_BUCKET = "site-images";
export const SITE_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** Største side (px) etter nedskalering i nettleseren. */
export const IMAGE_MAX_SIDE = { logo: 480, photo: 2000 } as const;
/** I demomodus (data-URL) holder vi bildene mye mindre. */
export const DEMO_IMAGE_MAX_SIDE = { logo: 320, photo: 1100 } as const;

export interface ImageType {
  mime: "image/png" | "image/jpeg" | "image/webp";
  ext: "png" | "jpg" | "webp";
}

/** Leser filtypen fra de første bytene. Stoler ikke på filnavn eller oppgitt type. */
export function sniffImageType(b: Uint8Array): ImageType | null {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return { mime: "image/png", ext: "png" };
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: "image/webp", ext: "webp" };
  return null;
}

/** Ny størrelse når lengste side skal være høyst `max` (aldri oppskalering). */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!longest || longest <= max) return { width: Math.round(width), height: Math.round(height) };
  const k = max / longest;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/**
 * Smalere variant av et bilde til lister og kort. Unsplash-adresser (demodata) og Supabase-bilder
 * («/object/public/» → «/render/image/public/» krever betalt plan, så de lar vi være) håndteres her.
 */
export function sizedImage(url: string, width: number): string {
  if (/^https:\/\/images\.unsplash\.com\//.test(url)) return url.replace(/([?&])w=\d+/, `$1w=${width}`);
  return url;
}
