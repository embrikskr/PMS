"use client";
/**
 * Klient for prismotoren (POST /api/pricing/preview). Regner forslag på
 * serveren med samme regler som cron-jobben, uten å lagre noe.
 */
import { useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import type { Property } from "./types";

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

const CABIN_TYPES = new Set(["Hytte", "Rorbu", "Lodge", "Hus"]);

export type PreviewInput = {
  property: Property;
  today: Date;
  days: number;
  nightlyRate: (p: Property, day: Date) => number;
  isBooked: (propertyId: string, day: Date) => boolean;
  useAi?: boolean;
  signal?: AbortSignal;
};

export async function fetchPreview({ property: p, today, days, nightlyRate, isBooked, useAi, signal }: PreviewInput): Promise<PropertySuggestions> {
  const currentPrices: Record<string, number> = {};
  const bookedNights: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    const key = format(day, "yyyy-MM-dd");
    currentPrices[key] = nightlyRate(p, day);
    if (isBooked(p.id, day)) bookedNights.push(key);
  }
  const res = await fetch("/api/pricing/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      basePrice: p.baseRate,
      minPrice: p.minRate || null,
      propertyType: CABIN_TYPES.has(p.type) ? "cabin" : "apartment",
      propertyName: p.name,
      city: p.city,
      currency: "NOK",
      days,
      currentPrices,
      bookedNights,
      defaultMinStay: p.minNights,
      useAi: !!useAi,
      rules: p.weekendRate && p.baseRate ? { weekendUpliftPct: Math.round((p.weekendRate / p.baseRate - 1) * 100) } : undefined,
    }),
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

/** Henter regelbaserte forslag for alle eiendommer. Null = laster eller feilet (bruk lokal reserve). */
export function usePricingSuggestions(input: Omit<PreviewInput, "property" | "signal"> & { properties: Property[] }) {
  const [data, setData] = useState<Record<string, PropertySuggestions>>({});
  const [error, setError] = useState<string | null>(null);
  const key = useMemo(
    () => input.properties.map((p) => `${p.id}:${p.baseRate}:${p.minRate}`).join("|") + `@${+input.today}:${input.days}`,
    [input.properties, input.today, input.days],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all(
      input.properties.map(async (p) => [p.id, await fetchPreview({ ...input, property: p, useAi: false, signal: ctrl.signal })] as const),
    )
      .then((entries) => setData(Object.fromEntries(entries)))
      .catch((err) => {
        if (!ctrl.signal.aborted) setError((err as Error).message);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, error, setProperty: (id: string, s: PropertySuggestions) => setData((d) => ({ ...d, [id]: s })) };
}

/** Lagre prisautopilot per eiendom på serveren (mode auto/suggest). Ignorerer demomodus. */
export async function savePricingMode(propertyId: string, auto: boolean) {
  const current = await fetch(`/api/pricing/settings?propertyId=${encodeURIComponent(propertyId)}`);
  if (!current.ok) return;
  const { settings } = await current.json();
  await fetch("/api/pricing/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ propertyId, ...settings, lastRunAt: undefined, mode: auto ? "auto" : "suggest" }),
  });
}

/**
 * Lagre prisreglene for en eiendom også i pricing_settings (det den daglige prisjobben leser).
 * Ignorerer demomodus (ingen database): der ligger reglene bare i org.settings.pricing_rules.
 */
export async function savePricingRulesRemote(propertyId: string, saved: { minPrice?: number | null; maxPrice?: number | null; useAi?: boolean; rules: unknown }) {
  const current = await fetch(`/api/pricing/settings?propertyId=${encodeURIComponent(propertyId)}`);
  if (!current.ok) return;
  const { settings } = await current.json();
  await fetch("/api/pricing/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      propertyId,
      mode: settings?.mode ?? "suggest",
      useAi: saved.useAi ?? settings?.useAi ?? true,
      minPrice: saved.minPrice ?? null,
      maxPrice: saved.maxPrice ?? null,
      rules: saved.rules,
    }),
  });
}
