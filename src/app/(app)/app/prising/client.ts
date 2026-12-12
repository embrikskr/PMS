"use client";
/**
 * Henter prisforslag fra prismotoren (POST /api/pricing/preview). Alt som sendes er
 * egne data: nåpriser, bookede netter, bookingtakt og vertens egne arrangementer.
 */
import { useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import type { Booking, Property } from "@/lib/app/types";
import type { Locale } from "@/i18n/config";
import { pricingText } from "@/i18n/messages/app/pricing";

export type NightSuggestion = {
  date: string;
  currentPrice: number;
  price: number;
  minStay?: number;
  reasons: string[];
  changed: boolean;
};

export type PropertySuggestions = {
  byDate: Record<string, NightSuggestion>;
  occupancyPct: number;
  summary: string | null;
  aiUsed: boolean;
};

export type HostEventInput = { name: string; from: string; to: string; adjustPct: number; propertyId?: string | null };

const CABIN_TYPES = new Set(["Hytte", "Rorbu", "Lodge", "Hus"]);

/** Nye bookinger (opprettet) siste 30 dager og de 30 før, for én eiendom. Blokkeringer teller ikke. */
export function bookingPace(bookings: Booking[], propertyId: string, today: Date) {
  const day = 86_400_000;
  let last30 = 0;
  let previous30 = 0;
  for (const b of bookings) {
    if (b.propertyId !== propertyId || b.status === "avbestilt" || (b.kind ?? "reservation") !== "reservation") continue;
    const age = (today.getTime() - b.createdAt.getTime()) / day;
    if (age < 0 || age > 60) continue;
    if (age <= 30) last30++;
    else previous30++;
  }
  return { last30, previous30 };
}

export type PreviewInput = {
  property: Property;
  today: Date;
  days: number;
  nightlyRate: (p: Property, day: Date) => number;
  isBooked: (propertyId: string, day: Date) => boolean;
  events: HostEventInput[];
  bookings: Booking[];
  useAi?: boolean;
  signal?: AbortSignal;
  /** Dashbordspråket: begrunnelsene i svaret kommer på dette språket. Sendes i adressen, ikke i dataene. */
  locale?: Locale;
};

/** Forespørselen til prismotoren. Egen funksjon så innholdet kan testes. */
export function buildPreviewBody({ property: p, today, days, nightlyRate, isBooked, events, bookings, useAi }: Omit<PreviewInput, "signal" | "locale">) {
  const currentPrices: Record<string, number> = {};
  const bookedNights: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    const key = format(day, "yyyy-MM-dd");
    currentPrices[key] = nightlyRate(p, day);
    if (isBooked(p.id, day)) bookedNights.push(key);
  }
  return {
    basePrice: p.baseRate,
    minPrice: p.minRate || null,
    propertyType: CABIN_TYPES.has(p.type) ? "cabin" : "apartment",
    propertyName: p.name,
    city: p.city,
    currency: p.currency ?? "NOK",
    days,
    currentPrices,
    bookedNights,
    defaultMinStay: p.minNights,
    useAi: !!useAi,
    rules: p.weekendRate && p.baseRate ? { weekendUpliftPct: Math.round((p.weekendRate / p.baseRate - 1) * 100) } : undefined,
    events: events.filter((e) => !e.propertyId || e.propertyId === p.id).map(({ name, from, to, adjustPct }) => ({ name, from, to, adjustPct })),
    bookingPace: bookingPace(bookings, p.id, today),
  };
}

export async function fetchPreview(input: PreviewInput): Promise<PropertySuggestions> {
  const locale = input.locale ?? "nb";
  if (!(input.property.baseRate > 0)) throw new Error(pricingText[locale].errors.baseRateFirst);
  const res = await fetch(`/api/pricing/preview?lang=${locale}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: input.signal,
    body: JSON.stringify(buildPreviewBody(input)),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `HTTP ${res.status}`);
  const data = (await res.json()) as { suggestions: NightSuggestion[]; occupancyPct: number; summary: string | null; aiUsed: boolean };
  return {
    byDate: Object.fromEntries(data.suggestions.map((s) => [s.date, s])),
    occupancyPct: data.occupancyPct,
    summary: data.summary,
    aiUsed: data.aiUsed,
  };
}

/** Regelbaserte forslag for alle eiendommer. Tomt mens det laster; error hvis prismotoren ikke svarer. */
export function usePricingSuggestions(input: Omit<PreviewInput, "property" | "signal" | "useAi"> & { properties: Property[] }) {
  const [data, setData] = useState<Record<string, PropertySuggestions>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const key = useMemo(
    () =>
      input.properties.map((p) => `${p.id}:${p.baseRate}:${p.minRate}:${p.weekendRate ?? ""}`).join("|") +
      `@${+input.today}:${input.days}:${input.locale ?? "nb"}#` +
      input.events.map((e) => `${e.name}:${e.from}:${e.to}:${e.adjustPct}:${e.propertyId ?? ""}`).join("|"),
    [input.properties, input.today, input.days, input.events, input.locale],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    Promise.allSettled(
      input.properties
        .filter((p) => p.baseRate > 0)
        .map(async (p) => [p.id, await fetchPreview({ ...input, property: p, useAi: false, signal: ctrl.signal })] as const),
    ).then((results) => {
      if (ctrl.signal.aborted) return;
      const ok = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      setData(Object.fromEntries(ok));
      if (failed) setError((failed.reason as Error)?.message ?? pricingText[input.locale ?? "nb"].errors.engineDown);
      setLoading(false);
    });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, loading, error, setProperty: (id: string, s: PropertySuggestions) => setData((d) => ({ ...d, [id]: s })) };
}
