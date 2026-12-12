"use client";
/**
 * Felles tilbakemelding for lagring i dashbordet. Viser bare «Lagret» når serveren
 * faktisk har svart ok, og feilen fra serveren ellers.
 *
 *   const save = useSave();
 *   <SaveButton state={save} onClick={() => save.run(() => updatePropertyAction(id, patch))} />
 *   <ActionError state={save} />
 */
import clsx from "clsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { Button } from "./ui";
import { useAppT } from "./AppI18n";
import { shellText } from "@/i18n/messages/app/shell";

const useFeedbackText = () => shellText[useAppT().locale].feedback;

/** Svaret alle server actions i dashbordet gir. */
export type ActionOutcome<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export interface SaveState {
  status: SaveStatus;
  error: string | null;
  /** Kjører en server action. Returnerer data ved ok, ellers null. */
  run: <T>(fn: () => Promise<ActionOutcome<T>>, opts?: { refresh?: boolean }) => Promise<T | null>;
  reset: () => void;
}

export function useSave(): SaveState {
  const router = useRouter();
  const t = useFeedbackText();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const run = useCallback<SaveState["run"]>(
    async (fn, opts) => {
      if (timer.current) clearTimeout(timer.current);
      setStatus("saving");
      setError(null);
      let r: ActionOutcome<unknown>;
      try {
        r = await fn();
      } catch {
        r = { ok: false, error: t.networkError };
      }
      if (!r.ok) {
        setStatus("error");
        setError(r.error || t.genericError);
        return null;
      }
      setStatus("saved");
      timer.current = setTimeout(() => setStatus("idle"), 2500);
      if (opts?.refresh !== false) router.refresh();
      return (r.data ?? (true as unknown)) as never;
    },
    [router, t],
  );
  const reset = useCallback(() => {
    setStatus("idle");
    setError(null);
  }, []);
  return { status, error, run, reset };
}

/** Lagreknapp: «Lagre» → «Lagrer …» → «Lagret» ut fra ekte svar. */
export function SaveButton({
  state,
  children,
  disabled,
  dirty,
  ...rest
}: Omit<React.ComponentProps<typeof Button>, "children"> & { state: Pick<SaveState, "status">; children?: React.ReactNode; dirty?: boolean }) {
  const t = useFeedbackText();
  const saving = state.status === "saving";
  const saved = state.status === "saved" && !dirty;
  return (
    <Button variant="primary" disabled={disabled || saving} aria-live="polite" {...rest}>
      {saving ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {t.saving}
        </>
      ) : saved ? (
        <>
          <Check className="h-4 w-4" />
          {t.saved}
        </>
      ) : (
        (children ?? t.save)
      )}
    </Button>
  );
}

/** Feilmelding fra siste forsøk. Tom når alt gikk bra. */
export function ActionError({ state, className }: { state: Pick<SaveState, "status" | "error">; className?: string }) {
  if (state.status !== "error" || !state.error) return null;
  return <InlineError className={className}>{state.error}</InlineError>;
}

export function InlineError({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p role="alert" className={clsx("flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200", className)}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function InlineNotice({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p role="status" className={clsx("rounded-xl bg-fjord-50 px-3 py-2 text-sm text-fjord-800 ring-1 ring-fjord-200", className)}>
      {children}
    </p>
  );
}

/** Merkelapp for det som ikke er bygget ferdig. */
export function ComingSoon({ className }: { className?: string }) {
  const t = useFeedbackText();
  return (
    <span className={clsx("inline-flex items-center rounded-full bg-sand-100 px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-inset ring-sand-200", className)}>
      {t.comingSoon}
    </span>
  );
}

/** Bekreftelse før noe slettes, arkiveres eller fjernes. */
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: React.ReactNode;
  confirmLabel: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useFeedbackText();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-fjord-950/40 p-4" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-label={title} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <p className="font-display text-lg font-semibold">{title}</p>
        <div className="mt-2 text-sm text-muted">{text}</div>
        {error && <InlineError className="mt-3">{error}</InlineError>}
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={onCancel} disabled={busy}>
            {t.cancel}
          </Button>
          <button type="button" onClick={onConfirm} disabled={busy} className="inline-flex h-9 cursor-pointer items-center justify-center rounded-xl bg-rose-600 px-3.5 text-sm font-medium text-white shadow-sm hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? t.wait : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
