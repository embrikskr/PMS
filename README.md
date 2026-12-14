# Northyhost

Utleiesystem (PMS) for korttidsutleie i Norden. Next.js 15 (App Router), TypeScript, Tailwind CSS v4.

## Struktur

- `src/app/(marketing)/` – offentlig nettside (forside, funksjoner, priser, …)
- `src/app/(auth)/` – innlogging og registrering (egen PR)
- `src/app/(app)/app/` – dashboardet (rute `/app/*`)
- `src/components/brand/` – logo, delt
- `src/components/marketing/` – komponenter for nettsiden
- `src/components/app/` – komponenter for dashboardet
- `src/app/globals.css` – delte merkevaretokens (`@theme`)

## Kom i gang

```bash
npm install
npm run dev
```

## Database og innlogging (Supabase, EU)

- Migrasjoner: `supabase/migrations/` (kjøres i rekkefølge). Kjerne: `organizations`, `profiles`,
  `organization_members` (roller `owner|admin|manager|staff|cleaner`), `properties` → `units` → `rate_plans`
  og `unit_calendar` (ARI, modellert etter Channex), `guests`, `bookings`, `conversations`/`messages`,
  `message_templates`, `tasks`, `reviews`, `expenses`, `owners`, `api_keys`, `webhook_endpoints`,
  `activity_log`, `ai_usage`. Kanaltabeller og betaling ligger i egne migrasjoner.
- Flerleietaker: alle tabeller har `organization_id` og RLS. Bruk `is_org_member(org)`,
  `has_org_role(org, roles)` og `can_manage(org)` i nye policyer.
- Ny bruker: trigger lager profil, og organisasjon med eierrolle hvis `company_name` er sendt ved registrering.
  Ny eiendom får automatisk én enhet og en standard prisplan. Bekreftet booking lager vaskeoppgave.
- Typer: `src/types/database.ts` (`Tables<"bookings">`, `Enums<"booking_status">` osv.).
- Klienter: `src/lib/supabase/server.ts` (`createClient`, `createAdminClient`), `client.ts`.
  `src/lib/auth.ts` gir `getCurrentOrg()` og `requireOrg()`.
- Ruter: `/logg-inn`, `/registrer`, `/glemt-passord`, `/tilbakestill-passord`, `/kom-i-gang`,
  `/invitasjon/[token]`, `/auth/callback`, `/auth/confirm`. Middleware beskytter `/app/**`.
- Uten `.env.local` kjører appen i demomodus: `/app` er åpen og innlogging viser en melding.
  Det gjelder også en produksjonsbygg uten Supabase-nøkler (f.eks. en Vercel-forhåndsvisning):
  hele appen, også betaling, smartlås, hytte og renholder-lenker, kjører da på demodata.

```bash
cp .env.example .env.local        # fyll inn Supabase-nøkler
supabase/tests/run.sh             # test migrasjoner + RLS mot lokal Postgres 16
python3 scripts/gen-db-types.py   # regenerer src/types/database.ts
```

Supabase-oppsett: Auth → URL Configuration: Site URL = produksjons-URL, legg til
`http://localhost:3000/auth/callback` og `https://<domene>/auth/callback` som redirect-URL-er.
Slå på Google under Auth → Providers for «Fortsett med Google».
