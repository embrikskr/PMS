"use client";
/**
 * «Kom i gang»-sjekkliste for nye organisasjoner. Leser ekte tilstand fra useData().
 * Skjules når alt er gjort. Kan brukes på oversikten også:
 *   <OnboardingChecklist paymentsReady={...} />
 */
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { Card } from "@/components/app/ui";
import { useData } from "@/lib/app/store";
import { useAppT } from "@/components/app/AppI18n";
import { propertiesText } from "@/i18n/messages/app/properties";

export interface OnboardingStep {
  id: "property" | "calendar" | "payments" | "website";
  title: string;
  text: string;
  href: string;
  /** undefined = vet ikke (vises uten hake). */
  done: boolean | undefined;
}

export function useOnboardingSteps(paymentsReady?: boolean): OnboardingStep[] {
  const { properties, org, mode } = useData();
  const t = propertiesText[useAppT().locale].onboarding;
  const website = org.settings.website as { published?: unknown } | undefined;
  // Demo: nettsiden regnes som publisert til verten selv tar den ned (se site/config).
  const published = website ? Boolean(website.published) : mode === "demo";
  return [
    { id: "property", ...t.property, href: "/app/eiendommer", done: properties.length > 0 },
    { id: "calendar", ...t.calendar, href: "/app/kanaler", done: properties.some((p) => p.channels.some((c) => c !== "direct")) },
    { id: "payments", ...t.payments, href: "/app/innstillinger/betaling", done: paymentsReady },
    { id: "website", ...t.website, href: "/app/nettside", done: published },
  ];
}

export function OnboardingChecklist({ paymentsReady, onAddProperty, className }: { paymentsReady?: boolean; onAddProperty?: () => void; className?: string }) {
  const steps = useOnboardingSteps(paymentsReady);
  const t = propertiesText[useAppT().locale].onboarding;
  if (steps.every((s) => s.done === true)) return null;
  const doneCount = steps.filter((s) => s.done).length;
  const row = "flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-sand-50";
  return (
    <Card className={className}>
      <div className="flex items-baseline justify-between px-5 pt-4">
        <h2 className="text-[15px] font-semibold">{t.title}</h2>
        <span className="text-xs text-muted">{t.progress(doneCount, steps.length)}</span>
      </div>
      <ol className="p-2">
        {steps.map((s, i) => {
          const body = (
            <>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${s.done ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-sand-100 text-muted ring-1 ring-sand-200"}`}>
                {s.done ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-medium ${s.done ? "text-muted line-through decoration-sand-300" : ""}`}>{s.title}</span>
                {!s.done && <span className="block text-xs text-muted">{s.text}</span>}
              </span>
              {!s.done && <ChevronRight className="h-4 w-4 text-muted" />}
            </>
          );
          return (
            <li key={s.id}>
              {s.id === "property" && !s.done && onAddProperty ? (
                <button type="button" onClick={onAddProperty} className={`${row} cursor-pointer`}>{body}</button>
              ) : (
                <Link href={s.href} className={row}>{body}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
