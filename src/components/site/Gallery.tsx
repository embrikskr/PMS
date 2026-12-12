"use client";
import { useState } from "react";
import { Images } from "lucide-react";
import { SiteImg } from "./SiteImg";

/** Bildegalleri for en enhet: tre bilder øverst, resten vises når gjesten ber om det. */
export function Gallery({ images, name, rounded, labels }: { images: string[]; name: string; rounded: string; labels: { showAll: string; showFewer: string; photos: string } }) {
  const [open, setOpen] = useState(false);
  const rest = images.slice(3);
  return (
    <section aria-label={labels.photos}>
      <div className={`grid gap-2 overflow-hidden ${rounded} ${images.length > 1 ? "sm:h-[440px] sm:grid-cols-[2fr_1fr] sm:grid-rows-2" : "sm:h-[440px]"}`}>
        <SiteImg src={images[0] ?? ""} alt={name} width={1600} sizes="(min-width: 640px) 66vw, 100vw" priority className="h-64 w-full sm:row-span-2 sm:h-full" />
        {images.slice(1, 3).map((src, i) => (
          <SiteImg key={src + i} src={src} alt={`${name} ${i + 2}`} width={800} sizes="33vw" className="hidden h-full w-full sm:block" />
        ))}
      </div>
      {images.length > 1 && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-medium hover:border-[var(--p)] ${rest.length === 0 ? "sm:hidden" : ""}`}
        >
          <Images className="h-4 w-4" />
          {open ? labels.showFewer : labels.showAll}
        </button>
      )}
      {open && (
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-3">
          {images.slice(1).map((src, i) => (
            <SiteImg key={src + i} src={src} alt={`${name} ${i + 2}`} width={1000} sizes="(min-width: 1024px) 33vw, 50vw" className={`aspect-[4/3] w-full ${i < 2 ? "sm:hidden" : ""}`} />
          ))}
        </div>
      )}
    </section>
  );
}
