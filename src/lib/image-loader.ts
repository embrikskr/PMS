/**
 * Bildeadresser for next/image. Unsplash skalerer bildene selv (w og q i adressen), så nettleseren
 * henter dem rett derfra. Da slipper serveren vår å laste ned og skalere hvert bilde, noe som ga
 * tidsavbrudd (TimeoutError etter 7 sekunder) på trege nett og brukte bildekvoten hos Vercel.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  if (src.startsWith("https://images.unsplash.com/")) {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(quality ?? 75));
    if (!url.searchParams.has("auto")) url.searchParams.set("auto", "format");
    if (!url.searchParams.has("fit")) url.searchParams.set("fit", "crop");
    return url.toString();
  }
  // Egne filer og andre kilder vises som de er.
  return src.includes("?") ? `${src}&w=${width}` : `${src}?w=${width}`;
}
