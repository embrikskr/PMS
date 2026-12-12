"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Bath, BedDouble, CheckCircle2, Clock, Dog, Flame, Loader2, Minus, Plus, Sailboat, Snowflake, Sparkles } from "lucide-react";
import { addonQuantity, UNIT_LABEL } from "@/lib/cabin/calc";
import type { Addon, AddonOrder } from "@/lib/cabin/types";

const ICONS = { flame: Flame, bed: BedDouble, bath: Bath, dog: Dog, clock: Clock, snowflake: Snowflake, sparkles: Sparkles, sailboat: Sailboat };

export function Shop({
  token,
  booking,
  property,
  guestFirstName,
  addons,
  orders,
}: {
  token: string;
  booking: { code: string; checkIn: string; checkOut: string; nights: number; guests: number };
  property: { name: string; image: string | null; country: string };
  guestFirstName: string;
  addons: (Addon & { available: boolean })[];
  orders: { id: string; items: AddonOrder["items"]; total: number; status: AddonOrder["status"]; paymentId: string | null }[];
}) {
  const currency = property.country === "SE" ? "SEK" : property.country === "DK" ? "DKK" : "NOK";
  const money = (n: number) => new Intl.NumberFormat("nb-NO", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  const [pick, setPick] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = useMemo(
    () => addons.reduce((s, a) => s + a.price * addonQuantity(a.unit, pick[a.id] ?? 0, { nights: booking.nights, guests: booking.guests }), 0),
    [addons, pick, booking.nights, booking.guests],
  );
  const date = (iso: string) => new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long" });

  const set = (a: Addon, n: number) => setPick((p) => ({ ...p, [a.id]: Math.max(0, Math.min(a.unit === "per_person" ? booking.guests : 20, n)) }));

  async function order() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tillegg/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choices: pick }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Noe gikk galt");
      window.location.href = data.payUrl;
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="pb-24">
      {property.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={property.image} alt="" className="mb-6 h-44 w-full rounded-2xl bg-[linear-gradient(135deg,#a9d2ce,#0f3d3e)] object-cover" />
      )}
      <h1 className="font-display text-2xl font-semibold text-fjord-900">Gjør oppholdet enda bedre{guestFirstName ? `, ${guestFirstName}` : ""}</h1>
      <p className="mt-1 text-sm text-muted">
        {property.name} · {date(booking.checkIn)}–{date(booking.checkOut)} · {booking.guests} gjester
      </p>

      {orders.length > 0 && (
        <div className="mt-6 space-y-2">
          {orders.map((o) => (
            <div key={o.id} className="flex items-start justify-between gap-3 rounded-xl bg-white p-3 text-sm ring-1 ring-sand-200">
              <span>
                {o.status === "bestilt" ? "Venter på betaling: " : <CheckCircle2 className="mr-1 inline h-4 w-4 text-emerald-600" />}
                {o.items.map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name)).join(", ")}
              </span>
              {o.status === "bestilt" && o.paymentId ? (
                <a href={`/betal/${o.paymentId}`} className="shrink-0 font-medium text-fjord-700 underline">
                  Betal {money(o.total)}
                </a>
              ) : (
                <span className="shrink-0 text-muted">{money(o.total)}</span>
              )}
            </div>
          ))}
        </div>
      )}

      <ul className="mt-6 space-y-3">
        {addons.map((a) => {
          const Icon = ICONS[a.icon] ?? Sparkles;
          const n = pick[a.id] ?? 0;
          const toggle = a.unit === "per_opphold" || a.unit === "per_natt";
          return (
            <li key={a.id} className={clsx("rounded-2xl bg-white p-4 ring-1", n > 0 ? "ring-fjord-400" : "ring-sand-200", !a.available && "opacity-50")}>
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-fjord-50 p-2 text-fjord-600">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{a.name}</p>
                  <p className="text-sm text-muted">{a.description}</p>
                  <p className="mt-1 text-sm">
                    <span className="font-semibold">{money(a.price)}</span> <span className="text-muted">{UNIT_LABEL[a.unit]}</span>
                  </p>
                  {!a.available && <p className="mt-1 text-xs text-muted">Må bestilles senest {a.orderDeadlineHours} timer før ankomst.</p>}
                </div>
                {a.available &&
                  (toggle ? (
                    <button onClick={() => set(a, n > 0 ? 0 : 1)} className={clsx("h-9 cursor-pointer rounded-xl px-4 text-sm font-medium", n > 0 ? "bg-fjord-800 text-white" : "bg-sand-100 ring-1 ring-sand-300")}>
                      {n > 0 ? "Valgt" : "Legg til"}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button onClick={() => set(a, n - 1)} aria-label={`Færre ${a.name}`} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-sand-100 ring-1 ring-sand-300">
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-5 text-center tabular-nums">{n}</span>
                      <button onClick={() => set(a, n + 1)} aria-label={`Flere ${a.name}`} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-sand-100 ring-1 ring-sand-300">
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
              </div>
            </li>
          );
        })}
      </ul>

      {total > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-sand-200 bg-white/95 p-4 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
            <div>
              <p className="text-xs text-muted">Totalt inkl. mva</p>
              <p className="text-xl font-semibold tabular-nums">{money(total)}</p>
            </div>
            <button onClick={order} disabled={busy} className="flex h-12 cursor-pointer items-center gap-2 rounded-xl bg-fjord-800 px-6 font-semibold text-white disabled:opacity-60">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Gå til betaling
            </button>
          </div>
          {error && <p className="mx-auto mt-2 max-w-3xl text-sm text-rose-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
