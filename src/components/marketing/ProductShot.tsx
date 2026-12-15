import Image from "next/image";
import clsx from "clsx";

/**
 * Ekte skjermbilder av appen (public/produkt), tatt fra /app med demodata.
 * Lag nye med samme utsnitt når appen endrer seg (se docs eller tråden om nettsiden).
 */
const shots = {
  kalender: { w: 2236, h: 1208, alt: "Kalenderen med bookinger fra alle kanaler" },
  innboks: { w: 1794, h: 1040, alt: "Innboksen med meldinger fra gjestene" },
  prising: { w: 2240, h: 1200, alt: "Smart prising med priser per natt" },
  nettside: { w: 1400, h: 840, alt: "Din egen bookingside" },
  okonomi: { w: 2240, h: 1280, alt: "Økonomi med inntekter og kostnader" },
  oppgaver: { w: 2240, h: 1240, alt: "Oppgaver og renhold per person" },
  rapporter: { w: 1672, h: 1080, alt: "Rapport per eiendom" },
  eiere: { w: 2240, h: 1240, alt: "Eiere og oppgjør" },
  guidebok: { w: 2240, h: 1240, alt: "Digitale gjesteguider" },
  smartlas: { w: 2240, h: 1240, alt: "Dørkoder til smartlås" },
} as const;

export type ShotName = keyof typeof shots;

/** Hvilket skjermbilde som vises ved hver funksjon. */
export const featureShot: Record<string, ShotName> = {
  kanalstyring: "kalender",
  kalender: "kalender",
  innboks: "innboks",
  ai: "innboks",
  "dynamisk-prising": "prising",
  direktebooking: "nettside",
  betaling: "okonomi",
  "renhold-og-oppgaver": "oppgaver",
  rapporter: "rapporter",
  eierportal: "eiere",
  gjesteguide: "guidebok",
  smartlas: "smartlas",
};

export function ProductShot({
  slug,
  className,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  crop,
}: {
  slug: string;
  className?: string;
  sizes?: string;
  /** Fast høyde: bildet fylles fra øverste venstre hjørne. Uten crop vises hele bildet. */
  crop?: boolean;
}) {
  const name = featureShot[slug] ?? "kalender";
  const s = shots[name];
  return (
    <div className={clsx("overflow-hidden bg-white ring-1 ring-fjord-900/10", crop && "relative", className)}>
      {crop ? (
        <Image src={`/produkt/${name}.webp`} alt={s.alt} fill sizes={sizes} className="object-cover object-left-top" />
      ) : (
        <Image src={`/produkt/${name}.webp`} alt={s.alt} width={s.w} height={s.h} sizes={sizes} className="h-auto w-full" />
      )}
    </div>
  );
}
