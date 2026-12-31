# Drift og oppsett

Oppsettslisten for produksjon: migrasjoner, miljøvariabler og cron-jobber. Uten Supabase og nøkler kjører alt på demodata i minnet.

## 1. Migrasjoner

Kjør alle filene i `supabase/migrations/` i filnavnrekkefølge (tidsstempelet først i navnet). Enklest: `supabase db push`. Rekkefølgen per 13.12.2026:

1. `20261212000001_core_tenancy` … `20261212000007_views_storage` (grunnmuren: organisasjoner, eiendommer, gjester, bookinger, meldinger, drift, lagring)
2. `20261212100000_channels`, `20261212110000_inbox`, `20261212120000_payments`
3. `20261212130000_automations_guidebooks`, `20261212130000_owners_accounting`, `20261212140000_ops`, `20261212200000_pricing_autopilot`
4. `20261213010000_leads`, `20261213020000_gdpr`, `20261213030000_roles_rls`, `20261213040000_sites`
5. `20261213050000_payments_persist`, `20261213060000_booking_holds`, `20261213070000_channels_ui`, `20261213080000_dashboard_persist`, `20261213085000_calendar_pricing`
6. `20261213090000_inbox_ai`, `20261213100000_ops_persist`, `20261213110000_accounting`, `20261213120000_no_trial`
7. Nyere filer: i filnavnrekkefølge etter disse.

## 2. Miljøvariabler

Settes i Vercel (Production). Full liste med forklaringer står i `.env.example`.

| Leverandør | Variabler | Merknad |
| --- | --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Service role-nøkkelen MÅ være satt i produksjon. Mangler den, gir betaling og direktebooking en tydelig feil i stedet for å lagre i minnet. |
| Appen | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `CRON_SECRET`, `FJORDLY_ADMIN_TOKEN`, `FJORDLY_LINK_SECRET`, `ROLE_COOKIE_SECRET` (valgfri) | `CRON_SECRET`: lang tilfeldig streng, samme verdi i cron-jobbene under. Admin- og lenkehemmelighet minst 24 tegn. |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `STRIPE_TAX_RATE_ID` eller `STRIPE_AUTOMATIC_TAX=on` | Webhook (plattform og Connect): `$NEXT_PUBLIC_APP_URL/api/webhooks/stripe`. `node scripts/stripe-setup.mjs` lager mva-sats, kundeportal og Start-prisen. |
| E-post | `RESEND_API_KEY` eller `POSTMARK_SERVER_TOKEN`, `EMAIL_FROM`, `LEADS_EMAIL` | Avsenderdomenet må være verifisert. Uten nøkkel havner e-post i demo-utboksen. |
| Anthropic (Polaris AI) | `ANTHROPIC_API_KEY`; valgfritt `AI_MODEL_FAST`, `AI_MODEL_SMART`, `AI_MONTHLY_LIMIT_START/PROFF/BYRA`, `AI_RATE_LIMIT_PER_MIN`, `AI_DEMO_DAILY_LIMIT_PER_IP` | Uten nøkkel er AI av. |
| Channex | `CHANNEX_ENABLED`, `CHANNEX_API_KEY`, `CHANNEX_ENV` (eller `CHANNEX_BASE_URL`), `CHANNEX_WEBHOOK_SECRET`, `ICAL_UID_DOMAIN` | iCal virker uten Channex. Se `docs/kanalsynk.md`. |
| Vertsnettsider | `NEXT_PUBLIC_SITES_DOMAIN`, `NEXT_PUBLIC_SITES_CNAME`, `SITES_CUSTOM_DOMAINS`, `SITES_A_RECORD`, `APP_HOSTS`, `VERCEL_API_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID` | Wildcard-domenet må peke til appen. |
| Smartlås og vær | `SEAM_API_KEY`, `NUKI_API_TOKEN`, `MET_USER_AGENT` | Tomt = demolåser. |
| Feilvarsling | `SENTRY_DSN`, `ALERT_WEBHOOK_URL`, `ALERT_EMAIL` | Valgfritt, men anbefalt: feil i betaling, booking og cron varsles hit. |
| Selskapet | `NEXT_PUBLIC_PRODUCT_NAME`, `NEXT_PUBLIC_COMPANY_NAME`, `NEXT_PUBLIC_COMPANY_ORGNR`, `NEXT_PUBLIC_COMPANY_ADDRESS`, `NEXT_PUBLIC_COMPANY_EMAIL`, `NEXT_PUBLIC_PRIVACY_EMAIL`, `NEXT_PUBLIC_LEGAL_REVIEWED` | Vises i bunntekst, vilkår og personvern. |
| Innlogging | `NEXT_PUBLIC_GOOGLE_LOGIN` | Bare når Google er koblet til i Supabase. |
| Skjult (la stå tomt) | `NEXT_PUBLIC_FEATURE_VIPPS`, `NEXT_PUBLIC_FEATURE_ID_CHECK`, `VIPPS_*`, `SWISH_*`, `IDV_OIDC_*`, `INBOX_EMAIL_INBOX_ENABLED`, `INBOX_SMS_ENABLED`, `TWILIO_*` | Vipps/Swish, ID-sjekk, e-postinnboks og SMS er slått av. |

