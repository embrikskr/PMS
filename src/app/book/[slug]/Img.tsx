import clsx from "clsx";

/** Bilde med rolig bakgrunn hvis det ikke laster (alt-teksten skjules). */
export function Img({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" className={clsx("bg-[linear-gradient(135deg,#bfd3ed,#255fac)] object-cover text-transparent", className)} />
  );
}
