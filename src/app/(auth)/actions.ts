"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";
import { googleLoginEnabled } from "@/components/auth/google";
import { features } from "@/lib/features";
import { accessTokenAllows } from "@/lib/signup-access";

export type FormState = { error?: string; message?: string; fields?: Record<string, string> } | undefined;

const NOT_CONFIGURED = "Innloggingen er ikke åpnet ennå. Ta kontakt med oss, så hjelper vi deg.";

/** Gyldig invitasjonstoken (hex fra databasen), ellers tom streng. */
function inviteToken(value: FormDataEntryValue | null) {
  const v = typeof value === "string" ? value : "";
  return /^[a-f0-9]{16,128}$/i.test(v) ? v : "";
}

/** Tillat kun interne stier som mål etter innlogging. */
function safeNext(value: FormDataEntryValue | null, fallback = "/app") {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
}

function translateError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Feil e-post eller passord.";
  if (m.includes("email not confirmed")) return "Du må bekrefte e-postadressen først. Sjekk innboksen din.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Det finnes allerede en konto med denne e-postadressen. Prøv å logge inn.";
  if (m.includes("password should be") || m.includes("weak password"))
    return "Passordet er for svakt. Bruk minst 8 tegn med bokstaver og tall.";
  if (m.includes("rate limit") || m.includes("too many")) return "For mange forsøk. Vent litt og prøv igjen.";
  if (m.includes("same password")) return "Det nye passordet må være forskjellig fra det gamle.";
  return "Noe gikk galt. Prøv igjen om litt.";
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Fyll inn e-post og passord.", fields: { email } };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: translateError(error.message), fields: { email } };

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signInWithMagicLink(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Skriv inn e-postadressen din." };
  const supabase = await createClient();
  const next = safeNext(formData.get("next"));
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl()}/auth/callback?neste=${encodeURIComponent(next)}` },
  });
  if (error) return { error: translateError(error.message), fields: { email } };
  return { message: `Vi har sendt en innloggingslenke til ${email}.` };
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
  const fullName = String(formData.get("full_name") ?? "").trim();
  const company = String(formData.get("company_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const units = String(formData.get("units") ?? "");
  const fields = { full_name: fullName, company_name: company, email, units };
  // Invitert til et team: ikke lag egen organisasjon. Databasen melder brukeren inn i teamet.
  const invite = inviteToken(formData.get("invite"));

  // Åpen registrering er skrudd av: krever teaminvitasjon eller personlig lenke for akkurat denne e-posten.
  if (!features.openSignup && !invite && !accessTokenAllows(String(formData.get("access") ?? ""), email)) {
    return { error: "Vi tar inn nye kunder etter avtale. Ta kontakt for å bli kunde, eller bruk lenken du har fått av oss.", fields };
  }

  if (!fullName || !email || !password) return { error: "Fyll inn navn, e-post og passord.", fields };
  if (password.length < 8) return { error: "Passordet må ha minst 8 tegn.", fields };
  if (formData.get("terms") !== "on") return { error: "Du må godta vilkårene for å opprette konto.", fields };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback?neste=${invite ? encodeURIComponent(`/invitasjon/${invite}`) : "/app"}`,
      data: {
        full_name: fullName,
        // Databasetriggeren lager organisasjonen og gjør brukeren til eier.
        company_name: invite ? null : company || `${fullName.split(" ")[0]} sin utleie`,
        units_estimate: units || null,
        // Valgt pakke fra prissiden (?pakke=start|proff), for oppfølging/betaling.
        requested_plan: String(formData.get("plan") ?? "") || null,
      },
    },
  });
  if (error) return { error: translateError(error.message), fields };

  // Supabase returnerer en bruker uten identiteter hvis e-posten allerede finnes.
  if (data.user && data.user.identities?.length === 0) {
    return { error: translateError("already registered"), fields };
  }
  if (!data.session) {
    return { message: `Nesten ferdig! Vi har sendt en bekreftelseslenke til ${email}.` };
  }
  revalidatePath("/", "layout");
  // Invitert: triggeren har normalt meldt brukeren inn. Invitasjonssiden tar resten (annen e-post, utløpt).
  redirect(invite ? `/invitasjon/${invite}` : "/app/eiendommer");
}

export async function signInWithGoogle(formData: FormData) {
  if (!isSupabaseConfigured || !googleLoginEnabled) redirect("/logg-inn?feil=ikke-konfigurert");
  const supabase = await createClient();
  const next = safeNext(formData.get("next"));
  const origin = (await headers()).get("origin") ?? siteUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?neste=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/logg-inn?feil=oauth");
  redirect(data.url);
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Skriv inn e-postadressen din." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/auth/callback?neste=/tilbakestill-passord`,
  });
  // Samme svar uansett, så vi ikke avslører hvilke e-poster som har konto.
  return { message: `Hvis ${email} har en konto, får du en e-post med lenke for å lage nytt passord.` };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "Passordet må ha minst 8 tegn." };
  if (password !== confirm) return { error: "Passordene er ikke like." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: translateError(error.message) };
  redirect("/app?passord=oppdatert");
}

export async function createOrganization(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
  // Uten åpen registrering lages organisasjonen bare ved registrering via personlig lenke (databasetriggeren).
  const name = String(formData.get("company_name") ?? "").trim();
  if (!name) return { error: "Gi bedriften eller utleien din et navn." };
  const supabase = await createClient();
  if (!features.openSignup) {
    // Eieren (e-poster i OWNER_EMAILS i Vercel) kan alltid lage en bedrift, selv når registreringen er stengt.
    const { data: u } = await supabase.auth.getUser();
    if (!isOwnerEmail(u.user?.email)) return { error: "Vi tar inn nye kunder etter avtale. Ta kontakt for å bli kunde." };
  }
  const { data, error } = await supabase.rpc("create_organization", { org_name: name });
  if (error || !data) return { error: "Kunne ikke opprette organisasjonen. Prøv igjen.", fields: { company_name: name } };
  (await cookies()).set("fj_org", data.id, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  // Ny organisasjon er tom: start på eiendomssiden med «Kom i gang».
  redirect("/app/eiendommer");
}

export async function acceptInvitation(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!isSupabaseConfigured || !inviteToken(token)) redirect(`/invitasjon/${encodeURIComponent(token)}?feil=1`);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { invite_token: token });
  if (error || !data) redirect(`/invitasjon/${encodeURIComponent(token)}?feil=1`);
  (await cookies()).set("fj_org", data, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  redirect("/app");
}

/** Bytt aktiv organisasjon (for brukere med flere). */
export async function switchOrganization(formData: FormData) {
  const orgId = String(formData.get("organization_id") ?? "");
  (await cookies()).set("fj_org", orgId, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  redirect("/app");
}

export async function signOut() {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  (await cookies()).delete("fj_org");
  revalidatePath("/", "layout");
  redirect("/logg-inn");
}

/** E-poster som alltid kan lage en bedrift (kommaseparert i OWNER_EMAILS). Ligger bare i miljøet, aldri i koden. */
function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.OWNER_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}