## 3. Cron-jobber

Alle rutene tar GET eller POST med `Authorization: Bearer $CRON_SECRET` og er trygge å kalle oftere (ingenting gjøres to ganger).

| Rute | Intervall | Gjør |
| --- | --- | --- |
| `/api/book/cron` | 5 min | Frigir datoer fra direktebookinger som ikke ble betalt innen 30 minutter |
| `/api/cron/autopilot` | 5 min | Polaris AI: lager svarutkast (Forslag) og sender køede enkle svar (Halvautomatisk) |
| `/api/channels/sync` | 10 min | Henter iCal-kalendere og Channex-endringer, oppdager dobbeltbookinger |
| `/api/automations/cron` | 10 min | Kjører automasjoner som har forfalt (meldinger, oppgaver, varsler) |
| `/api/ops/cron` | 15 min | Vaskervarsler, dørkoder; en gang i timen brøyting, frostvakt og vedlager |
| `/api/payments/cron` | hver time | Utløpte betalinger, depositum-reservasjoner, antall enheter på Start-abonnementet |
| `/api/cron/pricing-research` | daglig (03:15) | AI-en søker på nettet etter arrangementer (ukentlig per sted) og priser (annenhver uke) |
| `/api/cron/pricing` | daglig (04:15) | Regner ut og bruker priser for enheter med prismodus «auto» |

### A. Supabase `pg_cron` + `pg_net` (virker på alle Vercel-planer)

