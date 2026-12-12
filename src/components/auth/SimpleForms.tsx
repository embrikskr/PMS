"use client";

import { useActionState } from "react";
import { createOrganization, requestPasswordReset, updatePassword } from "@/app/(auth)/actions";
import { Field, FormAlert, SubmitButton } from "./fields";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormAlert state={state} />
      {!state?.message && (
        <>
          <Field label="E-post" name="email" type="email" autoComplete="email" required />
          <SubmitButton>Send lenke</SubmitButton>
        </>
      )}
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormAlert state={state} />
      <Field label="Nytt passord" name="password" type="password" autoComplete="new-password" required minLength={8} />
      <Field label="Gjenta passord" name="confirm" type="password" autoComplete="new-password" required minLength={8} />
      <SubmitButton>Lagre nytt passord</SubmitButton>
    </form>
  );
}

export function OnboardingForm({ defaultName }: { defaultName?: string }) {
  const [state, action] = useActionState(createOrganization, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormAlert state={state} />
      <Field
        label="Bedrift eller utleienavn"
        name="company_name"
        required
        autoComplete="organization"
        defaultValue={state?.fields?.company_name ?? defaultName}
        placeholder="F.eks. Fjellhytter AS"
      />
      <SubmitButton>Opprett og gå til dashbordet</SubmitButton>
    </form>
  );
}
