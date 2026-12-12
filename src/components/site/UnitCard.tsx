import Link from "next/link";
import { MapPin, Star } from "lucide-react";
import { formatMoney } from "@/lib/billing/money";
import type { Listing } from "@/lib/booking";
import type { SiteText } from "@/lib/site/i18n";
import { Img } from "@/components/booking/Img";

export function UnitCard({ l, href, t, rounded }: { l: Listing; href: string; t: SiteText; rounded: string }) {
  return (
    <Link href={href} className="group block">
      <div className={`overflow-hidden ${rounded}`}>
        <Img src={l.images[0]} alt={l.name} className="aspect-[4/3] w-full transition duration-500 group-hover:scale-[1.03]" />
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{l.name}</h3>
          <p className="flex items-center gap-1 text-sm text-[var(--muted)]"><MapPin className="h-3.5 w-3.5 shrink-0" />{l.city}</p>
        </div>
        {l.rating && (
          <span className="flex shrink-0 items-center gap-1 text-sm"><Star className="h-3.5 w-3.5 fill-[var(--a)] text-[var(--a)]" />{l.rating.toFixed(2)}</span>
        )}
      </div>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {t.guestN(l.maxGuests)} · {t.bedrooms(l.bedrooms)}
      </p>
      {l.fromPrice > 0 && (
        <p className="mt-2 text-sm">
          {t.from} <span className="font-semibold">{formatMoney(l.fromPrice, l.currency)}</span> <span className="text-[var(--muted)]">{t.perNight}</span>
        </p>
      )}
    </Link>
  );
}
