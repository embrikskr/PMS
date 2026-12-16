"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInWithGoogle, signUp } from "@/app/(auth)/actions";
import { Divider, Field, FormAlert, GoogleIcon, SubmitButton } from "./fields";
import { googleLoginEnabled } from "./google";

/** `invite`: token fra en teaminvitasjon. Da lages ingen egen organisasjon. */
export function SignupForm({ plan, invite, access }: { plan?: string; invite?: string; /** Personlig lenke fra /admin/tilgang: e-posten er låst. */ access?: { token: string; email: string } }) {
  const [state, action] = useActionState(signUp, undefined);

  if (state?.message) {
    return (
      <div className="space-y-4">
        <FormAlert state={state} />
        <p className="text-sm text-muted">Klikk på lenken i e-posten for å aktivere kontoen. Sjekk søppelpost hvis den ikke dukker opp.</p>
      </div>
    );
  }

  return (
    <div>
      {googleLoginEnabled && !access && (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={invite ? `/invitasjon/${invite}` : "/kom-i-gang"} />
            <SubmitButton variant="outline">
              <GoogleIcon /> Registrer deg med Google
            </SubmitButton>
          </form>
          <Divider>eller med e-post</Divider>
        </>
      )}
      <form action={action} className="space-y-4">
        <FormAlert state={state} />
        <input type="hidden" name="plan" value={plan ?? ""} />
        <input type="hidden" name="invite" value={invite ?? ""} />
        <input type="hidden" name="access" value={access?.token ?? ""} />
        <Field label="Fullt navn" name="full_name" autoComplete="name" required defaultValue={state?.fields?.full_name} />
        {!invite && (
          <Field
            label="Bedrift eller utleienavn"
            name="company_name"
            autoComplete="organization"
            placeholder="F.eks. Fjellhytter AS"
            defaultValue={state?.fields?.company_name}
          />
        )}
        <Field
          label="E-post"
          name="email"
          type="email"
          autoComplete="email"
          required
          readOnly={Boolean(access)}
          defaultValue={access?.email ?? state?.fields?.email}
          hint={invite ? "Bruk adressen invitasjonen ble sendt til." : access ? "Lenken gjelder denne adressen." : undefined}
        />
        <Field label="Passord" name="password" type="password" autoComplete="new-password" required minLength={8} hint="Minst 8 tegn." />
        {!invite && <label className="block">
          <span className="text-sm font-medium text-ink">Hvor mange enheter leier du ut?</span>
          <select
            name="units"
            defaultValue={state?.fields?.units ?? ""}
            className="mt-1.5 block w-full rounded-lg border border-sand-300 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-fjord-400 focus:outline-none focus:ring-4 focus:ring-fjord-100"
          >
            <option value="">Velg</option>
            <option value="1">1</option>
            <option value="2-5">2–5</option>
            <option value="6-20">6–20</option>
            <option value="21-50">21–50</option>
            <option value="50+">Over 50</option>
          </select>
        </label>}
        <label className="flex items-start gap-2.5 text-sm text-muted">
          <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 rounded border-sand-300 accent-fjord-700" />
          <span>
            Jeg godtar{" "}
            <Link href="/vilkar" className="font-medium text-fjord-600 hover:underline">
              vilkårene
            </Link>{" "}
            og{" "}
            <Link href="/personvern" className="font-medium text-fjord-600 hover:underline">
              personvernerklæringen
            </Link>
            .
          </span>
        </label>
        <SubmitButton>Opprett konto</SubmitButton>
        {!invite && <p className="text-center text-xs text-muted">Du velger pakke etter at kontoen er opprettet.</p>}
      </form>
    </div>
  );
}
