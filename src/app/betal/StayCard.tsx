import { CalendarDays, Moon, Users } from "lucide-react";
import type { Payment } from "@/lib/payments/types";

export function fmtDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("nb-NO", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

export function StayCard({ stay }: { stay: Payment["stay"] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
      {stay.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={stay.imageUrl}
          alt={stay.propertyName}
          className="h-48 w-full bg-[linear-gradient(135deg,#bfd3ed,#255fac)] object-cover text-transparent sm:h-56"
        />
      )}
      <div className="p-5">
        <h2 className="font-display text-xl font-semibold text-fjord-900">{stay.propertyName}</h2>
        {stay.unitName && <p className="text-sm text-muted">{stay.unitName}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 text-fjord-400" />
            <div>
              <dt className="text-xs text-muted">Innsjekk</dt>
              <dd className="font-medium">{fmtDate(stay.checkIn)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 text-fjord-400" />
            <div>
              <dt className="text-xs text-muted">Utsjekk</dt>
              <dd className="font-medium">{fmtDate(stay.checkOut)}</dd>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-fjord-400" />
            <span>{stay.nights} netter</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-fjord-400" />
            <span>{stay.guests} gjester</span>
          </div>
        </dl>
      </div>
    </div>
  );
}
