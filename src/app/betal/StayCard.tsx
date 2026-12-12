import { CalendarDays, Moon, Users } from "lucide-react";
import type { GuestLang } from "@/lib/guest-lang";
import { formatGuestDate, payT } from "@/lib/payments/i18n";
import type { Payment } from "@/lib/payments/types";

export function StayCard({ stay, lang = "nb" }: { stay: Payment["stay"]; lang?: GuestLang }) {
  const t = payT(lang);
  return (
    <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
      {stay.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stay.imageUrl} alt={stay.propertyName} className="h-48 w-full bg-sand-100 object-cover text-transparent sm:h-56" />
      )}
      <div className="p-5">
        <h2 className="font-display text-xl font-semibold text-fjord-900">{stay.propertyName}</h2>
        {stay.unitName && <p className="text-sm text-muted">{stay.unitName}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 text-fjord-400" />
            <div>
              <dt className="text-xs text-muted">{t.checkIn}</dt>
              <dd className="font-medium">{formatGuestDate(stay.checkIn, lang)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 text-fjord-400" />
            <div>
              <dt className="text-xs text-muted">{t.checkOut}</dt>
              <dd className="font-medium">{formatGuestDate(stay.checkOut, lang)}</dd>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-fjord-400" />
            <span>{t.nights(stay.nights)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-fjord-400" />
            <span>{t.guests(stay.guests)}</span>
          </div>
        </dl>
      </div>
    </div>
  );
}
