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
import type { AreaData } from "@/lib/pricing/market/area";
import type { CompData } from "@/lib/pricing/market/comps";
import type { Research } from "@/lib/pricing/market/research";
import type { PropertyPricingRules } from "@/lib/pricing/settings";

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
  /** SSB-belegg for området og arrangementer i nærheten. Null hvis serveren ikke fant noe. */
  area: AreaData | null;
  /** Samletall for sammenlignbare boliger. Null uten markedstall for stedet. */
  comps: CompData | null;
  /** Funn fra AI-ens nettsøk for stedet. */
  research: Research | null;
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
  /** Minimum netter som står i kalenderen for natten (overstyring), ellers undefined. */
  currentMinStay?: (p: Property, day: Date) => number | null | undefined;
  events: HostEventInput[];
  bookings: Booking[];
  useAi?: boolean;
  /** Prisregler verten har lagret for eiendommen (org.settings.pricing_rules). */
  saved?: PropertyPricingRules | null;
  /** false = hopp over arrangementer (Ticketmaster). */
  withEvents?: boolean;
  /** Netter verten har satt pris på selv. Prismotoren lar dem være. */
  lockedNights?: string[];
  signal?: AbortSignal;
  /** Dashbordspråket: begrunnelsene i svaret kommer på dette språket. Sendes i adressen, ikke i dataene. */
  locale?: Locale;
};

/** Forespørselen til prismotoren. Egen funksjon så innholdet kan testes. */
export function buildPreviewBody({ property: p, today, days, nightlyRate, isBooked, currentMinStay, events, bookings, useAi, saved, withEvents, lockedNights }: Omit<PreviewInput, "signal" | "locale">) {
  const currentPrices: Record<string, number> = {};
  const bookedNights: string[] = [];
  const currentMinStays: Record<string, number> = {};
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    const key = format(day, "yyyy-MM-dd");
    currentPrices[key] = nightlyRate(p, day);
    if (isBooked(p.id, day)) bookedNights.push(key);
    const ms = currentMinStay?.(p, day);
    if (ms) currentMinStays[key] = ms;
  }
  return {
    currentMinStays,
    lockedNights: lockedNights ?? [],
    basePrice: saved?.rules.basePrice ?? p.baseRate,
    minPrice: saved ? (saved.minPrice ?? null) : p.minRate || null,
    maxPrice: saved?.maxPrice ?? null,
    propertyType: CABIN_TYPES.has(p.type) ? "cabin" : "apartment",
    propertyName: p.name,
    bedrooms: p.bedrooms ?? null,
    maxGuests: p.maxGuests || null,
    city: p.city,
    country: p.country,
    withEvents: withEvents ?? true,
    currency: p.currency ?? "NOK",
    days,
    currentPrices,
    bookedNights,
    defaultMinStay: p.minNights,
    useAi: !!useAi,
    rules: saved?.rules ?? defaultRulesFor(p),
    events: events.filter((e) => !e.propertyId || e.propertyId === p.id).map(({ name, from, to, adjustPct }) => ({ name, from, to, adjustPct })),
    bookingPace: bookingPace(bookings, p.id, today),
  };
}

/** Standardreglene for en eiendom før verten har lagret egne: helgetillegget følger helgeprisen. */
export function defaultRulesFor(p: Property) {
  return p.weekendRate && p.baseRate ? { weekendUpliftPct: Math.round((p.weekendRate / p.baseRate - 1) * 100) } : undefined;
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
  const data = (await res.json()) as { suggestions: NightSuggestion[]; occupancyPct: number; summary: string | null; aiUsed: boolean; area?: AreaData | null; comps?: CompData | null; research?: Research | null };
  return {
    byDate: Object.fromEntries(data.suggestions.map((s) => [s.date, s])),
    occupancyPct: data.occupancyPct,
    summary: data.summary,
    aiUsed: data.aiUsed,
    area: data.area ?? null,
    comps: data.comps ?? null,
    research: data.research ?? null,
  };
}

/** Som Promise.allSettled, men med høyst `size` kall i gang samtidig. */
export async function settledPool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]).then(
          (value) => ({ status: "fulfilled", value }) as const,
          (reason) => ({ status: "rejected", reason }) as const,
        );
      }
    }),
  );
  return out;
}

/** Regelbaserte forslag for alle eiendommer. Tomt mens det laster; error hvis prismotoren ikke svarer. */
export function usePricingSuggestions(input: Omit<PreviewInput, "property" | "signal" | "useAi" | "saved"> & { properties: Property[]; savedRules: Record<string, PropertyPricingRules>; locks?: Record<string, string[]>; refresh?: number }) {
  const [data, setData] = useState<Record<string, PropertySuggestions>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const key = useMemo(
    () =>
      input.properties.map((p) => `${p.id}:${p.baseRate}:${p.minRate}:${p.weekendRate ?? ""}`).join("|") +
      `@${+input.today}:${input.days}:${input.locale ?? "nb"}#` +
      input.events.map((e) => `${e.name}:${e.from}:${e.to}:${e.adjustPct}:${e.propertyId ?? ""}`).join("|") +
      `#${JSON.stringify(input.savedRules)}#${JSON.stringify(input.locks ?? {})}#${input.refresh ?? 0}`,
    [input.properties, input.today, input.days, input.events, input.locale, input.savedRules, input.locks, input.refresh],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    // Høyst åtte om gangen: med over hundre hytter ville alle på én gang gitt kø hos serveren.
    settledPool(
      input.properties.filter((p) => p.baseRate > 0),
      8,
      async (p) => [p.id, await fetchPreview({ ...input, property: p, saved: input.savedRules[p.id] ?? null, lockedNights: input.locks?.[p.id], useAi: false, signal: ctrl.signal })] as const,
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

/** Ledige netter der prismotoren vil endre pris eller minimum netter. Automatisk prising bruker alle. */
export function pendingChanges(byDate: Record<string, NightSuggestion>): NightSuggestion[] {
  return Object.values(byDate).filter((n) => n.price !== n.currentPrice || n.minStay != null);
}