Kjør én gang i Supabase SQL Editor. Bytt `<APP_URL>` (f.eks. `app.northguest.com`) og `<CRON_SECRET>`. Dette er ikke en migrasjon, fordi hemmeligheten ikke skal i repoet. Tidene er UTC.

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Hjelpefunksjon: kaller en cron-rute i appen med hemmeligheten.
create or replace function public.call_app_cron(path text) returns bigint
language sql security definer set search_path = public, net as $$
  select net.http_post(
    url := 'https://<APP_URL>' || path,
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>', 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$;
revoke all on function public.call_app_cron(text) from public, anon, authenticated;

select cron.schedule('app-book',        '*/5 * * * *',  $$select public.call_app_cron('/api/book/cron')$$);
select cron.schedule('app-autopilot',   '*/5 * * * *',  $$select public.call_app_cron('/api/cron/autopilot')$$);
select cron.schedule('app-channels',    '*/10 * * * *', $$select public.call_app_cron('/api/channels/sync')$$);
select cron.schedule('app-automations', '*/10 * * * *', $$select public.call_app_cron('/api/automations/cron')$$);
select cron.schedule('app-ops',         '*/15 * * * *', $$select public.call_app_cron('/api/ops/cron')$$);
select cron.schedule('app-payments',    '7 * * * *',    $$select public.call_app_cron('/api/payments/cron')$$);
select cron.schedule('app-research',    '15 2 * * *',   $$select public.call_app_cron('/api/cron/pricing-research')$$);
select cron.schedule('app-pricing',     '15 3 * * *',   $$select public.call_app_cron('/api/cron/pricing')$$);

-- Kontroll: kjører jobbene, og hva svarte appen? (200 = ok, 401 = CRON_SECRET stemmer ikke)
-- select jobname, status, start_time from cron.job_run_details d join cron.job j using (jobid) order by start_time desc limit 10;
-- select status_code, content from net._http_response order by created desc limit 10;
-- Stoppe én: select cron.unschedule('app-channels');
```

### B. Vercel Cron (krever Pro)

Legg `vercel.json` i roten bare hvis prosjektet er på Pro (på Hobby feiler deploy med hyppigere enn daglige jobber). Vercel sender `CRON_SECRET` som Bearer-token selv.

```json
{
  "crons": [
    { "path": "/api/book/cron", "schedule": "*/5 * * * *" },
    { "path": "/api/cron/autopilot", "schedule": "*/5 * * * *" },
    { "path": "/api/channels/sync", "schedule": "*/10 * * * *" },
    { "path": "/api/automations/cron", "schedule": "*/10 * * * *" },
    { "path": "/api/ops/cron", "schedule": "*/15 * * * *" },
    { "path": "/api/payments/cron", "schedule": "7 * * * *" },
    { "path": "/api/cron/pricing-research", "schedule": "15 2 * * *" },
    { "path": "/api/cron/pricing", "schedule": "15 3 * * *" }
  ]
}
```

Bruk A eller B, ikke begge.

## Nye kunder (åpen registrering er skrudd av)

Fra 13.12.2026 kan ingen opprette konto selv. «Bli kunde» på nettsiden går til `/bli-kunde`, som sender en
forespørsel (lagres i tabellen `leads` med type `tilgang`, og sendes til `LEADS_EMAIL` når e-post er satt opp).

Slik får en godkjent kunde konto:

1. Logg inn på `/admin/logg-inn` med `FJORDLY_ADMIN_TOKEN` og åpne `/admin/kunder`.
2. Skriv inn kundens e-post (eller trykk «Lag lenke» ved forespørselen) og kopier lenken, eller send den på e-post derfra.
3. Kunden åpner lenken og velger navn og passord. Lenken virker bare for den e-postadressen, i 14 dager.

Teaminvitasjoner fra en eksisterende kunde virker som før.

- Lenkene signeres med `SIGNUP_LINK_SECRET`, eller `FJORDLY_ADMIN_TOKEN` hvis den ikke er satt. Bytter du hemmelighet, slutter gamle lenker å virke.
- Åpne registreringen igjen med `NEXT_PUBLIC_FEATURE_OPEN_SIGNUP=1` (da peker knappene til `/registrer` igjen).
- Sperren ligger i appen. Supabase sitt eget registrerings-API er fortsatt åpent for den som kaller det direkte med den offentlige nøkkelen. Skal det stenges helt, må registreringen flyttes til serveren (service role) og «Allow new users to sign up» skrus av i Supabase. Ikke gjort ennå.
- Kjør migrasjonen `20261213200000_leads_tilgang.sql`.

## Chat med Polaris AI på nettsiden

Vinduet nede til høyre på nettsiden (`SiteChat`) åpner seg selv etter 15 sekunder, én gang per besøk, og sender spørsmål til `POST /api/site-chat`.

- Med `ANTHROPIC_API_KEY` satt svarer Polaris AI ut fra faktaene i `src/lib/marketing/site-chat.ts` (rask modell, kan overstyres med `AI_MODEL_SITECHAT`). Oppdater faktaene der når priser eller funksjoner endres.
- Uten nøkkel, eller hvis AI-kallet feiler, svares det fra «Ofte stilte spørsmål», ellers vises lenker til Bli kunde og Kontakt.
- Grenser per IP: 6 spørsmål i minuttet og 40 i døgnet. Samtalene lagres ikke.
