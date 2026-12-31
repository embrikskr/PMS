"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { aiLevelsText } from "@/i18n/messages/app/ai-levels";
import { AUTO_TOPICS, topicLevel, type GuestLevels, type Level } from "@/lib/autopilot/topics";
import { can } from "@/lib/permissions";
import { useData } from "@/lib/app/store";
import { useAppT } from "./AppI18n";
import { shellText } from "@/i18n/messages/app/shell";

/** Bryter med to nivåer, forslag og halvautomatisk. Brukes av prissiden. */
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
 * Hovedbryteren for gjestesvar: av, forslag eller halvautomatisk. Hvilke temaer AI svarer på
 * selv velges på /app/ai/niva; bryteren her endrer dem ikke.
 */
export function useAiLevel() {
  const { locale } = useAppT();
  const saveError = shellText[locale].aiLevel.saveError;
  const [settings, setSettings] = useState<GuestLevels | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/autopilot/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j?.org && setSettings(j.org))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const setMode = useCallback(
    async (mode: Level) => {
      const before = settings;
      setError(null);
      setSettings((s) => ({ topics: {}, ...s, mode }));
      setSaving(true);
      try {
        const res = await fetch("/api/autopilot/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode }) });
        const j = await res.json().catch(() => null);
        if (!res.ok || !j?.org) throw new Error();
        setSettings(j.org);
      } catch {
        setSettings(before);
        setError(saveError);
      } finally {
        setSaving(false);
      }
    },
    [settings, saveError],
  );

  return { settings, setMode, error, saving };
}

/** Bryter, forklaring av hva AI svarer på selv, og lenke til alle valgene. */
export function GuestAiLevel({ heading }: { heading: string }) {
  const { settings, setMode, error, saving } = useAiLevel();
  const { locale } = useAppT();
  const { role } = useData().user;
  const t = aiLevelsText[locale];
  const names = shellText[locale].aiLevel;
  const mode = settings?.mode;
  const own = settings ? AUTO_TOPICS.filter((x) => topicLevel(settings, x) === "auto").map((x) => t.topics[x].label.toLocaleLowerCase()) : [];
  const text = !settings ? "" : mode === "off" ? t.offHint : mode === "draft" ? names.draftHint : own.length ? t.answersSelf(own.join(", ")) : t.answersNone;
  const options: { id: Level; label: string }[] = [
    { id: "off", label: t.levels.off },
    { id: "draft", label: names.draft },
    { id: "auto", label: names.semi },
  ];
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{heading}</span>
        <div role="radiogroup" aria-label={names.label} className="inline-flex rounded-lg bg-sand-100 p-0.5 ring-1 ring-sand-200">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={mode === o.id}
              disabled={!settings || saving || !can(role, "automations.manage")}
              onClick={() => mode !== o.id && void setMode(o.id)}
              className={clsx("cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed", mode === o.id ? "bg-white text-fjord-900 shadow-sm ring-1 ring-sand-200" : "text-muted hover:text-fjord-800")}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-[11px] leading-snug text-muted">{text}</p>
      {error && <p className="text-[11px] text-rose-600" role="alert">{error}</p>}
      <Link href="/app/ai/niva" className="block text-[11px] font-medium text-fjord-600 hover:underline">{t.link}</Link>
    </div>
  );
}
