"use client";

import clsx from "clsx";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";

export function Field({
  label,
  name,
  type = "text",
  defaultValue,
  autoComplete,
  required,
  placeholder,
  hint,
  minLength,
  readOnly,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  autoComplete?: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  minLength?: number;
  readOnly?: boolean;
}) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <span className="relative mt-1.5 block">
        <input
          name={name}
          type={isPassword && show ? "text" : type}
          defaultValue={defaultValue}
          autoComplete={autoComplete}
          required={required}
          readOnly={readOnly}
          minLength={minLength}
          placeholder={placeholder}
          className={clsx(
            "block w-full rounded-lg border border-sand-300 bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm",
            "placeholder:text-muted/60 focus:border-fjord-400 focus:outline-none focus:ring-4 focus:ring-fjord-100",
            isPassword && "pr-10",
          )}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
            aria-label={show ? "Skjul passord" : "Vis passord"}
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function SubmitButton({ children, variant = "primary" }: { children: React.ReactNode; variant?: "primary" | "outline" }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={clsx(
        "flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60",
        variant === "primary"
          ? "bg-fjord-700 text-white shadow-sm hover:bg-fjord-800"
          : "border border-sand-300 bg-white text-ink hover:bg-sand-100",
      )}
    >
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function FormAlert({ state }: { state?: { error?: string; message?: string } }) {
  if (!state?.error && !state?.message) return null;
  return (
    <p
      role={state.error ? "alert" : "status"}
      className={clsx(
        "rounded-lg px-3.5 py-2.5 text-sm",
        state.error ? "bg-red-50 text-red-800 ring-1 ring-red-200" : "bg-fjord-50 text-fjord-800 ring-1 ring-fjord-200",
      )}
    >
      {state.error ?? state.message}
    </p>
  );
}

export function Divider({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
      <span className="h-px flex-1 bg-sand-300" />
      {children}
      <span className="h-px flex-1 bg-sand-300" />
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z" />
    </svg>
  );
}
