"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { updateOrgSettingsAction } from "@/app/(app)/app/actions";
import { useData } from "@/lib/app/store";
import { useAppT } from "./AppI18n";
import { shellText } from "@/i18n/messages/app/shell";

/**
 * AI-nivå. Det finnes bare to:
 * - «Forslag»: Polaris AI lager utkast. Ingenting sendes til gjesten før du trykker send.
 * - «Halvautomatisk»: Polaris AI sender selv svar på enkle, forhåndsgodkjente spørsmål
 *   (wifi, parkering, inn-/utsjekk, veibeskrivelse) når svaret står i dataene dine.
 *   Alt annet venter på deg.
 */
/** Norsk forklaring. I komponenter: bruk useAiLevelText() som følger valgt språk. */
export const AI_LEVEL_TEXT = { draft: shellText.nb.aiLevel.draftHint, semi: shellText.nb.aiLevel.semiHint };

/** Forklaringen til de to nivåene på valgt språk. */
export function useAiLevelText(): { draft: string; semi: string } {
  const t = shellText[useAppT().locale].aiLevel;
  return { draft: t.draftHint, semi: t.semiHint };
}

export function AiLevel({
  semi,
  onChange,
  hints,
  size = "md",
  label,
  disabled,
}: {
  semi: boolean;
  onChange: (semi: boolean) => void;
  hints?: { draft: string; semi: string };
  size?: "sm" | "md";
  label?: string;
  disabled?: boolean;
}) {
  const t = shellText[useAppT().locale].aiLevel;
  const opts = [
    { semi: false, text: t.draft, hint: hints?.draft ?? t.draftHint },
    { semi: true, text: t.semi, hint: hints?.semi ?? t.semiHint },
  ];
  return (
    <div role="radiogroup" aria-label={label ?? t.label} className="inline-flex rounded-lg bg-sand-100 p-0.5 ring-1 ring-sand-200">
      {opts.map((o) => (
        <button
          key={o.text}
          type="button"
          role="radio"
          aria-checked={semi === o.semi}
          title={o.hint}
          disabled={disabled}
          onClick={() => onChange(o.semi)}
          className={clsx(
            "rounded-md font-medium transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60",
            size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]",
            semi === o.semi ? "bg-white text-fjord-900 shadow-sm ring-1 ring-sand-200" : "text-muted hover:text-fjord-800",
          )}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}

/**
 * Leser og lagrer AI-nivået for gjestesvar. Med database ligger nivået i
 * autopilot_settings (mode "draft" = Forslag, "auto" = Halvautomatisk). I
 * demomodus ligger det i organisasjonens innstillinger.
 */
export function useAiLevel() {
  const { org, mode } = useData();
  const saveError = shellText[useAppT().locale].aiLevel.saveError;
  const [semi, setSemiState] = useState(org.settings.ai_autopilot === true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const current = useRef<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (mode !== "live") return;
    let alive = true;
    fetch("/api/autopilot/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive || !j?.org) return;
        current.current = j.org;
        setSemiState(j.org.mode === "auto");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [mode]);

  const setSemi = useCallback(
    async (on: boolean) => {
      const before = semi;
      setError(null);
      setSemiState(on);
      setSaving(true);
      try {
        if (mode === "live") {
          // Behold øvrige innstillinger (stille timer, forsinkelse …), bytt bare nivå.
          const res = await fetch("/api/autopilot/settings", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...(current.current ?? {}), mode: on ? "auto" : "draft" }),
          });
          if (!res.ok) {
            const j = await res.json().catch(() => null);
            throw new Error(j?.error ?? saveError);
          }
          current.current = (await res.json().catch(() => null))?.org ?? current.current;
        }
        const r = await updateOrgSettingsAction({ ai_autopilot: on });
        if (mode !== "live" && !r.ok) throw new Error(r.error ?? saveError);
      } catch (e) {
        setSemiState(before);
        setError((e as Error).message);
      } finally {
        setSaving(false);
      }
    },
    [mode, semi, saveError],
  );

  return { semi, setSemi, error, saving };
}
