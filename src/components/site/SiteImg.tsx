import clsx from "clsx";
import { sizedImage } from "@/lib/site/images";

/**
 * Bilde på vertens nettside. Laster sent (unntatt toppbildet), henter en bredde som passer
 * plassen, og viser rolig bakgrunn hvis bildet ikke laster.
 */
export function SiteImg({
  src,
  alt,
  className,
  width = 1200,
  sizes,
  priority,
}: {
  src: string;
  alt: string;
  className?: string;
  /** Største bredde bildet vises i (CSS-piksler × ca. 2 for skarpe skjermer). */
  width?: number;
  sizes?: string;
  priority?: boolean;
}) {
  if (!src) return <div aria-hidden className={clsx("bg-[var(--line)]", className)} />;
  const half = sizedImage(src, Math.round(width / 2));
  const full = sizedImage(src, width);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={full}
      srcSet={half !== full ? `${half} ${Math.round(width / 2)}w, ${full} ${width}w` : undefined}
      sizes={half !== full ? (sizes ?? "100vw") : undefined}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={clsx("bg-[var(--line)] object-cover text-transparent", className)}
    />
  );
}
