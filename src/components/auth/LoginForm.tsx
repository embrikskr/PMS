"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, signInWithGoogle, signInWithMagicLink } from "@/app/(auth)/actions";
import { Divider, Field, FormAlert, GoogleIcon, SubmitButton } from "./fields";
import { googleLoginEnabled } from "./google";

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [state, action] = useActionState(signIn, initialError ? { error: initialError } : undefined);
  const [magicState, magicAction] = useActionState(signInWithMagicLink, undefined);

  return (
    <div>
      {googleLoginEnabled && (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next ?? ""} />
            <SubmitButton variant="outline">
              <GoogleIcon /> Fortsett med Google
            </SubmitButton>
          </form>
          <Divider>eller</Divider>
        </>
      )}

      {mode === "password" ? (
        <form action={action} className="space-y-4">
          <input type="hidden" name="next" value={next ?? ""} />
          <FormAlert state={state} />
          <Field label="E-post" name="email" type="email" autoComplete="email" required defaultValue={state?.fields?.email} />
          <div>
            <Field label="Passord" name="password" type="password" autoComplete="current-password" required />
            <div className="mt-1.5 text-right">
              <Link href="/glemt-passord" className="text-xs font-medium text-fjord-600 hover:text-fjord-800">
                Glemt passordet?
              </Link>
            </div>
          </div>
          <SubmitButton>Logg inn</SubmitButton>
          <button type="button" onClick={() => setMode("magic")} className="w-full text-center text-sm text-fjord-600 hover:text-fjord-800">
            Send meg en innloggingslenke i stedet
          </button>
        </form>
      ) : (
        <form action={magicAction} className="space-y-4">
          <input type="hidden" name="next" value={next ?? ""} />
          <FormAlert state={magicState} />
          <Field label="E-post" name="email" type="email" autoComplete="email" required defaultValue={magicState?.fields?.email} />
          <SubmitButton>Send innloggingslenke</SubmitButton>
          <button type="button" onClick={() => setMode("password")} className="w-full text-center text-sm text-fjord-600 hover:text-fjord-800">
            Logg inn med passord
          </button>
        </form>
      )}
    </div>
  );
}
